// Analyse de ce que l'espion (Espion.cs) a vu pendant un scénario.
// Il transforme des milliers d'images notées en quelques « épisodes » lisibles :
//  - bureau  : on a vu derrière Gamer Room (le fond témoin vert) ;
//  - jeu     : la fenêtre d'un faux jeu était visible (rose) ;
//  - launcher / accueil : un faux launcher (bleu) ou un faux écran d'accueil (cyan) était visible ;
//  - barre   : la barre des tâches de Windows est sortie ;
//  - flashs  : une image très différente de ses voisines (l'écran a « sauté » une fraction de seconde).

import { existsSync, readFileSync } from 'node:fs'

/** Lit le fichier de l'espion (une ligne = un objet JSON) : les images notées, dans l'ordre. */
export function readSpy(file) {
  if (!existsSync(file)) return []
  return readFileSync(file, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      try {
        return JSON.parse(line)
      } catch {
        return null // (dernière ligne coupée si l'espion a été arrêté brutalement)
      }
    })
    .filter((frame) => frame && (frame.v !== undefined || frame.ecran))
}

/**
 * Regroupe les images qui remplissent `test` en épisodes (deux images à moins de 120 ms = le même épisode).
 * Chaque épisode : début, fin, durée, la plus forte valeur de `measure`, et les photos prises pendant.
 */
function episodes(frames, test, measure) {
  const list = []
  let current = null
  for (const frame of frames) {
    if (!test(frame)) continue
    if (current && frame.t - current.end <= 120) {
      current.end = frame.t
      current.images++
      current.max = Math.max(current.max, measure(frame))
    } else {
      current = { start: frame.t, end: frame.t, images: 1, max: measure(frame), photos: [] }
      list.push(current)
    }
    if (frame.photo) current.photos.push(frame.photo)
  }
  for (const episode of list) episode.duration = episode.end - episode.start
  return list
}

/** Fenêtres de Windows lui-même (barre des tâches, clavier tactile, infobulles…) : pas « un autre programme ». */
const IGNORED_CLASSES = new Set(['Shell_TrayWnd', 'Shell_SecondaryTrayWnd', 'tooltips_class32', 'IME', 'Windows.UI.Core.CoreWindow', 'XamlExplorerHostIslandWindow', 'TopLevelWindowForOverflowXamlIsland',
  // (calque transparent de la carte graphique, posé sur tout l'écran : on ne le voit pas)
  'CEF-OSC-WIDGET'])

