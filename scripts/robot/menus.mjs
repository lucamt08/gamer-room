// Campagne « menus du hub » du robot testeur : ouvre une par une les pages du bandeau (Musique, Amis, Son, Paramètres) et
// les fenêtres du hub (Rechercher, Ajouter un jeu, Retirer des jeux, Mes manettes), et vérifie deux choses :
//  1. chacune s'ouvre bien, et se referme bien avec Échap (jusqu'au hub) ;
//  2. elle ne CHANGE PAS DE TAILLE après son ouverture. Une fenêtre qui s'ouvre petite puis grandit d'un coup quand
//     son contenu arrive (la liste des jeux trouvés, par exemple) fait « pas fini » : la place doit être réservée dès
//     le début.
// La taille est lue dans la page elle-même, à chaque image, pendant 4 secondes (taille de mise en page : l'animation
// d'ouverture, qui est un simple zoom, ne compte pas).
//
// Usage : node scripts/robot/robot.mjs menus      (l'appli doit tourner, voir lancer-appli.cmd)
import { listPages, Page } from './cdp.mjs'

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Ce qu'il faut ouvrir : `word` = son mot dans le bandeau (floors/bandList.ts), `then` = les boutons à cliquer ensuite, dans la page. */
const WINDOWS = [
  { name: 'Rechercher', word: 'search' },
  { name: 'Musique', word: 'music' },
  { name: 'Amis', word: 'friends' },
  { name: 'Son', word: 'sound' },
  { name: 'Paramètres', word: 'settings' },
  { name: 'Ajouter un jeu', word: 'settings', then: ['Jeux', 'Ajouter un jeu'] },
  { name: 'Retirer des jeux', word: 'settings', then: ['Jeux', 'Retirer des jeux'] },
  { name: 'Mes manettes', word: 'settings', then: ['Manette', 'Voir et changer les touches'] }
]

/** Ce qui est ouvert par-dessus le hub : une fenêtre (components/Modal.tsx), ou une page (fullpage/FullPage.tsx). */
const OPEN = '.modal, .gm.fp.is-there'
/** Le temps qu'une page, ou une fenêtre, arrive (ou laisse sa place à l'autre). */
const ARRIVES_MS = 1_200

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

/** Démarre la mesure : à chaque image, la taille de ce qui est ouvert est notée dans la page. */
const START_MEASURE = `(() => {
  window.__robotSizes = []
  window.__robotMeasuring = true
  const tick = () => {
    if (!window.__robotMeasuring) return
    const box = document.querySelector('${OPEN}')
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

/** « Échap » jusqu'au hub. Faux : quelque chose reste ouvert. */
async function closeAll(hub) {
  for (let i = 0; i < 5; i++) {
    if (!(await hub.eval(`!!document.querySelector('${OPEN}')`))) return true
    await hub.key('Escape')
    await sleep(ARRIVES_MS)
  }
  return !(await hub.eval(`!!document.querySelector('${OPEN}')`))
}

/** Ouvre une page ou une fenêtre, la regarde, la referme. Renvoie { name, problems: [...], sizes: nombre de mesures }. */
async function checkWindow(hub, item) {
  const problems = []
  await closeAll(hub)
  // 1. Son mot, en haut à droite, puis ses boutons
  if (!(await hub.click(`document.querySelector('.band-pill[data-id="${item.word}"]')`))) {
    return { name: item.name, problems: ['mot introuvable dans le bandeau'] }
  }
  for (const text of item.then ?? []) {
    await sleep(ARRIVES_MS)
    if (!(await hub.click(buttonWithText(text, `document.querySelector('${OPEN}')`)))) {
      problems.push(`bouton « ${text} » introuvable`)
    }
  }
  // (une fenêtre prend la place de la page : la mesure ne commence qu'une fois la page partie)
  if (item.then) await sleep(ARRIVES_MS / 2)
  await hub.eval(START_MEASURE)
  await sleep(WATCH_MS)
  const sizes = await hub.eval(`(window.__robotMeasuring = false, window.__robotSizes)`)
  if (sizes.length === 0) problems.push("la fenêtre ne s'est pas ouverte")
  for (const change of sizeChanges(sizes).filter((c) => c.after > GRACE_MS)) {
    problems.push(`change de taille ${change.after} ms après l'ouverture : ${change.from} → ${change.to}`)
  }
  // 2. Fermeture : Échap, jusqu'au hub (une fenêtre ouverte depuis une page y ramène d'abord)
  if (!(await closeAll(hub))) problems.push('ne se ferme pas avec Échap')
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
