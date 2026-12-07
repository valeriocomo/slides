# AGENTS.md

This file provides guidance to AI coding agents when working with code in this repository.

## What this is

A monorepo of [Slidev](https://sli.dev) talk decks, one per directory in `decks/<name>/`, each an npm workspace. All decks are built into one static site and published to GitHub Pages at `https://valeriocomo.github.io/slides/<name>/`, with a generated index at `/slides/`.

Each deck used to be its own repo (`valeriocomo/slides-<name>`). They were merged in here with their history preserved via `git filter-repo --to-subdirectory-filter`.

## Commands

```bash
npm install                              # install root + all deck workspaces
npm run dev -w decks/<name>              # live dev server for one deck
npm run build                            # build every deck + index into dist/
npm run build -- <name> [<name>...]      # build only these decks (dist/ is not wiped)
npm run new -- <name> "Talk title"       # scaffold decks/<name> and update package-lock.json
npm run export -w decks/<name>           # export one deck to PDF
npm run redirect-old-repos -- --dry-run  # preview turning the old slides-* repos into redirects
```

There are no tests or linters. `npm run build` is the check: CI (`.github/workflows/pr.yml`) runs it on PRs to `main`.

Some decks export a PDF during `slidev build`, which needs Chromium. On a fresh machine or container, run `npx playwright install --with-deps chromium` first, otherwise the build fails with missing shared libraries such as `libatk-1.0.so.0`.

## How the build fits together

- **Dependencies live in the root `package.json`.** That covers `@slidev/cli`, the themes (`apple-basic`, `seriph`, `default`, `dracula`), `vue`, iconify sets and `@slidev/types`. Every deck runs on that single Slidev version. A deck's own `package.json` lists only extra dependencies it alone needs. Don't re-add Slidev or themes to a deck: a mismatched version breaks themes that check the Slidev version range.
- **Each deck's `build` script is the deployment contract.** It must be `slidev build --base /slides/<name>/ --out ../../dist/<name>`, where `<name>` is the exact, case-sensitive directory name. The npm package name is `deck-<name lowercased>`. `scripts/new-deck.mjs` generates this; keep it in sync if the convention changes.
- **`scripts/build-site.mjs`** finds every `decks/*/slides.md`. Before building each deck it copies `shared/index.html` into the deck as `index.html`. That file is generated and gitignored, and Slidev merges it into its own HTML head. The script then runs each deck's workspace `build`, copies `site/404.html` to `dist/`, and writes `dist/index.html`, the list of decks titled from each `slides.md` headmatter `title:`.
- **Deep links on GitHub Pages:** Pages only serves the root `404.html`, so two files work as a pair.
  - `site/404.html` rewrites `/slides/<deck>/<rest>` to `/slides/<deck>/?r=<rest>`.
  - The script in `shared/index.html` then restores the original URL with `history.replaceState` before Slidev's router starts.
  - If `?r=` is already present, the deck doesn't exist and the 404 page is shown instead of redirecting again.
  - Change both files together.
- **Deploy:** `.github/workflows/deploy.yml` runs on push to `main`: `npm ci`, install Chromium, `npm run build`, then upload `dist/` to Pages, which is set to the "GitHub Actions" source. `npm ci` fails if `package-lock.json` is out of sync, so commit the lockfile after adding a deck or dependency.

## Redirects from the old repos

The old URLs (`https://valeriocomo.github.io/slides-<name>/<rest>`) keep working through a redirect page in each old repo's `gh-pages` branch. The redirect keeps `<rest>`, so links to a single slide still land on that slide.

- **`redirects.json`** maps each old repo to its deck directory. An optional `notBefore` (`YYYY-MM-DD`, Italian time) holds a repo back until that date.
- **`scripts/redirect-old-repos.mjs`** does the following for each repo:
  - removes `.github/workflows` from `main` and adds a "moved" notice to its README;
  - writes the redirect page to `gh-pages` (`index.html`, `404.html`, `.nojekyll`);
  - points Pages at `gh-pages` and sets the repo's homepage to the new URL;
  - checks that the old URL serves the redirect, then archives the repo when run with `--archive`.

  Every step is skipped when it is already done, and archived repos are skipped entirely, so it is safe to rerun. Flags: `--dry-run`, `--archive`, `--force` (ignore `notBefore`). It uses `git` and `gh` against the other repos, never this one.
- **`.github/workflows/redirect-old-repos.yml`** runs the script daily with `--archive`, and on demand (dry run by default). It needs the `OLD_REPOS_TOKEN` secret: a fine-grained token for the `slides-*` repos with write access to Administration, Contents, Pages and Workflows. `GITHUB_TOKEN` can't write to other repos. Delete the workflow once every repo is archived.

## Deck-specific notes

- `decks/built-in-AI-APIs` has extra entry files (`slides-prompt-api.md`, `slides-webday2026.md`, …). It also has a preparser, `setup/preparser.ts`, that filters slides by the `SLIDEV_AUDIENCE` env var against each slide's `audienceAllowed` frontmatter. See its `show:*` scripts. Only `slides.md` is published.
- Several older decks were written for Slidev 0.3x–0.4x and now build on the root's Slidev 52. Check them visually when upgrading Slidev.

## Repo notes

- The repository uses the **SHA-1** object format. It was migrated from SHA-256, and the old history is kept in `valeriocomo/slides-sha256-backup`. Do not create or convert clones with `--object-format=sha256`.
- Commit messages follow Conventional Commits (`chore:`, `build:`, …) and are often in Italian, as are the scripts' comments and CLI output.
