#!/usr/bin/env bash
set -euo pipefail

OWNER=valeriocomo
REPO=slides
REMOTE="https://github.com/$OWNER/$REPO.git"
# La storia di partenza è il branch main del repo locale in cui si trova lo script
SRC=$(git -C "$(dirname "$(realpath "$0")")" rev-parse --show-toplevel)

declare -A DECKS=(
  [slides-built-in-ai-apis]=built-in-AI-APIs
  [slides-angular-signals-from-zero-to-hero]=angular-signals-from-zero-to-hero
  [slides-brand-new-angular]=brand-new-angular
  [slides-npm-workspaces-in-15-min]=npm-workspaces-in-15-min
  [slides-microfrontends-in-angular-with-native-federation]=microfrontends-in-angular-with-native-federation
  [slides-story-points-vs-hours]=story-points-vs-hours
  [slides-devcontainer]=devcontainer
)

command -v git-filter-repo >/dev/null || { echo "git-filter-repo non installato" >&2; exit 1; }

WORK=$(mktemp -d)
echo "Directory di lavoro: $WORK"

# import_history <repo-sorgente> <ref-sorgente> <ref-destinazione>
# Copia la storia nel repo corrente (SHA-1) qualunque sia il formato della sorgente
# (SHA-1 o SHA-256): gli hash vengono ricalcolati, le firme rimosse.
import_history() {
  git -C "$1" fast-export --signed-tags=strip --signed-commits=strip --reencode=yes \
    --refspec="$2:$3" "$2" | git fast-import --quiet
}

# Fase 1: nuovo repo SHA-1 con la storia del repo locale (anche se SHA-256)
git init --quiet --object-format=sha1 --initial-branch=main "$WORK/$REPO"
cd "$WORK/$REPO"
import_history "$SRC" refs/heads/main refs/heads/main
git reset --quiet --hard main

git log --format=%s | grep -x "chore: init monorepo" >/dev/null ||
  git commit --allow-empty -m "chore: init monorepo"

# Fase 2: import dei deck in decks/<nome>
for repo in $(printf '%s\n' "${!DECKS[@]}" | sort); do
  name=${DECKS[$repo]}
  git clone --quiet --single-branch --branch main "https://github.com/$OWNER/$repo.git" "$WORK/$repo"
  git -C "$WORK/$repo" filter-repo --force --to-subdirectory-filter "decks/$name"
  import_history "$WORK/$repo" refs/heads/main "refs/imported/$name"
  git merge --allow-unrelated-histories --no-edit -m "chore: import $name" "refs/imported/$name"
  git update-ref -d "refs/imported/$name"
done

# Fase 3: pulizia dei file per-repo
for d in decks/*/; do
  git rm -r -q --ignore-unmatch "$d.github" "$d.devcontainer" "$d.npmrc" \
    "$d"netlify.toml "$d"vercel.json "$d"package-lock.json "$d"slides.md.bkp
done
# Ogni deck diventa un workspace: nome npm valido, build in dist/<deck> sotto /slides/<deck>/
# e solo le dipendenze che la root non fornisce (Slidev e temi sono unici, nella root).
for d in decks/*/; do
  node -e '
    const fs = require("fs")
    const [file, deck] = process.argv.slice(1)
    const root = JSON.parse(fs.readFileSync("package.json", "utf8"))
    const shared = { ...root.dependencies, ...root.devDependencies }
    const pkg = JSON.parse(fs.readFileSync(file, "utf8"))
    pkg.name = `deck-${deck.toLowerCase()}`
    pkg.private = true
    delete pkg.homepage
    pkg.scripts = { ...pkg.scripts, build: `slidev build --base /slides/${deck}/ --out ../../dist/${deck}` }
    for (const k of ["dependencies", "devDependencies"]) {
      if (!pkg[k]) continue
      for (const dep of Object.keys(pkg[k])) if (dep in shared) delete pkg[k][dep]
      if (!Object.keys(pkg[k]).length) delete pkg[k]
    }
    fs.writeFileSync(file, JSON.stringify(pkg, null, 2) + "\n")
  ' "${d}package.json" "$(basename "$d")"
done
npm install
npm run build
git add -A && git commit -m "chore: monorepo con npm workspaces"

[[ $(git rev-parse --show-object-format) == sha1 ]] || { echo "Il repo non è SHA-1" >&2; exit 1; }

# Fase 4: ricrea il repo su GitHub in SHA-1.
# Il formato di un repo GitHub non è modificabile: il vecchio (SHA-256) viene
# rinominato in $REPO-sha256-backup (non cancellato) e ne viene creato uno nuovo.
gh auth status >/dev/null
read -rp "Rinominare $OWNER/$REPO in $REPO-sha256-backup e ricrearlo SHA-1? [y/N] " ok
if [[ $ok != [yY] ]]; then
  echo "Push non eseguito. Repo SHA-1 pronto in $WORK/$REPO"
  exit 0
fi

visibility=$(gh repo view "$OWNER/$REPO" --json visibility -q .visibility | tr '[:upper:]' '[:lower:]')
description=$(gh repo view "$OWNER/$REPO" --json description -q .description)
gh repo rename "$REPO-sha256-backup" --repo "$OWNER/$REPO" --yes
gh repo create "$OWNER/$REPO" "--$visibility" --description "$description"
gh auth setup-git

git remote add origin "$REMOTE"
git push -u origin main

# GitHub Pages pubblicato dal workflow deploy.yml
gh api -X POST "repos/$OWNER/$REPO/pages" -f build_type=workflow >/dev/null ||
  echo "Attenzione: abilita GitHub Pages (sorgente: GitHub Actions) a mano" >&2

hash=$(git ls-remote origin refs/heads/main | cut -f1)
[[ ${#hash} -eq 40 ]] || { echo "Attenzione: il repo su GitHub non risulta SHA-1 ($hash)" >&2; exit 1; }
echo "Fatto: $OWNER/$REPO è SHA-1. Repo locale in $WORK/$REPO"
