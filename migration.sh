#!/usr/bin/env bash
set -euo pipefail

declare -A DECKS=(
  [slides-built-in-ai-apis]=built-in-AI-APIs
  [slides-angular-signals-from-zero-to-hero]=angular-signals-from-zero-to-hero
  [slides-brand-new-angular]=brand-new-angular
  [slides-npm-workspaces-in-15-min]=npm-workspaces-in-15-min
  [slides-microfrontends-in-angular-with-native-federation]=microfrontends-in-angular-with-native-federation
  [slides-story-points-vs-hours]=story-points-vs-hours
  [slides-devcontainer]=devcontainer
)

WORK=$(mktemp -d)
git clone git@github.com:valeriocomo/slides.git && cd slides
git commit --allow-empty -m "chore: init monorepo"

for repo in "${!DECKS[@]}"; do
  name=${DECKS[$repo]}
  git clone --single-branch --branch main "https://github.com/valeriocomo/$repo.git" "$WORK/$repo"
  git -C "$WORK/$repo" filter-repo --force --to-subdirectory-filter "decks/$name"
  git pull --no-rebase --allow-unrelated-histories --no-edit "$WORK/$repo" main
done

# Fase 3: pulizia dei file per-repo
for d in decks/*/; do
  git rm -r -q --ignore-unmatch "$d.github" "$d.devcontainer" "$d.npmrc" \
    "$d"netlify.toml "$d"vercel.json "$d"package-lock.json "$d"slides.md.bkp
done
# poi: package.json radice e per deck, shared/, site/, scripts/, .github/workflows/
npm install
npm run build
git add -A && git commit -m "chore: monorepo con npm workspaces"
git push -u origin main