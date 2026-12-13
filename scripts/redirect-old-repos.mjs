// Trasforma i vecchi repo valeriocomo/slides-* in redirect verso questo monorepo.
//
// Uso:
//   npm run redirect-old-repos -- [--dry-run] [--archive] [--force] [<repo> ...]
//
//   <repo>      uno o più repo di redirects.json; senza nomi, tutti
//   --dry-run   prepara i commit in una cartella temporanea, senza push né modifiche su GitHub
//   --archive   archivia il repo dopo aver verificato che il redirect funziona
//   --force     ignora la data "notBefore" di redirects.json
//
// Per ogni repo (ogni passo si salta se è già fatto, quindi si può rilanciare):
//   1. su main elimina .github/workflows e aggiunge in cima al README l'avviso dello spostamento
//   2. mette nel branch gh-pages solo la pagina di redirect (index.html, 404.html, .nojekyll)
//   3. imposta GitHub Pages su "Deploy from a branch": gh-pages, cartella radice
//   4. imposta come sito del repo il nuovo URL e aggiorna la descrizione
//   5. verifica che il vecchio URL serva il redirect (fino a 10 minuti)
//   6. con --archive, archivia il repo
//
// I repo con "notBefore" nel futuro (data italiana) vengono saltati.
// Richiede git e gh autenticato con lo scope "workflow" (serve per eliminare .github/workflows nei vecchi repo).
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const OWNER = 'valeriocomo'
const SITE = process.env.REDIRECT_SITE_URL ?? `https://${OWNER}.github.io`
const VERIFY_TIMEOUT_MS = Number(process.env.REDIRECT_VERIFY_TIMEOUT_MS ?? 10 * 60 * 1000)
const VERIFY_INTERVAL_MS = 15 * 1000
const PAGES_FILES = ['.nojekyll', '404.html', 'index.html']

const args = process.argv.slice(2)
const flags = new Set(args.filter(a => a.startsWith('--')))
const names = args.filter(a => !a.startsWith('--'))
for (const f of flags) {
  if (!['--dry-run', '--archive', '--force'].includes(f)) fail(`Opzione sconosciuta: ${f}`)
}
const DRY_RUN = flags.has('--dry-run')
const ARCHIVE = flags.has('--archive')
const FORCE = flags.has('--force')

const config = JSON.parse(readFileSync('redirects.json', 'utf8'))
for (const n of names) {
  if (!config[n]) fail(`${n} non è in redirects.json`)
}
for (const [repo, { deck }] of Object.entries(config)) {
  if (!existsSync(`decks/${deck}/slides.md`)) fail(`redirects.json: ${repo} punta a decks/${deck}, che non esiste`)
}

// Data di oggi in Italia, nel formato AAAA-MM-GG
const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome' }).format(new Date())

function fail(msg) {
  console.error(`✖ ${msg}`)
  process.exit(1)
}

