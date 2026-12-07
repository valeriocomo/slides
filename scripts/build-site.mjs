import { execSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs'

const only = process.argv.slice(2) // npm run build -- built-in-AI-APIs
const decks = readdirSync('decks', { withFileTypes: true })
  .filter(d => d.isDirectory() && existsSync(`decks/${d.name}/slides.md`))
  .map(d => d.name)
  .filter(n => only.length === 0 || only.includes(n))

if (only.length === 0) rmSync('dist', { recursive: true, force: true })
mkdirSync('dist', { recursive: true })

for (const name of decks) {
  copyFileSync('shared/index.html', `decks/${name}/index.html`)
  execSync(`npm run build -w decks/${name}`, { stdio: 'inherit' })
}

copyFileSync('site/404.html', 'dist/404.html')

const titleOf = (name) => {
  const head = readFileSync(`decks/${name}/slides.md`, 'utf8').split(/^---$/m)[1] ?? ''
  return head.match(/^title:\s*['"]?(.+?)['"]?\s*$/m)?.[1] ?? name
}
const items = readdirSync('dist', { withFileTypes: true })
  .filter(d => d.isDirectory()).map(d => d.name).sort()
  .map(n => `<li><a href="./${n}/">${titleOf(n)}</a></li>`).join('\n')
writeFileSync('dist/index.html', `<!DOCTYPE html>
<html lang="it"><head><meta charset="utf-8"><title>Slides · Valerio Como</title></head>
<body><h1>Slides</h1><ul>\n${items}\n</ul></body></html>\n`)