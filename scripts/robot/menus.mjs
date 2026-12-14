// Campagne « menus du hub » du robot testeur : ouvre une par une les fenêtres du hub (Rechercher, Nouveautés,
// Musique et vocal, Radios, Jeux de ce PC, Gérer la bibliothèque, Son, Paramètres) et vérifie deux choses :
//  1. la fenêtre s'ouvre bien, et se referme bien avec Échap ;
//  2. elle ne CHANGE PAS DE TAILLE après son ouverture. Une fenêtre qui s'ouvre petite puis grandit d'un coup quand
//     son contenu arrive (la liste des radios, par exemple) fait « pas fini » : la place doit être réservée dès
//     le début.
// La taille est lue dans la page elle-même, à chaque image, pendant 4 secondes (taille de mise en page : l'animation
// d'ouverture, qui est un simple zoom, ne compte pas).
//
// Usage : node scripts/robot/robot.mjs menus      (l'appli doit tourner, voir lancer-appli.cmd)
import { listPages, Page } from './cdp.mjs'

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Les fenêtres à ouvrir : `menu` = la ligne du menu (bouton ☰), `then` = un bouton à cliquer ensuite dans la fenêtre. */
const WINDOWS = [
  { name: 'Rechercher un jeu', menu: 'Rechercher un jeu' },
  { name: 'Nouveautés', menu: 'Nouveautés' },
  { name: 'Musique et vocal', menu: 'Musique et vocal' },
  { name: 'Radios', menu: 'Musique et vocal', then: 'Radios' },
  { name: 'Jeux de ce PC', menu: 'Jeux de ce PC' },
  { name: 'Gérer la bibliothèque', menu: 'Gérer la bibliothèque' },
  { name: 'Son', menu: 'Son' },
  { name: 'Paramètres', menu: 'Paramètres' }
]

/** Combien de temps on regarde la fenêtre après son ouverture. */
const WATCH_MS = 4_000
/** En dessous, ce n'est pas un changement de taille (arrondis). */
const TOLERANCE = 3
/**
 * Les 50 premières millisecondes ne comptent pas : la fenêtre « naît » de son bouton (animation de 0,3 s), elle
 * est encore minuscule à l'écran et un changement de taille ne s'y voit pas.
 */
const GRACE_MS = 50

/** Du code (pour la page) qui trouve un bouton visible à son texte. */
const buttonWithText = (text, inside = 'document') => `[...${inside}.querySelectorAll('button')].find((b) =>
  b.offsetParent !== null && b.textContent.replace(/\\s+/g, ' ').includes(${JSON.stringify(text)}))`

/** Démarre la mesure : à chaque image, la taille de la fenêtre ouverte (`.modal`) est notée dans la page. */
const START_MEASURE = `(() => {
  window.__robotSizes = []
  window.__robotMeasuring = true
  const tick = () => {
    if (!window.__robotMeasuring) return
    const box = document.querySelector('.modal')
    if (box) window.__robotSizes.push({ t: performance.now(), w: box.offsetWidth, h: box.offsetHeight })
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
})()`

/** Les changements de taille dans une suite de mesures : [{ after (ms depuis l'ouverture), from, to }]. */
function sizeChanges(sizes) {
  const changes = []
  for (let i = 1; i < sizes.length; i++) {
    const a = sizes[i - 1]
    const b = sizes[i]
    if (Math.abs(a.w - b.w) > TOLERANCE || Math.abs(a.h - b.h) > TOLERANCE) {
      changes.push({ after: Math.round(b.t - sizes[0].t), from: `${a.w}×${a.h}`, to: `${b.w}×${b.h}` })
    }
  }
  return changes
}

/** Ouvre une fenêtre, la regarde, la referme. Renvoie { name, problems: [...], sizes: nombre de mesures }. */
async function checkWindow(hub, item) {
  const problems = []
  if (await hub.eval(`!!document.querySelector('.modal')`)) {
    await hub.key('Escape')
    await sleep(700)
  }
  // 1. Le menu (bouton ☰ en haut), puis la ligne voulue
  if (!(await hub.click(`document.querySelector('button[title^="Menu"]')`))) return { name: item.name, problems: ['bouton du menu introuvable'] }
  await sleep(500)
  await hub.eval(START_MEASURE)
  if (!(await hub.click(buttonWithText(item.menu)))) {
    await hub.key('Escape')
    return { name: item.name, problems: [`ligne « ${item.menu} » introuvable dans le menu`] }
  }
  if (item.then) {
    // Une vue DANS la fenêtre (Radios) : on attend que la fenêtre soit là, on clique, et la mesure repart de zéro
    await sleep(900)
    if (!(await hub.click(buttonWithText(item.then, `document.querySelector('.modal')`)))) {
      problems.push(`bouton « ${item.then} » introuvable dans la fenêtre`)
    }
    await hub.eval(`window.__robotSizes = []`)
  }
  await sleep(WATCH_MS)
  const sizes = await hub.eval(`(window.__robotMeasuring = false, window.__robotSizes)`)
  if (sizes.length === 0) problems.push("la fenêtre ne s'est pas ouverte")
  for (const change of sizeChanges(sizes).filter((c) => c.after > GRACE_MS)) {
    problems.push(`change de taille ${change.after} ms après l'ouverture : ${change.from} → ${change.to}`)
  }
  // 2. Fermeture : Échap (deux fois pour une vue dans la fenêtre : la première revient à son accueil)
  for (let i = 0; i < 3 && (await hub.eval(`!!document.querySelector('.modal')`)); i++) {
    await hub.key('Escape')
    await sleep(700)
  }
  if (await hub.eval(`!!document.querySelector('.modal')`)) problems.push('ne se ferme pas avec Échap')
  return { name: item.name, problems, sizes: sizes.length, size: sizes.length ? `${sizes.at(-1).w}×${sizes.at(-1).h}` : '' }
}

/** Joue la campagne. Renvoie le nombre de fenêtres à problème. */
export async function runMenus(cdpPort, filters = []) {
  const target = (await listPages(cdpPort)).find((page) => !page.url.includes('#'))
  if (!target) throw new Error("Hub introuvable : l'appli tourne-t-elle (scripts\\robot\\lancer-appli.cmd) ?")
  const hub = await new Page(target).open()
  const wanted = WINDOWS.filter((w) => filters.length === 0 || filters.some((f) => w.name.toLowerCase().includes(f.toLowerCase())))
  let bad = 0
  for (const item of wanted) {
    const result = await checkWindow(hub, item)
    if (result.problems.length) bad++
    console.log(`${result.problems.length ? '❌' : '✅'} ${result.name}${result.size ? ` (${result.size}, ${result.sizes} mesures)` : ''}`)
    for (const problem of result.problems) console.log(`     - ${problem}`)
  }
  for (const error of hub.consoleErrors) console.log(`  ⚠ erreur dans la console : ${error.text.slice(0, 200)}`)
  hub.close()
  console.log(`\n[robot] Menus : ${wanted.length - bad} / ${wanted.length} fenêtres sans problème`)
  return bad
}
