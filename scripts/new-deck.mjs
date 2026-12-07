// Crea un nuovo deck in decks/<nome> e lo registra come workspace.
// Uso: npm run new -- <nome> ["Titolo del talk"]
// Esempio: npm run new -- angular-ssr "Angular SSR senza paura"
// Il nome diventa l'URL: https://valeriocomo.github.io/slides/<nome>/
import { execSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'

const [name, ...titleWords] = process.argv.slice(2)
const title = titleWords.join(' ') || name

if (!name || !/^[A-Za-z0-9][A-Za-z0-9-]*$/.test(name)) {
  console.error('Uso: npm run new -- <nome> ["Titolo del talk"]')
  console.error('Il nome può contenere solo lettere, numeri e trattini, e finisce nell\'URL.')
  process.exit(1)
}

const dir = `decks/${name}`
if (existsSync(dir)) {
  console.error(`${dir} esiste già`)
  process.exit(1)
}

mkdirSync(`${dir}/public/images`, { recursive: true })
mkdirSync(`${dir}/pages`, { recursive: true })

writeFileSync(`${dir}/package.json`, `${JSON.stringify({
  name: `deck-${name.toLowerCase()}`,
  type: 'module',
  private: true,
  version: '0.1.0',
  scripts: {
    build: `slidev build --base /slides/${name}/ --out ../../dist/${name}`,
    dev: 'slidev --open',
    export: 'slidev export',
  },
}, null, 2)}\n`)

writeFileSync(`${dir}/slides.md`, `---
theme: apple-basic
title: ${JSON.stringify(title)}
transition: slide-left
layout: intro
---

# ${title}

Valerio Como

---
layout: default
---

# Agenda

- Primo punto
- Secondo punto
- Terzo punto

---
layout: statement
---

# Grazie!
`)

writeFileSync(`${dir}/public/images/.gitkeep`, '')
writeFileSync(`${dir}/pages/.gitkeep`, '')

// Aggiorna package-lock.json con il nuovo workspace: senza, `npm ci` in CI fallisce.
execSync('npm install --no-audit --no-fund', { stdio: 'inherit' })

console.log(`
Deck creato in ${dir}
  sviluppo:  npm run dev -w ${dir}
  build:     npm run build -- ${name}
  online:    https://valeriocomo.github.io/slides/${name}/
Ricordati di committare anche package-lock.json.`)