function run(cmd, cmdArgs, cwd) {
  return execFileSync(cmd, cmdArgs, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
}

function tryRun(cmd, cmdArgs, cwd) {
  try { return run(cmd, cmdArgs, cwd) }
  catch { return null }
}

// git con le credenziali di gh, senza toccare la configurazione globale
function git(cwd, ...gitArgs) {
  return run('git', ['-c', 'credential.helper=', '-c', 'credential.helper=!gh auth git-credential', ...gitArgs], cwd)
}

const sleep = ms => new Promise(r => setTimeout(r, ms))

async function fetchText(url) {
  try {
    const res = await fetch(url, { redirect: 'follow' })
    return { status: res.status, text: await res.text() }
  }
  catch { return { status: 0, text: '' } }
}

function redirectPage(repo, deck) {
  const target = `${SITE}/slides/${deck}/`
  return `<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex">
<title>Le slide si sono spostate</title>
<link rel="canonical" href="${target}">
<script>
  // Redirect da ${SITE}/${repo}/<resto>
  //        a  ${target}<resto>
  // Il resto del percorso (numero di slide, /presenter/3, ...) viene mantenuto.
  (function () {
    var TARGET = '/slides/${deck}/';
    var rest = window.location.pathname.replace(/^\\/[^/]+\\/?/, '');
    window.location.replace(TARGET + rest + window.location.search + window.location.hash);
  })();
</script>
<noscript><meta http-equiv="refresh" content="0; url=${target}"></noscript>
</head>
<body>
  <p>Le slide si sono spostate: <a href="${target}">${target.replace(/^https:\/\/|\/$/g, '')}</a></p>
</body>
</html>
`
}

function readmeNotice(deck) {
  return `> [!IMPORTANT]
> **Questo repo è stato spostato in [${OWNER}/slides](https://github.com/${OWNER}/slides/tree/main/decks/${deck}).**
> Le slide sono online su ${SITE}/slides/${deck}/

`
}

async function redirectRepo(repo, deck) {
  const full = `${OWNER}/${repo}`
  const newUrl = `${SITE}/slides/${deck}/`
  const oldUrl = `${SITE}/${repo}/`
  const marker = `var TARGET = '/slides/${deck}/'`
  console.log(`\n▶ ${repo} → ${newUrl}`)

  if (tryRun('gh', ['api', `repos/${full}`, '--jq', '.archived']) === 'true') {
    console.log('  già archiviato, niente da fare')
    return
  }

  // Il nuovo deck deve essere online, altrimenti il redirect porterebbe a un 404
  const target = await fetchText(newUrl)
  if (target.status !== 200) throw new Error(`${newUrl} risponde ${target.status}: il nuovo deck non è online`)

  const work = mkdtempSync(join(tmpdir(), `${repo}-`))
  const dir = join(work, 'repo')
  try {
    git(work, 'clone', '--quiet', `https://github.com/${full}.git`, dir)

    // 1. main: niente workflow, avviso nel README
    git(dir, 'switch', '--quiet', 'main')
    if (existsSync(join(dir, '.github/workflows'))) git(dir, 'rm', '-r', '-q', '.github/workflows')
    const readme = join(dir, 'README.md')
    const current = existsSync(readme) ? readFileSync(readme, 'utf8') : ''
    if (!current.includes(`${OWNER}/slides`)) {
      writeFileSync(readme, readmeNotice(deck) + current)
      git(dir, 'add', 'README.md')
    }
    const mainChanged = tryRun('git', ['diff', '--cached', '--quiet'], dir) === null
    if (mainChanged) git(dir, 'commit', '--quiet', '-m', 'chore: spostato in valeriocomo/slides')
    console.log(mainChanged ? '  main: workflow rimossi e README aggiornato' : '  main: già a posto')

    // 2. gh-pages: solo il redirect
    const html = redirectPage(repo, deck)
    const remoteFiles = tryRun('git', ['ls-tree', '--name-only', 'origin/gh-pages'], dir)
    const remoteHtml = tryRun('git', ['show', 'origin/gh-pages:index.html'], dir)
    const pagesChanged = remoteFiles !== PAGES_FILES.join('\n') || remoteHtml !== html.trim()
    if (pagesChanged) {
      git(dir, 'switch', '--quiet', '--orphan', 'redirect-pages')
      tryRun('git', ['rm', '-r', '-q', '--cached', '.'], dir)
      git(dir, 'clean', '-fdxq')
      writeFileSync(join(dir, 'index.html'), html)
      writeFileSync(join(dir, '404.html'), html)
      writeFileSync(join(dir, '.nojekyll'), '')
      git(dir, 'add', ...PAGES_FILES)
      git(dir, 'commit', '--quiet', '-m', `chore: redirect a ${newUrl}`)
    }
    console.log(pagesChanged ? '  gh-pages: redirect pronto' : '  gh-pages: già a posto')

    const pagesInfo = tryRun('gh', ['api', `repos/${full}/pages`])
    const pages = pagesInfo ? JSON.parse(pagesInfo) : null
    const pagesOk = pages?.build_type === 'legacy' && pages?.source?.branch === 'gh-pages' && pages?.source?.path === '/'

    if (DRY_RUN) {
      console.log(`  [dry-run] nessuna modifica su GitHub. Push previsti: ${[mainChanged && 'main', pagesChanged && 'gh-pages'].filter(Boolean).join(', ') || 'nessuno'}; Pages da configurare: ${pagesOk ? 'no' : 'sì'}`)
      console.log(`  [dry-run] commit in ${dir}`)
      return
    }

    // Prima main: il commit elimina i workflow, quindi il push non avvia nessun deploy
    if (mainChanged) git(dir, 'push', '--quiet', 'origin', 'main')
    if (pagesChanged) git(dir, 'push', '--quiet', '--force', 'origin', 'redirect-pages:gh-pages')

    // 3. Pages da branch gh-pages
    if (!pagesOk) {
      run('gh', ['api', '-X', pages ? 'PUT' : 'POST', `repos/${full}/pages`,
        '-f', 'build_type=legacy', '-f', 'source[branch]=gh-pages', '-f', 'source[path]=/'])
      console.log('  Pages: sorgente gh-pages')
    }
    if (!pagesOk || pagesChanged) tryRun('gh', ['api', '-X', 'POST', `repos/${full}/pages/builds`])

    // 4. metadati
    run('gh', ['repo', 'edit', full, '--homepage', newUrl, '--description', `Spostato in ${OWNER}/slides: ${newUrl}`])

    // 5. verifica
    const deadline = Date.now() + VERIFY_TIMEOUT_MS
    while (!(await fetchText(oldUrl)).text.includes(marker)) {
      if (Date.now() > deadline) throw new Error(`${oldUrl} non serve ancora il redirect: controlla Settings → Pages e rilancia`)
      await sleep(VERIFY_INTERVAL_MS)
    }
    console.log(`  verificato: ${oldUrl} serve il redirect`)

    // 6. archiviazione
    if (ARCHIVE) {
      run('gh', ['repo', 'archive', full, '--yes'])
      console.log('  archiviato')
    }
  }
  finally {
    if (!DRY_RUN) rmSync(work, { recursive: true, force: true })
  }
}

const selected = names.length ? names : Object.keys(config)
let failed = 0
for (const repo of selected) {
  const { deck, notBefore } = config[repo]
  if (notBefore && today < notBefore && !FORCE) {
    console.log(`\n▷ ${repo}: rimandato al ${notBefore} (oggi è il ${today})`)
    continue
  }
  try {
    await redirectRepo(repo, deck)
  }
  catch (err) {
    failed++
    console.error(`  ✖ ${repo}: ${err.stderr?.toString().trim() || err.message}`)
  }
}
if (failed) fail(`${failed} repo non completati`)
console.log('\n✔ Fatto')
