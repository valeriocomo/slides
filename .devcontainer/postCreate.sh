#!/bin/sh
set -e

echo "Installo le dipendenze"
npm install

# Chromium e le sue librerie di sistema: servono ai deck che esportano il PDF durante il build
echo "Installo Chromium per Playwright"
npx playwright install --with-deps chromium

# Skill Slidev per Claude Code, a livello utente: nessun file nel repo
echo "Installo la skill Slidev"
npx --yes skills add slidevjs/slidev -g -a claude-code -y