/** Tout ce que l'espion a vu, entre `from` et `to` (heures comme Date.now()). */
export function analyse(allFrames, from = 0, to = Infinity) {
  const frames = allFrames.filter((frame) => frame.v !== undefined && frame.t >= from && frame.t <= to)
  // (hauteur de l'écran : notée par l'espion sur sa première ligne)
  const screenHeight = allFrames.find((frame) => frame.ecran)?.ecran[1] ?? 1080
  const screenWidth = allFrames.find((frame) => frame.ecran)?.ecran[0] ?? 1920

  // La barre des tâches : sortie quand sa fenêtre (Shell_TrayWnd) remonte dans l'écran
  const taskbar = []
  let taskbarShown = null
  for (const frame of frames) {
    if (!frame.pile) continue
    const bar = frame.pile.find((w) => w.classe === 'Shell_TrayWnd')
    // (rangée, il n'en dépasse que 2 pixels en bas de l'écran ; sortie, son haut remonte nettement dans l'écran)
    const shown = !!bar && bar.rect[1] <= screenHeight - 20
    if (shown && !taskbarShown) taskbarShown = { start: frame.t }
    if (!shown && taskbarShown) {
      taskbar.push({ ...taskbarShown, end: frame.t, duration: frame.t - taskbarShown.start })
      taskbarShown = null
    }
  }
  if (taskbarShown && frames.length) taskbar.push({ ...taskbarShown, end: frames.at(-1).t, duration: frames.at(-1).t - taskbarShown.start })

  // Flash : la lumière de l'écran saute d'un coup, puis revient presque où elle était en moins de 5 images
  const flashes = []
  for (let i = 1; i < frames.length - 1; i++) {
    const before = frames[i - 1].l
    const jump = frames[i].l - before
    if (Math.abs(jump) < 14 || frames[i].d < 10) continue
    const back = frames.slice(i + 1, i + 6).find((f) => Math.abs(f.l - before) <= 4)
    if (back && (flashes.length === 0 || frames[i].t - flashes.at(-1).t > 300)) {
      flashes.push({ t: frames[i].t, jump, duration: back.t - frames[i].t })
    }
  }

  // Qui a eu la main, dans l'ordre
  // (l'espion renote la fenêtre quand sa transparence change, pendant un fondu : on ne garde que les changements de fenêtre)
  const foreground = frames
    .filter((f) => f.main)
    .map((f) => ({ t: f.t, h: f.main.h, exe: f.main.exe, titre: f.main.titre, classe: f.main.classe }))
    .filter((f, i, list) => i === 0 || f.h !== list[i - 1].h)

  // Les fenêtres d'autres programmes posées AU-DESSUS de Gamer Room (un launcher qui « pop », la fenêtre du panneau) :
  // dans l'ordre des fenêtres, tout ce qui précède la plus basse des grandes fenêtres de Gamer Room.
  // Une ligne à chaque changement : { t, fin, fenetres } (`fin` = jusqu'à quand cet ordre a duré).
  const above = []
  // (Et à part : quand la fenêtre « Choisir un dossier » d'un FAUX launcher se voit. Gamer Room doit la rendre transparente,
  //  puis la garder derrière le hub)
  const dialogs = []
  const ours = (w) => /^(electron|gamer room)/i.test(w.exe ?? '')
  const isSeen = (w) => !(w.alpha !== undefined && w.alpha <= 2)
  const aboveHub = (pile) => {
    const big = (w) => (w.rect[2] - w.rect[0]) * (w.rect[3] - w.rect[1]) > 0.8 * screenWidth * screenHeight
    const floor = pile.findLastIndex((w) => ours(w) && big(w))
    return floor < 0 ? [] : pile.slice(0, floor)
  }
  const foreignAbove = (pile) =>
    aboveHub(pile)
      .filter((w) => !ours(w) && !/^(robot|fauxjeu|espion)/i.test(w.exe ?? '') && !IGNORED_CLASSES.has(w.classe) && isSeen(w))
      .map((w) => ({ h: w.h, exe: w.exe, titre: w.titre, classe: w.classe, rect: w.rect }))
  let before = null // (le dernier ordre connu AVANT `from` : c'est lui qui vaut au début)
  for (const frame of allFrames) {
    if (!frame.pile || frame.t > to) continue
    if (frame.t < from) before = frame.pile
    else {
      if (aboveHub(frame.pile).some((w) => w.classe === '#32770' && /^robot/i.test(w.exe ?? '') && isSeen(w))) dialogs.push(frame.t)
      if (before && above.length === 0) above.push({ t: from, fenetres: foreignAbove(before) })
      above.push({ t: frame.t, fenetres: foreignAbove(frame.pile) })
    }
  }
  if (before && above.length === 0) above.push({ t: from, fenetres: foreignAbove(before) })
  const lastTime = frames.at(-1)?.t ?? from
  above.forEach((entry, i) => (entry.fin = above[i + 1]?.t ?? lastTime))

  return {
    images: frames.length,
    dessus: above,
    boites: dialogs,
    // (une image toutes les 17 ms environ : si l'espion a pris du retard, les trous sont notés)
    gaps: frames.filter((f, i) => i > 0 && f.t - frames[i - 1].t > 80).length,
    bureau: episodes(frames, (f) => f.v > 0.004 || f.vv > 0.04 || f.b > 0.02, (f) => Math.max(f.v, f.vv, f.b)),
    jeu: episodes(frames, (f) => f.r > 0.02, (f) => f.r),
    launcher: episodes(frames, (f) => f.bl > 0.01, (f) => f.bl),
    accueil: episodes(frames, (f) => f.o > 0.005, (f) => f.o),
    // (jaune : la fenêtre d'un autre programme, appelée par un faux launcher, voir « --page » de FauxJeu.cs)
    page: episodes(frames, (f) => (f.pg ?? 0) > 0.02, (f) => f.pg ?? 0),
    // (écran presque tout blanc : la fenêtre d'un jeu qui n'a encore rien dessiné)
    blanc: episodes(frames, (f) => f.w > 0.9, (f) => f.w),
    // (écran noir : rien du tout dessus. « Le titre », une animation de lancement, attend avec le seul nom du jeu sur du noir)
    noir: episodes(frames, (f) => f.n > 0.998, (f) => f.n),
    barre: taskbar,
    flashs: flashes,
    main: foreground
  }
}
