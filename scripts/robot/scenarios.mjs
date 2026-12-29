// Les SCÉNARIOS du robot testeur : ce qu'un joueur peut faire (ou subir) autour du lancement d'un jeu.
//
// Un scénario = un nom, un titre, et `run(r)` qui pilote l'appli avec le robot `r` (voir la classe Robot de
// robot.mjs). Les règles communes sont vérifiées toutes seules après CHAQUE scénario :
//  - on ne voit jamais le bureau (le fond témoin vert), ni la barre des tâches ;
//  - à la fin, le hub est revenu (visible, avec la main, rideau levé) ;
//  - à la fin, plus aucun programme du jeu ne tourne ;
//  - aucune erreur dans les pages de l'appli.
// Un scénario n'ajoute que ce qui lui est propre, avec r.expect(…) et r.afterwards(…).
//
// Ajouter un cas : un faux jeu dans faux-jeux.mjs (si besoin), puis un bloc ici.

import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { JOURNAL, PAGE_ARGS, PAGE_EXE, PAGE_PLACE, SHOP_ARGS, SHOP_EXE } from './faux-jeux.mjs'

/**
 * L'AVANT-LANCEMENT dans la page du hub (du code, lu par hub.eval). Il a deux allures, selon l'animation de lancement choisie
 * dans les Paramètres : celle d'origine (LaunchStage.tsx), ou celles de film/ : « Jouer » est alors celui du hub, seuls
 * quelques mots s'ajoutent à côté (film/hub/StageWords.tsx).
 */
const STAGE = {
  /** Il est là, et il répond. */
  live: `!!document.querySelector('.launch-stage:not(.is-leaving):not(.is-launching), .film-words.is-live')`,
  /** Il est encore à l'écran, même en train de partir. */
  shown: `!!document.querySelector('.launch-stage, .app.staging, html.film-on')`,
  /** Le mot choisi. */
  chosen: `document.querySelector('.launch-stage .is-focus, .film-words .is-focus, .details .play-btn.is-focus')?.textContent?.trim() ?? ''`,
  /** Son bouton « Jouer », ou « Reprendre le jeu ». */
  play: `(document.querySelector('.launch-stage-play') ?? document.querySelector('.details .play-btn'))?.textContent?.trim() ?? ''`
}

/** Clique sur une grosse tuile sous la fenêtre du panneau (« Mes mails », « Gmail »…), dans la page `where`. */
async function clickTile(r, where, label) {
  const page = await r.page(where)
  const find = `[...document.querySelectorAll('.launcher-tile')].find((b) => b.textContent.trim() === ${JSON.stringify(label)})`
  // DA principale : la tuile « Mes mails » n'est pas affichée (seule la légende reste, theme/da-classic.css), on la
  // demande donc comme le bouton Menu de la manette. (Un clic sur une tuile cachée partait dans le coin de l'écran :
  // il fermait le panneau.)
  const hidden = await page.eval(`(() => { const tile = ${find}; return !!tile && tile.offsetParent === null })()`)
  if (hidden && label === 'Mes mails') {
    await r.mails({ ouvrir: true })
    r.step('« Mes mails » demandé comme à la manette (tuile cachée dans cette DA)')
    return true
  }
  if (hidden) {
    r.fail(`La tuile « ${label} » existe mais n’est pas affichée`)
    return false
  }
  const done = await page.click(find)
  r.expect(done, `Pas de tuile « ${label} » sous la fenêtre du panneau`)
  r.step(`Clic sur la tuile « ${label} »`)
  return done
}

/**
 * Une page d'essai, à ouvrir dans le VRAI navigateur par défaut du joueur (scénario « navigateur-reel »). Renvoie
 * les options du faux launcher qui l'ouvre après 5 s, comme Windows ouvre un lien (jamais explorer.exe).
 */
function realBrowserArgs() {
  const folder = join(dirname(JOURNAL), 'essai-navigateur')
  mkdirSync(folder, { recursive: true })
  const file = join(folder, 'page.html')
  writeFileSync(
    file,
    '<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Essai Gamer Room</title></head>' +
      '<body style="margin:0;padding:60px;background:#fff000;font:22px sans-serif"><h1>Page d\'essai du robot de Gamer Room</h1>' +
      '<p>Ouverte par un faux launcher pour un essai. Tu peux fermer cet onglet.</p><input autofocus placeholder="zone de texte d\'essai"></body></html>'
  )
  const rundll = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'rundll32.exe')
  return ['--launcher', '--launcher-reste', '--titre', 'Boutique', '--journal', JOURNAL, '--detache', '--apres', '5000', '--lance', rundll, '--lance-args', `url.dll,FileProtocolHandler;${pathToFileURL(file).href}`]
}

/** Les places notées par la fausse page (voir PageWindow dans FauxJeu.cs) : « gauche,haut,largeur,hauteur,état ». */
const pagePlaces = (r) => r.journal().filter((e) => /^page-place /.test(e.what)).map((e) => e.what.slice('page-place '.length))

/**
 * La fausse page a été EMPRUNTÉE puis RENDUE : son programme tourne toujours (jamais fermée), et elle a retrouvé la
 * place que « le joueur » lui avait donnée. `state` : l'état attendu à la fin (Normal, ou Minimized pour une
 * fenêtre qui était agrandie : rendue réduite, « à rouvrir agrandie »).
 */
function pageGivenBack(r, state = 'Normal') {
  r.expect(r.fakeProcesses().some((p) => /RobotPage/.test(p.name)), 'La page a été FERMÉE : elle devait seulement être rendue')
  const places = pagePlaces(r)
  r.expect(places.length > 1, 'La page n’a jamais bougé : elle n’a pas été montrée dans le panneau')
  r.expect(places.at(-1) === `${PAGE_PLACE},${state}`, `La page n’a pas retrouvé sa place : ${PAGE_PLACE},${state} attendu, ${places.at(-1)} à la fin`)
}

/** Après le scénario : la page n'a plus JAMAIS été visible à partir de cette étape (elle est derrière Gamer Room). */
const neverPageAfter = (label) => (seen, r) => {
  for (const e of seen({ from: label, after: 600 }).page) {
    r.fail(`La page est restée visible (ou est repassée devant) pendant ${(e.duration / 1000).toFixed(1)} s après « ${label} »`)
  }
}

/** Après le scénario : la page (jaune) a bien été vue à l'écran entre ces deux étapes. */
const pageSeenBetween = (from, to) => (seen, r) => {
  r.expect(seen({ from, to }).page.length > 0, `La page n’a jamais été vue à l’écran entre « ${from} » et « ${to} »`)
}

/** Attend que le jeu soit à l'écran : trouvé par Gamer Room, rideau levé, hub caché. */
async function inGame(r, timeout = 30_000) {
  await r.until('Jeu trouvé par Gamer Room', (s) => s.enJeu, timeout)
  const ok = await r.until('Rideau levé sur le jeu', (s) => s.enJeu && !s.rideau.couvre && !s.hub?.visible, 30_000)
  r.step('Jeu à l’écran')
  return ok
}

/** Ouvre le menu en jeu (appui long) et choisit « Quitter le jeu ». */
async function quitFromMenu(r) {
  await r.longPress()
  await r.until('Menu en jeu ouvert', (s) => s.menuEnJeu, 8_000)
  await r.sleep(1_200) // (le temps de voir le menu ; overlayChoice attend en plus qu'il soit prêt)
  await r.overlayChoice('quit')
}

/**
 * Après le scénario : quand le menu en jeu se referme (« Reprendre »), c'est le jeu qui a la main, vu par l'espion
 * (fenêtre au premier plan), dans la seconde et demie. Le faux jeu ne le note pas lui-même : il est figé dès l'appui
 * long, AVANT que le menu lui prenne la main, et rendu après l'avoir récupérée. De son côté, il ne la perd jamais
 * (c'est voulu, voir showOverlay dans gameOverlay.ts).
 */
const gameFocusedAfterResume = (seen, r) => {
  const resumedAt = r.timeOf('Menu en jeu : resume')
  const game = seen({ from: 'Menu en jeu : resume', to: 'appui long' }).main.find((e) => e.exe.startsWith('Robot'))
  r.expect(game && game.t - resumedAt < 1_500, 'Après la fermeture du menu, le jeu n’a pas repris la main')
}

/** Après le scénario : la fenêtre du jeu n'a JAMAIS été visible à partir de cette étape. */
const neverGameAfter = (label) => (seen, r) => {
  for (const e of seen({ from: label }).jeu) {
    r.fail(`Le jeu est apparu à l'écran ${((e.start - r.timeOf(label)) / 1000).toFixed(1)} s après « ${label} » (pendant ${(e.duration / 1000).toFixed(1)} s)`)
  }
}

/** Après le scénario : le jeu a bien été vu en plein écran, et jamais dans une petite fenêtre. */
const gameSeenFullscreen = (seen, r) => {
  const all = seen()
  r.expect(all.jeu.some((e) => e.max >= 0.9), 'Le jeu n’a jamais été vu en plein écran')
  const small = all.jeu.filter((e) => e.max < 0.85 && e.duration >= 60)
  for (const e of small) r.fail(`Jeu vu dans une petite fenêtre (${(e.max * 100).toFixed(0)} % de l'écran) pendant ${(e.duration / 1000).toFixed(2)} s`)
}

/**
 * Gamer Room répond-il toujours ? Pendant `ms`, l'état est demandé toutes les 250 ms : aucune réponse ne doit
 * mettre plus de 1,5 s (un processus principal figé = plus de souris, de clavier ni de manette).
 */
async function staysResponsive(r, ms, when) {
  const end = Date.now() + ms
  let worst = 0
  while (Date.now() < end) {
    const asked = Date.now()
    await r.state()
    worst = Math.max(worst, Date.now() - asked)
    await r.sleep(250)
  }
  r.expect(worst < 1_500, `Gamer Room n'a pas répondu pendant ${(worst / 1000).toFixed(1)} s ${when}`)
}

/** Le milieu d'un rectangle « gauche,haut,largeur,hauteur » noté par un faux jeu, ou un point plus précis (`dx`, `dy` de 0 à 1). */
function pointIn(place, dx = 0.5, dy = 0.5) {
  const [x, y, width, height] = place.split(',').map(Number)
  return [x + width * dx, y + height * dy]
}

/** Où est cet élément de la fenêtre de réglages en ce moment (101 et 102 : ses listes, 103 : sa case, 1 : « OK »). */
function settingsPlace(r, id) {
  const places = r.journal().filter((e) => /^reglages-places/.test(e.what)).at(-1)?.what ?? ''
  return new RegExp(` ${id}:([-\\d,]+)`).exec(places)?.[1] ?? null
}

/** Attend que la fenêtre de réglages du jeu soit dans le panneau, et qu'elle ne bouge plus. */
async function settingsShown(r) {
  await r.launch('reglages')
  const shown = await r.until('Fenêtre de réglages montrée dans le panneau', (s) => s.panneau.rideau && s.panneau.montree, 25_000)
  if (!shown) return false
  r.step('Fenêtre de réglages à l’écran')
  await r.sleep(1_500)
  return true
}

/** Après le scénario : le faux jeu n'a jamais ouvert sa fenêtre (d'après son propre journal). */
const windowNeverOpened = (r) => {
  const opened = r.journal().filter((e) => /^fenetre-visible/.test(e.what))
  r.expect(opened.length === 0, `Le jeu a quand même ouvert sa fenêtre (${opened.map((e) => e.exe).join(', ')})`)
}

/** Les faux jeux qui tiennent l'écran à eux tout seuls, et ce que chacun fait en perdant la main. */
const EXCLUSIVE_GAMES = {
  exclusif: 'plein écran exclusif',
  'exclusif-tetu': 'exclusif qui ne se range jamais',
  'dessus-reduit': 'toujours au-dessus, et qui se réduit, comme Baldur’s Gate 3',
  'exclusif-reduit': 'exclusif qui se réduit',
  'exclusif-lent': 'exclusif qui se réduit un peu plus tard'
}

export const SCENARIOS = [
  {
    name: 'lancer-puis-quitter',
    title: 'Lancer un jeu, jouer, quitter par le menu en jeu',
    async run(r) {
      await r.launch('normal')
      if (!(await inGame(r))) return
      await r.sleep(2_500)
      await quitFromMenu(r)
      r.afterwards(gameSeenFullscreen)
      r.afterwards((seen) => {
        // Entre « Jeu à l'écran » et l'appui long, le jeu doit couvrir tout l'écran, sans trou
        const playing = seen({ from: 'Jeu à l’écran', to: 'appui long', after: 800 })
        r.expect(playing.jeu.length === 1, `Pendant la partie, le jeu a disparu ou clignoté (${playing.jeu.length} apparition(s))`)
      })
    }
  },
  {
    name: 'annuler-pendant-chargement',
    title: 'Annuler sur l’écran de chargement (le jeu n’a pas encore ouvert sa fenêtre)',
    async run(r) {
      await r.launch('lent')
      await r.until('Écran de chargement', (s) => s.rideau.couvre && !s.hub?.visible)
      await r.sleep(1_500)
      await r.cancel()
      await r.untilHubBack()
      await r.sleepSinceLaunch(11_000) // (sans annulation, la fenêtre du jeu serait arrivée 9 s après le lancement)
      windowNeverOpened(r)
      r.afterwards(neverGameAfter('Annuler'))
    }
  },
  {
    name: 'annuler-pendant-animation',
    title: 'Fermeture forcée pendant l’animation de lancement du hub (avant l’écran de chargement)',
    async run(r) {
      await r.launch('lent')
      await r.sleep(400)
      await r.kill()
      await r.untilHubBack()
      await r.sleepSinceLaunch(11_000) // (la fenêtre serait arrivée 9 s après le lancement)
      windowNeverOpened(r)
      r.afterwards(neverGameAfter('Fermeture forcée'))
    }
  },
  {
    name: 'annuler-au-demarrage',
    title: 'Annuler à l’instant où l’écran de chargement arrive (le .exe démarre à ce moment)',
    async run(r) {
      await r.launch('lent')
      await r.until('Écran de chargement', (s) => s.rideau.couvre)
      await r.kill()
      await r.untilHubBack()
      await r.sleepSinceLaunch(11_000) // (la fenêtre serait arrivée 9 s après le lancement)
      windowNeverOpened(r)
      r.afterwards(neverGameAfter('Fermeture forcée'))
    }
  },
  {
    name: 'annuler-magasin',
    title: 'Annuler un jeu de magasin : le magasin démarre quand même le jeu 9 s plus tard',
    mayRemain: /Magasin/,
    async run(r) {
      await r.launch('magasin-lent')
      await r.until('Écran de chargement', (s) => s.rideau.couvre && !s.hub?.visible)
      await r.sleep(3_000)
      await r.cancel()
      await r.untilHubBack()
      await r.sleepSinceLaunch(14_000) // (le magasin démarre le jeu 12 s après l'ordre)
      windowNeverOpened(r)
      r.afterwards(neverGameAfter('Annuler'))
    }
  },
  {
    name: 'annuler-anti-triche-fige',
    title: 'Annuler pendant que l’anti-triche du jeu ne répond plus (comme Inazuma Eleven) : Gamer Room ne se fige pas',
    mayRemain: /Magasin/,
    async run(r) {
      await r.launch('anti-triche-fige')
      await r.until('Écran de chargement', (s) => s.rideau.couvre && !s.hub?.visible)
      // (la fenêtre de l'anti-triche est là… et ne répond plus pendant 20 s)
      await r.untilJournal(/^fenetre-visible/)
      await r.sleep(1_500)
      const asked = Date.now()
      await r.cancel()
      await r.untilHubBack(10_000)
      const took = Date.now() - asked
      r.expect(took < 5_000, `Hub revenu ${(took / 1000).toFixed(1)} s après « Annuler » : Gamer Room attendait la fenêtre figée`)
      await staysResponsive(r, 6_000, 'après « Annuler »')
      r.afterwards(neverGameAfter('Annuler'))
    }
  },
  {
    name: 'annuler-relais',
    title: 'Annuler un jeu lancé par un relais (le .exe lancé s’est déjà fermé)',
    async run(r) {
      await r.launch('relais')
      await r.until('Écran de chargement', (s) => s.rideau.couvre && !s.hub?.visible)
      await r.sleep(2_500)
      await r.cancel()
      await r.untilHubBack()
      await r.sleep(8_000)
      windowNeverOpened(r)
      r.afterwards(neverGameAfter('Annuler'))
    }
  },
  {
    name: 'annuler-quand-le-launcher-demarre-le-jeu',
    title: 'Annuler pile au moment où le launcher démarre le jeu',
    async run(r) {
      await r.launch('launcher')
      await r.untilJournal(/^launcher-visible/)
      await r.sleep(1_350) // (le launcher démarre le jeu 1,5 s après son ouverture)
      await r.cancel()
      await r.untilHubBack()
      await r.sleep(8_000)
      windowNeverOpened(r)
      r.afterwards(neverGameAfter('Annuler'))
    }
  },
  {
    name: 'annuler-depuis-le-panneau-du-launcher',
    title: 'Launcher montré dans le panneau : fermer le panneau puis annuler, pile quand il démarre le jeu',
    async run(r) {
      await r.launch('launcher-lent')
      await r.until('Launcher montré dans le panneau', (s) => s.panneau.rideau, 15_000)
      const shown = await r.untilJournal(/^launcher-visible/)
      // (le launcher démarre le jeu 3 s après son ouverture : on vise cet instant)
      if (shown) await r.sleep(Math.max(0, shown.t + 2_850 - Date.now()))
      await r.cancel()
      await r.untilHubBack()
      await r.sleep(8_000)
      windowNeverOpened(r)
      r.afterwards(neverGameAfter('Annuler'))
    }
  },
  {
    name: 'relancer-apres-annulation',
    title: 'Annuler un jeu, puis en lancer un autre aussitôt',
    async run(r) {
      await r.launch('lent')
      await r.until('Écran de chargement', (s) => s.rideau.couvre && !s.hub?.visible)
      await r.sleep(1_500)
      await r.cancel()
      await r.untilHubBack()
      await r.launch('normal')
      if (!(await inGame(r))) return
      await r.sleep(2_000)
      await quitFromMenu(r)
    }
  },
  {
    name: 'relancer-le-meme-jeu-apres-annulation',
    title: 'Annuler un jeu, puis relancer LE MÊME : il doit démarrer normalement',
    async run(r) {
      await r.launch('lent')
      await r.until('Écran de chargement', (s) => s.rideau.couvre && !s.hub?.visible)
      await r.sleep(1_500)
      await r.cancel()
      await r.untilHubBack()
      await r.sleep(500)
      await r.launch('lent')
      if (!(await inGame(r))) return
      await r.sleep(2_000)
      await quitFromMenu(r)
      r.afterwards(gameSeenFullscreen)
    }
  },
  {
    name: 'double-lancement',
    title: 'Deux demandes de lancement coup sur coup : un seul jeu doit s’ouvrir',
    async run(r) {
      await r.launch('normal', { direct: true })
      await r.sleep(120)
      await r.launch('normal', { direct: true })
      if (!(await inGame(r))) return
      await r.sleep(2_000)
      const opened = r.journal().filter((e) => /^fenetre-visible/.test(e.what))
      r.expect(opened.length === 1, `${opened.length} fenêtres de jeu ouvertes au lieu d'une`)
      await quitFromMenu(r)
    }
  },
  {
    name: 'jeu-qui-plante',
    title: 'Le jeu plante au démarrage, sans jamais ouvrir de fenêtre',
    async run(r) {
      await r.launch('plante')
      await r.untilJournal(/^meurt/)
      r.step('Le jeu a planté')
      const back = await r.untilHubBack(45_000)
      const waited = Date.now() - r.timeOf('Le jeu a planté')
      r.expect(!back || waited < 15_000, `Le hub a mis ${(waited / 1000).toFixed(0)} s à revenir après le plantage du jeu (écran de chargement figé)`)
    }
  },
  {
    name: 'jeu-qui-se-ferme-seul',
    title: 'Le jeu se ferme tout seul en pleine partie',
    async run(r) {
      await r.launch('ephemere')
      if (!(await inGame(r))) return
      await r.untilJournal(/^fenetre-fermee/)
      r.step('Le jeu s’est fermé')
      const back = await r.untilHubBack()
      const waited = Date.now() - r.timeOf('Le jeu s’est fermé')
      r.expect(!back || waited < 8_000, `Le hub a mis ${(waited / 1000).toFixed(0)} s à revenir après la fermeture du jeu`)
    }
  },
  {
    name: 'bouton-court-puis-reprendre',
    title: 'En jeu : appui court (hub avec « Reprendre »), puis reprise du jeu',
    async run(r) {
      await r.launch('normal')
      if (!(await inGame(r))) return
      await r.sleep(2_500)
      await r.shortPress()
      await r.until('Hub ouvert pendant la partie', (s) => s.hub?.visible && s.hub.aLaMain && !s.rideau.couvre, 15_000)
      r.step('Hub à l’écran')
      await r.sleep(2_000)
      // Jeu lancé SANS l'avant-lancement (commande directe, comme la fiche du jeu) : le hub revient quand même sur
      // l'avant-lancement du jeu en cours, avec « Reprendre le jeu » (DA principale)
      const hub = await r.page('hub')
      if (await hub.eval(`document.documentElement.classList.contains('da-classic')`)) {
        r.photo('hub-pendant-la-partie')
        r.expect(
          await hub.eval(STAGE.live),
          'Hub rouvert pendant la partie (jeu lancé sans l’avant-lancement) : l’avant-lancement n’est pas là'
        )
        const label = await hub.eval(STAGE.chosen)
        r.expect(/Reprendre le jeu/.test(label), `Hub rouvert pendant la partie : le bouton choisi dit « ${label} » au lieu de « Reprendre le jeu »`)
      }
      await r.resume()
      await r.until('Jeu repris', (s) => s.enJeu && !s.hub?.visible && !s.rideau.couvre, 15_000)
      r.step('Jeu repris')
      await r.sleep(2_000)
      const focus = r.journal().filter((e) => e.what === 'a-la-main')
      r.expect(focus.at(-1)?.t > r.timeOf('« Reprendre'), 'Après « Reprendre », le jeu n’a pas repris la main (clavier / manette)')
      await quitFromMenu(r)
      r.afterwards((seen) => {
        const onHub = seen({ from: 'Hub à l’écran', to: '« Reprendre', after: 300 })
        r.expect(onHub.jeu.length === 0, 'Le jeu est resté visible alors que le hub était ouvert')
        const resumed = seen({ from: 'Jeu repris', to: 'appui long', after: 500 })
        r.expect(resumed.jeu.some((e) => e.max >= 0.9), 'Après « Reprendre », le jeu n’est pas revenu en plein écran')
      })
    }
  },
  // Le jeu lancé PAR L'AVANT-LANCEMENT (Entrée sur le carrousel, puis Entrée sur « Jouer ») : le geste normal du joueur,
  // alors que les autres scénarios passent par la commande directe. L'avant-lancement restait ouvert toute la partie :
  // le bouton Xbox / PS ramenait le hub avec « Jouer / Infos / Retour » par-dessus le carrousel, et plus aucun bouton
  // n'écoutait (joueur bloqué, Zelda le 19/12). Ici, comme lui : hub rouvert, puis Entrée sur le carrousel pour reprendre.
  {
    name: 'bouton-court-apres-avant-lancement',
    title: 'Jeu lancé par l’avant-lancement (Entrée, Entrée) : appui court, l’avant-lancement revient avec « Reprendre le jeu », utilisable',
    async run(r) {
      const hub = await r.page('hub')
      if (!(await r.openStage('normal'))) return
      if (!(await hub.eval(STAGE.live))) return r.fail('Entrée sur le carrousel n’a pas ouvert l’avant-lancement')
      r.step('Lancer « normal » par l’avant-lancement')
      r.launchedAt = Date.now()
      await hub.key('Enter')
      if (!(await inGame(r))) return
      await r.sleep(2_500)
      await r.shortPress()
      await r.until('Hub ouvert pendant la partie', (s) => s.hub?.visible && s.hub.aLaMain && !s.rideau.couvre, 15_000)
      r.step('Hub à l’écran')
      await r.sleep(2_500) // (le temps que les cartes reviennent)
      r.photo('hub-pendant-la-partie')
      // L'avant-lancement du jeu est revenu, et il RÉPOND (avant : affiché mais sourd, le joueur restait bloqué devant)
      const { live, shown: staged, chosen: focused } = STAGE
      r.expect(await hub.eval(live), 'Hub rouvert pendant la partie : l’avant-lancement n’est pas là, ou il ne répond pas (is-launching)')
      const playLabel = await hub.eval(STAGE.play)
      r.expect(/Reprendre le jeu/.test(playLabel), `Le bouton de l’avant-lancement dit « ${playLabel} » au lieu de « Reprendre le jeu »`)
      r.expect(/Reprendre le jeu/.test(await hub.eval(focused)), 'À l’arrivée, le bouton choisi n’est pas « Reprendre le jeu »')
      await hub.key('ArrowRight')
      await r.sleep(350)
      r.expect((await hub.eval(focused)) === 'Infos', 'Flèche droite ne choisit pas « Infos » : l’avant-lancement ne répond pas')
      await hub.key('ArrowLeft')
      await r.sleep(350)
      r.expect(/Reprendre le jeu/.test(await hub.eval(focused)), 'Flèche gauche ne revient pas sur « Reprendre le jeu »')
      r.step('« Reprendre le jeu » (Entrée sur l’avant-lancement)')
      await hub.key('Enter')
      const resume = async (label) => {
        if (await r.until(label, (s) => s.enJeu && !s.hub?.visible && !s.rideau.couvre, 12_000)) return
        // (bloqué : on reprend par la commande directe, pour pouvoir quitter le jeu proprement)
        await r.resume()
        await r.until('Jeu repris', (s) => s.enJeu && !s.hub?.visible && !s.rideau.couvre, 15_000)
      }
      await resume('Jeu repris avec Entrée')
      r.step('Jeu repris')
      await r.sleep(2_500)

      // 2e fois : « Retour » (Échap) ramène au carrousel ; Entrée sur le jeu en cours y rouvre l'avant-lancement
      await r.shortPress()
      await r.until('Hub ouvert une 2e fois', (s) => s.hub?.visible && s.hub.aLaMain && !s.rideau.couvre, 15_000)
      await r.sleep(2_500)
      r.photo('hub-pendant-la-partie-2')
      r.expect(await hub.eval(live), '2e appui court : l’avant-lancement n’est pas revenu (ou ne répond pas)')
      await hub.key('Escape')
      await r.sleep(1_500)
      r.expect(!(await hub.eval(staged)), '« Retour » (Échap) n’a pas refermé l’avant-lancement')
      r.photo('carrousel-pendant-la-partie')
      r.step('Entrée sur le jeu en cours, dans le carrousel')
      await hub.key('Enter')
      await r.sleep(1_500)
      r.expect(await hub.eval(live), 'Entrée sur le jeu en cours, dans le carrousel, n’a pas rouvert l’avant-lancement')
      r.expect(/Reprendre le jeu/.test(await hub.eval(focused)), 'Avant-lancement rouvert depuis le carrousel : le bouton choisi n’est pas « Reprendre le jeu »')
      r.photo('avant-lancement-rouvert')

      // 3e fois, comme Isaac le 20/12 : il referme l'avant-lancement, se promène, reprend le jeu depuis le carrousel
      // (« Retour au jeu »), puis rappuie sur le bouton : l'avant-lancement doit revenir (il ne revenait qu'une fois),
      // avec la boîte du jeu à la même place que la 1re fois (photo).
      await hub.key('Escape')
      await r.sleep(1_500)
      r.expect(!(await hub.eval(staged)), '« Retour » (Échap) n’a pas refermé l’avant-lancement rouvert')
      r.step('« Retour au jeu » (Échap sur le carrousel)')
      await hub.key('Escape')
      await resume('Jeu repris depuis le carrousel')
      await r.sleep(2_500)
      await r.shortPress()
      await r.until('Hub ouvert une 3e fois', (s) => s.hub?.visible && s.hub.aLaMain && !s.rideau.couvre, 15_000)
      await r.sleep(2_500)
      r.photo('hub-pendant-la-partie-3')
      r.expect(await hub.eval(live), '3e appui court (avant-lancement refermé avant de reprendre) : il n’est pas revenu')
      r.expect(/Reprendre le jeu/.test(await hub.eval(focused)), '3e appui court : le bouton choisi n’est pas « Reprendre le jeu »')
      r.step('« Reprendre le jeu » (Entrée sur l’avant-lancement revenu)')
      await hub.key('Enter')
      await resume('Jeu repris une dernière fois')
      await r.sleep(2_000)
      await quitFromMenu(r)
      await r.untilHubBack()
      await r.sleep(1_500)
      r.expect(!(await hub.eval(staged)), 'Après la partie, l’avant-lancement est resté affiché sur le hub')
    }
  },
  // Jeu en plein écran EXCLUSIF (fenêtre « toujours au-dessus », comme Divinity: Original Sin 2) : figé trop tôt par
  // Gamer Room, il restait PAR-DESSUS le hub (image figée sur tout l'écran, plus rien d'accessible, PC à redémarrer).
  // Le « têtu » ne range jamais sa fenêtre : c'est le hub qui doit passer au-dessus.
  // Ceux qui se RÉDUISENT en perdant la main (Baldur's Gate 3) : au retour, le jeu se réduisait encore, et il ne restait que du noir.
  ...Object.entries(EXCLUSIVE_GAMES).map(([id, kind]) => ({
    name: `bouton-court-jeu-${id}`,
    title: `En jeu (${kind}) : appui court, le hub doit être DEVANT le jeu, puis reprise`,
    async run(r) {
      await r.launch(id)
      if (!(await inGame(r))) return
      await r.sleep(2_500)
      await r.shortPress()
      await r.until('Hub ouvert pendant la partie', (s) => s.hub?.visible && s.hub.aLaMain && !s.rideau.couvre, 15_000)
      r.step('Hub à l’écran')
      await r.sleep(4_000)
      await r.resume()
      await r.until('Jeu repris', (s) => s.enJeu && !s.hub?.visible && !s.rideau.couvre, 15_000)
      r.step('Jeu repris')
      await r.sleep(2_000)
      await quitFromMenu(r)
      r.afterwards((seen) => {
        // (1,2 s de marge : le temps laissé au jeu têtu avant que le hub passe au-dessus de lui)
        const onHub = seen({ from: 'Hub à l’écran', to: '« Reprendre', after: 1_200 })
        for (const e of onHub.jeu) r.fail(`Le jeu est resté PAR-DESSUS le hub ouvert pendant ${(e.duration / 1000).toFixed(1)} s (image figée, hub inaccessible)`)
        const resumed = seen({ from: 'Jeu repris', to: 'appui long', after: 500 })
        r.expect(resumed.jeu.some((e) => e.max >= 0.9), 'Après « Reprendre », le jeu n’est pas revenu en plein écran')
      })
    }
  })),
  // Un VRAI plein écran exclusif (Direct3D 11) : ce que les faux jeux d'avant imitent, fait ici par Windows lui-même. L'espion ne
  // sait pas toujours photographier un tel jeu (Windows ne le montre qu'à l'écran) : on se fie donc à ce que le jeu note.
  ...['direct3d', 'direct3d-seul'].map((id) => ({
    name: `plein-ecran-${id}`,
    title: `Vrai plein écran exclusif${id === 'direct3d' ? '' : ' (sans les optimisations de Windows)'} : menu de l’appui long, puis hub, et retour au jeu à chaque fois`,
    desktopAllowed: true, // (devant un tel jeu, l'espion croit voir ce qu'il y avait avant lui)
    async run(r) {
      const last = (pattern) => r.journal().filter((e) => pattern.test(e.what)).at(-1)?.what
      const backOnScreen = async (when) => {
        await r.sleep(3_000)
        r.expect(last(/^exclusif-(pris|rendu)/) === 'exclusif-pris', `${when} : le jeu n’a pas repris l’écran`)
        r.expect(last(/^(reduit|rouvert)$/) !== 'reduit', `${when} : la fenêtre du jeu est réduite, il ne reste que du noir`)
        r.expect(last(/^(a|perd)-la-main$/) === 'a-la-main', `${when} : le jeu n’a pas la main`)
      }
      await r.launch(id)
      if (!(await inGame(r))) return
      await r.sleep(2_500)
      r.expect(last(/^exclusif-/) === 'exclusif-pris', `Windows n’a pas donné l’écran à ce faux jeu (${last(/^exclusif-/) ?? 'rien de noté'}) : cet essai ne prouve rien`)
      await r.longPress()
      await r.until('Menu en jeu prêt', (s) => s.menuPret, 8_000)
      await r.sleep(800)
      r.photo('menu-en-jeu')
      await r.overlayChoice('resume')
      await r.until('Menu en jeu fermé', (s) => !s.menuEnJeu, 8_000)
      await backOnScreen('Menu refermé')

      await r.shortPress()
      await r.until('Hub ouvert pendant la partie', (s) => s.hub?.visible && s.hub.aLaMain && !s.rideau.couvre, 15_000)
      r.step('Hub à l’écran')
      await r.sleep(1_500)
      r.photo('hub-pendant-la-partie')
      await r.resume()
      await r.until('Jeu repris', (s) => s.enJeu && !s.hub?.visible && !s.rideau.couvre, 15_000)
      r.step('Jeu repris')
      await backOnScreen('Jeu repris')
      await quitFromMenu(r)
    }
  })),
  // (Pas le « têtu » : il reste devant tout, même devant le menu)
  ...['exclusif', 'dessus-reduit', 'exclusif-reduit', 'exclusif-lent'].map((id) => ({
    name: `menu-en-jeu-jeu-${id}`,
    title: `En jeu (${EXCLUSIVE_GAMES[id]}) : ouvrir le menu (appui long), le refermer, le jeu reprend la main`,
    async run(r) {
      await r.launch(id)
      if (!(await inGame(r))) return
      await r.sleep(2_500)
      await r.longPress()
      await r.until('Menu en jeu ouvert', (s) => s.menuEnJeu, 8_000)
      await r.sleep(2_500)
      await r.overlayChoice('resume')
      await r.until('Menu en jeu fermé', (s) => !s.menuEnJeu, 8_000)
      await r.sleep(1_500)
      // (il a dû rendre l'écran, sinon le menu ne se verrait pas ; refermé, le jeu l'a repris, et il a la main)
      const last = (words) => r.journal().filter((e) => e.t > r.timeOf('appui long') && words.test(e.what)).at(-1)?.what
      r.expect(last(/^(a|perd)-la-main$/) !== 'perd-la-main', 'Menu refermé : le jeu n’a pas la main')
      r.expect(!/reduit$/.test(last(/^(se-reduit|reduit|rouvert|a-la-main)$/) ?? ''), 'Menu refermé : la fenêtre du jeu est réduite')
      r.afterwards(gameFocusedAfterResume)
      // (le menu refermé, le jeu est vraiment revenu à l'écran : pas réduit derrière du noir)
      r.afterwards((seen) => {
        const back = seen({ from: 'Menu en jeu : resume', to: 'Bouton Xbox / PS : appui long', after: 700 })
        r.expect(back.jeu.some((e) => e.max >= 0.9), 'Menu refermé : le jeu n’est pas revenu en plein écran')
      })
      await quitFromMenu(r)
    }
  })),
  // Un jeu qui s'en va dès qu'il APPREND qu'il n'a plus la main (Baldur's Gate 3, 25/12/2026). Le hub prenait la main avant que le jeu
  // soit figé : il se réduisait, revenait, puis prenait l'écran pour lui seul et repartait à la moindre fenêtre qui bougeait (au retour :
  // le nom du jeu, du noir, le jeu, du noir… ; et le menu s'ouvrait derrière lui). Figé dès l'appui, il ne remarque plus rien.
  {
    name: 'jeu-susceptible-hub-et-menu',
    title: 'Un jeu qui s’en va dès qu’il perd la main (comme Baldur’s Gate 3) : hub et retour deux fois, puis le menu ; il ne remarque rien',
    async run(r) {
      const calm = []
      /** Depuis `since`, le jeu ne s'est ni réduit ni emparé de l'écran. `from` : l'étape où il doit être bien à l'écran (vérifié à l'image). */
      const undisturbed = async (when, since, from, after = 300) => {
        await r.sleep(2_500)
        const start = r.timeOf(since)
        const noticed = r.journal().filter((e) => e.t > start && /^(se-reduit|prend-l-ecran|derange|ecran-refuse)/.test(e.what))
        r.expect(noticed.length === 0, `${when} : le jeu a remarqué qu’on passait devant lui (${noticed.map((e) => e.what.split(' ')[0]).join(', ')})`)
        r.step(`${when} : vérifié`)
        calm.push({ when, from, to: `${when} : vérifié`, after })
      }
      await r.launch('susceptible')
      if (!(await inGame(r))) return
      await undisturbed('Lancement', 'Jeu à l’écran', 'Jeu à l’écran')
      // (la 2e fois, on repart dès que le hub arrive)
      for (const [turn, stay] of [['1er', 2_000], ['2e', 200]]) {
        await r.shortPress()
        await r.until(`Hub ouvert (${turn} appui)`, (s) => s.hub?.visible && s.hub.aLaMain && !s.rideau.couvre, 15_000)
        await r.sleep(stay)
        await r.resume()
        await r.until(`Jeu repris (${turn} retour)`, (s) => s.enJeu && !s.hub?.visible && !s.rideau.couvre, 15_000)
        r.step(`Jeu repris (${turn} retour)`)
        await undisturbed(`${turn} retour`, 'appui court', `Jeu repris (${turn} retour)`)
      }
      await r.longPress()
      await r.until('Menu en jeu prêt', (s) => s.menuPret, 8_000)
      await r.sleep(800)
      r.photo('menu-en-jeu')
      await r.overlayChoice('resume')
      await r.until('Menu en jeu fermé', (s) => !s.menuEnJeu, 8_000)
      r.step('Menu refermé')
      await undisturbed('Menu', 'appui long', 'Menu refermé', 700)
      await quitFromMenu(r)
      r.afterwards((seen) => {
        for (const { when, from, to, after } of calm) {
          const { jeu, noir } = seen({ from, to, after })
          r.expect(jeu.length === 1 && jeu[0].max >= 0.9, `${when} : le jeu ${jeu.length > 1 ? 'a disparu puis est revenu' : 'n’est pas en plein écran'}`)
          for (const e of noir) r.fail(`${when} : écran noir pendant ${(e.duration / 1000).toFixed(2)} s`)
        }
      })
    }
  },
  // Le même quand son launcher l'a démarré (27/12/2026) : il prend l'écran pour lui pendant qu'il charge, et le reprend à chaque retour. Rien
  // ne se voit par-dessus : il doit d'abord rendre l'écran. Au retour, il rouvre une fenêtre à bordures : elle reste cachée sous notre image.
  {
    name: 'jeu-qui-tient-l-ecran',
    title: 'Un jeu qui prend l’écran pour lui en chargeant (comme Baldur’s Gate 3) : hub et menu, deux fois chacun ; il le reprend toujours',
    async run(r) {
      const calm = []
      /** Le jeu a repris l'écran et le garde. `from` : l'étape où il doit être bien à l'écran (vérifié à l'image). */
      const holds = async (when, from) => {
        await r.sleep(2_500)
        const last = r.journal().filter((e) => /^(se-reduit|rend-l-ecran|prend-l-ecran)/.test(e.what)).at(-1)?.what ?? 'rien'
        r.expect(last.startsWith('prend-l-ecran'), `${when} : le jeu n’a pas repris l’écran (${last})`)
        r.step(`${when} : vérifié`)
        calm.push({ when, from, to: `${when} : vérifié` })
      }
      await r.launch('susceptible-charge')
      if (!(await inGame(r))) return
      await r.sleep(6_000) // (il charge encore : il ne répond pas, puis il prend l'écran)
      await holds('Lancement', 'Jeu à l’écran')
      for (const turn of ['1er', '2e']) {
        await r.shortPress()
        await r.until(`Hub ouvert (${turn} appui)`, (s) => s.hub?.visible && s.hub.aLaMain && !s.rideau.couvre, 15_000)
        await r.sleep(1_500)
        await r.resume()
        await r.until(`Jeu repris (${turn} retour)`, (s) => s.enJeu && !s.hub?.visible && !s.rideau.couvre, 15_000)
        r.step(`Jeu repris (${turn} retour)`)
        await holds(`${turn} retour du hub`, `Jeu repris (${turn} retour)`)
      }
      for (const turn of ['1er', '2e']) {
        await r.longPress()
        await r.until(`Menu en jeu prêt (${turn})`, (s) => s.menuPret, 8_000)
        await r.sleep(800)
        r.photo(`menu-en-jeu-${turn}`)
        await r.overlayChoice('resume')
        await r.until(`Menu en jeu fermé (${turn})`, (s) => !s.menuEnJeu, 8_000)
        r.step(`Menu refermé (${turn})`)
        await holds(`${turn} menu`, `Menu refermé (${turn})`)
      }
      await quitFromMenu(r)
      r.afterwards((seen) => {
        for (const { when, from, to } of calm.slice(1)) {
          const { jeu, noir } = seen({ from, to, after: 700 })
          r.expect(jeu.length === 1 && jeu[0].max >= 0.9, `${when} : le jeu ${jeu.length > 1 ? 'a disparu puis est revenu' : 'n’est pas en plein écran'}`)
          for (const e of noir) r.fail(`${when} : écran noir pendant ${(e.duration / 1000).toFixed(2)} s`)
        }
      })
    }
  },
  {
    name: 'menu-en-jeu-ouvrir-fermer',
    title: 'En jeu : ouvrir le menu (appui long), le refermer, le jeu reprend la main',
    async run(r) {
      await r.launch('normal')
      if (!(await inGame(r))) return
      await r.sleep(2_500)
      await r.longPress()
      await r.until('Menu en jeu ouvert', (s) => s.menuEnJeu, 8_000)
      await r.sleep(1_500)
      await r.overlayChoice('resume')
      await r.until('Menu en jeu fermé', (s) => !s.menuEnJeu, 8_000)
      await r.sleep(1_500)
      r.afterwards(gameFocusedAfterResume)
      await quitFromMenu(r)
    }
  },
  {
    name: 'fermeture-forcee-en-jeu',
    title: 'En jeu : fermeture forcée (Ctrl+Alt+F4)',
    async run(r) {
      await r.launch('normal')
      if (!(await inGame(r))) return
      await r.sleep(2_500)
      await r.kill()
    }
  },
  {
    name: 'launcher-automatique',
    title: 'Jeu avec launcher qui démarre le jeu tout seul : le launcher ne doit jamais se voir',
    async run(r) {
      await r.launch('launcher')
      if (!(await inGame(r, 40_000))) return
      await r.sleep(2_500)
      await quitFromMenu(r)
      r.afterwards((seen) => {
        for (const e of seen().launcher) r.fail(`Le launcher s'est vu à l'écran pendant ${(e.duration / 1000).toFixed(2)} s`)
      })
      r.afterwards(gameSeenFullscreen)
    }
  },
  {
    name: 'launcher-qui-attend',
    title: 'Launcher qui attend un clic sur « Jouer » : montré dans le panneau, puis lancement annulé',
    async run(r) {
      await r.launch('launcher-attend')
      const shown = await r.until('Launcher montré dans le panneau', (s) => s.panneau.rideau, 20_000)
      if (!shown) return
      r.step('Panneau ouvert')
      await r.sleep(2_500)
      const curtain = await r.page('curtain')
      await curtain.key('Escape')
      r.step('Échap : fermer le panneau')
      await r.until('Panneau fermé', (s) => !s.panneau.rideau, 8_000)
      await r.sleep(1_500)
      await r.cancel()
      r.afterwards((seen) => {
        const inPanel = seen({ from: 'Panneau ouvert', to: 'Échap' })
        r.expect(inPanel.launcher.length > 0, 'Le launcher n’était pas visible dans le panneau')
      })
    }
  },
  {
    name: 'question-avant-le-jeu',
    title: 'Le jeu pose une question avant de démarrer (boîte de dialogue) : elle doit passer devant',
    async run(r) {
      await r.launch('question')
      await r.untilJournal(/^question-affichee/)
      await r.sleep(3_500)
      r.step('Question attendue devant')
      r.pressEnterOnForeground()
      const answered = await r.untilJournal(/^question-repondue/, 5_000)
      if (!answered) return
      if (!(await inGame(r))) return
      await r.sleep(2_000)
      await quitFromMenu(r)
    }
  },
  // Comme la démo d'Attack on Titan 2 (Isaac, 25/12) : un petit programme demande la langue et la résolution avant de démarrer le
  // jeu. Gamer Room prenait sa liste déroulante, à peine ouverte, pour un écran d'accueil et la rangeait derrière ; et Échap (rond)
  // ne faisait rien. Le joueur ne pouvait qu'accepter des réglages qu'il ne voulait pas.
  {
    name: 'reglages-avant-le-jeu',
    title: 'Le jeu demande ses réglages avant de démarrer : ses listes restent ouvertes, et le choix est gardé',
    async run(r) {
      if (!(await settingsShown(r))) return
      const place = settingsPlace(r, 101)
      if (!place) return r.fail('La fenêtre de réglages n’a pas dit où est sa liste')
      r.clickScreen(...pointIn(place, 0.94))
      if (!(await r.untilJournal(/^liste-ouverte 101/, 4_000))) return
      await r.sleep(1_800)
      r.photo('liste-ouverte')
      const notes = () => r.journal().map((e) => e.what)
      r.expect(!notes().some((what) => /^liste-fermee/.test(what)), 'La liste s’est refermée toute seule')
      const seen = notes().filter((what) => /^liste-(devant|sous)/.test(what)).at(-1)
      r.expect(seen === 'liste-devant', `La liste ouverte est cachée (${seen ?? 'rien de noté'})`)
      // La 3e ligne : la liste dépasse souvent de la fenêtre, par-dessus Gamer Room
      const list = notes().filter((what) => /^liste-place/.test(what)).at(-1)?.slice('liste-place '.length)
      if (list) r.clickScreen(...pointIn(list, 0.3, 2.5 / 5))
      await r.sleep(600)
      r.expect(notes().includes('liste-fermee 101 2'), 'Un clic sur la 3e ligne ne l’a pas choisie')

      // L'autre liste : Échap la referme, ELLE seule
      r.clickScreen(...pointIn(settingsPlace(r, 102), 0.94))
      if (!(await r.untilJournal(/^liste-ouverte 102/, 4_000))) return
      await r.sleep(700)
      r.escape('Échap : refermer la liste')
      await r.sleep(1_200)
      r.expect(notes().some((what) => /^liste-fermee 102/.test(what)), 'Échap n’a pas refermé la liste')
      const still = (await r.state()).panneau
      r.expect(still.rideau && still.montree, 'Échap a fermé toute la fenêtre au lieu de la liste')

      r.step('« OK »')
      r.clickScreen(...pointIn(settingsPlace(r, 1)))
      const done = await r.untilJournal(/^reglages-valides/, 4_000)
      if (!done) return
      r.expect(done.what === 'reglages-valides 2 0 0', `Les choix du joueur n’ont pas été gardés (${done.what})`)
      if (!(await inGame(r))) return
      await r.sleep(2_000)
      await quitFromMenu(r)
      r.afterwards(gameSeenFullscreen)
    }
  },
  {
    name: 'reglages-puis-renoncer',
    title: 'Le jeu demande ses réglages : Échap (rond) renonce, le hub revient et le jeu ne démarre pas',
    async run(r) {
      if (!(await settingsShown(r))) return
      r.escape('Échap : renoncer au jeu')
      await r.untilHubBack(8_000)
      await r.sleep(5_000)
      windowNeverOpened(r)
      r.expect(!r.journal().some((e) => /^reglages-valides/.test(e.what)), 'Les réglages ont été validés à la place du joueur')
      r.afterwards(neverGameAfter('Échap : renoncer'))
    }
  },
  {
    name: 'ecran-d-accueil',
    title: 'Jeu avec écran d’accueil « toujours au-dessus » : il ne doit jamais se voir devant l’écran de chargement',
    async run(r) {
      await r.launch('accueil')
      if (!(await inGame(r))) return
      await r.sleep(2_000)
      await quitFromMenu(r)
      r.afterwards((seen) => {
        // Gamer Room ne peut que RÉAGIR à l'ouverture de cette fenêtre (Windows le prévient, voir splashGuard.ts) : une
        // ou deux images peuvent passer (vu : 0,04 s, une fois sur cinq). Au-delà, c'est un défaut.
        for (const e of seen().accueil) {
          const text = `L'écran d'accueil du jeu s'est vu pendant ${(e.duration / 1000).toFixed(2)} s`
          if (e.duration > 100) r.fail(text)
          else r.warn(`${text} (le temps que Gamer Room réagisse)`)
        }
      })
    }
  },
  {
    name: 'jeu-qui-se-redimensionne',
    title: 'Le jeu reprend sa bordure et sa taille juste après le démarrage',
    async run(r) {
      await r.launch('redimensionne')
      if (!(await inGame(r))) return
      await r.sleep(7_000)
      r.step('Fin de l’observation')
      await quitFromMenu(r)
      r.afterwards((seen) => {
        const end = seen({ from: 'Jeu à l’écran', to: 'Fin de l’observation', after: 5_500 })
        r.expect(end.jeu.some((e) => e.max >= 0.9), 'Le jeu n’a pas été remis en plein écran après s’être redimensionné')
      })
    }
  },
  {
    name: 'jeu-qui-charge-longtemps',
    title: 'Le jeu ne répond pas à Windows pendant 4 s après avoir ouvert sa fenêtre',
    async run(r) {
      await r.launch('fige')
      if (!(await inGame(r))) return
      await r.sleep(3_000)
      await quitFromMenu(r)
      r.afterwards(gameSeenFullscreen)
    }
  },
  {
    name: 'quitter-avec-confirmation',
    title: '« Quitter le jeu » : le jeu demande « Voulez-vous vraiment quitter ? »',
    async run(r) {
      await r.launch('confirme')
      if (!(await inGame(r))) return
      await r.sleep(2_000)
      await quitFromMenu(r)
      await r.untilJournal(/^demande-confirmation/, 10_000)
      // Gamer Room attend 6 s, puis remet le jeu (et sa question) devant
      await r.until('Jeu remis devant avec sa question', (s) => s.enJeu && !s.rideau.couvre, 15_000)
      await r.sleep(1_500)
      r.pressEnterOnForeground() // « Oui »
      await r.untilJournal(/^fenetre-fermee/, 8_000)
    }
  },
  {
    name: 'quitter-jeu-tetu',
    title: '« Quitter le jeu » ignoré par le jeu : la 2e demande le ferme de force',
    async run(r) {
      await r.launch('tetu')
      if (!(await inGame(r))) return
      await r.sleep(2_000)
      await quitFromMenu(r)
      await r.sleep(2_000)
      await r.until('Jeu remis devant (il a ignoré la demande)', (s) => s.enJeu && !s.rideau.couvre, 15_000)
      await r.sleep(1_500)
      await quitFromMenu(r)
    }
  },
  {
    name: 'magasin-en-erreur',
    title: 'Le magasin affiche un message d’erreur et ne démarre pas le jeu : « Afficher le launcher » montre le MESSAGE',
    mayRemain: /Magasin/,
    async run(r) {
      await r.launch('magasin-erreur')
      await r.until('Écran de chargement', (s) => s.rideau.couvre && !s.hub?.visible)
      for (const n of [1, 2]) {
        await r.sleep(n === 1 ? 8_000 : 2_000)
        const curtain = await r.page('curtain')
        const clicked = await curtain.click(`[...document.querySelectorAll('button')].find((b) => b.textContent.includes('Afficher le launcher'))`)
        if (!clicked) return r.fail('Pas de bouton « Afficher le launcher » sur l’écran de chargement')
        r.step(`Afficher le launcher n°${n}`)
        const s = await r.until(`Fenêtre montrée dans le panneau (n°${n})`, (s) => s.panneau.rideau && s.panneau.montree, 20_000)
        if (!s) break
        // La boîte de message (celle qui explique le blocage), pas la grande fenêtre du magasin, et à chaque fois
        r.expect(/^Erreur/.test(s.panneau.fenetre ?? ''), `n°${n} : le panneau montre « ${s.panneau.fenetre} » au lieu du message d'erreur du magasin`)
        await r.sleep(2_000)
        await curtain.key('Escape')
        await r.until(`Panneau fermé (n°${n})`, (s) => !s.panneau.rideau, 10_000)
      }
      await r.sleep(1_000)
      await r.cancel()
      await r.untilHubBack()
    }
  },
  {
    name: 'jeu-fenetre-blanche',
    title: 'La fenêtre du jeu reste toute blanche 3,5 s (pas encore dessinée) : on ne doit jamais voir ce blanc',
    async run(r) {
      await r.launch('blanc')
      if (!(await inGame(r))) return
      await r.sleep(3_000)
      await quitFromMenu(r)
      r.afterwards(gameSeenFullscreen)
      r.afterwards((seen) => {
        for (const e of seen().blanc.filter((e) => e.duration > 100)) {
          r.fail(`Écran tout blanc pendant ${(e.duration / 1000).toFixed(2)} s (la fenêtre du jeu, pas encore dessinée, a été montrée)`)
        }
      })
    }
  },
  {
    name: 'quitter-jeu-lent-a-se-fermer',
    title: '« Quitter le jeu » : la fenêtre reste figée 12 s avant de se fermer (ce n’est pas une question)',
    async run(r) {
      await r.launch('ferme-lentement')
      if (!(await inGame(r))) return
      await r.sleep(2_000)
      await quitFromMenu(r)
      await r.untilJournal(/^fermeture-figee-finie/, 20_000)
      // Pendant toute l'attente : l'écran « Retour à Gamer Room… », jamais le jeu remis devant ni un écran noir
      // (1,5 s après « Quitter » : à l'instant du choix, le jeu est encore sous le menu, le temps du fondu)
      r.afterwards((seen) => {
        for (const e of seen({ from: 'Menu en jeu : quit', after: 1_500 }).jeu) {
          r.fail(`Le jeu est revenu à l'écran pendant ${(e.duration / 1000).toFixed(1)} s alors qu'il était en train de se fermer`)
        }
        for (const e of seen({ from: 'Menu en jeu : quit', after: 1_500 }).noir.filter((e) => e.duration > 300)) {
          r.fail(`Écran noir pendant ${(e.duration / 1000).toFixed(2)} s pendant que le jeu se fermait (Gamer Room l'a cru bloqué par une question)`)
        }
      })
    }
  },
  {
    name: 'jeu-qui-traine',
    title: '« Quitter le jeu » : la fenêtre se ferme mais le programme traîne 5 s',
    async run(r) {
      await r.launch('traine')
      if (!(await inGame(r))) return
      await r.sleep(2_000)
      await quitFromMenu(r)
    }
  },
  {
    // Zelda (19/12/2026) : après « Quitter le jeu », « Retour à Gamer Room… » restait affiché sans fin alors que la
    // fenêtre du jeu était fermée : un programme compté comme « le jeu » tournait encore. Gamer Room ne l'attend
    // plus que quelques secondes (LEFTOVER_WAIT_AFTER_QUIT, gameLauncher.ts), et ne le ferme pas.
    name: 'quitter-programme-qui-reste',
    title: '« Quitter le jeu » : la fenêtre se ferme, le programme reste ouvert 40 s sans rien montrer, le hub revient vite',
    mayRemain: /RobotReste/,
    async run(r) {
      await r.launch('reste')
      if (!(await inGame(r))) return
      await r.sleep(2_000)
      await quitFromMenu(r)
      await r.untilJournal(/^fenetre-fermee/, 10_000)
      r.step('Fenêtre du jeu fermée')
      const back = await r.untilHubBack(20_000)
      const waited = Date.now() - r.timeOf('Fenêtre du jeu fermée')
      r.expect(!back || waited < 12_000, `Le hub a mis ${(waited / 1000).toFixed(0)} s à revenir alors que la fenêtre du jeu était fermée (« Retour à Gamer Room… » figé)`)
    }
  },
  {
    // (le même, quand le jeu ferme sa fenêtre tout seul : l'attente est plus longue, mais elle a une fin)
    name: 'programme-qui-reste-jeu-ferme-seul',
    title: 'Le joueur quitte par le menu du jeu : la fenêtre se ferme, le programme reste ouvert 40 s, le hub revient',
    mayRemain: /RobotReste/,
    async run(r) {
      await r.launch('reste-seul')
      if (!(await inGame(r))) return
      await r.untilJournal(/^fenetre-fermee/, 25_000)
      r.step('Fenêtre du jeu fermée')
      const back = await r.untilHubBack(30_000)
      const waited = Date.now() - r.timeOf('Fenêtre du jeu fermée')
      r.expect(!back || waited < 21_000, `Le hub a mis ${(waited / 1000).toFixed(0)} s à revenir alors que la fenêtre du jeu était fermée`)
    }
  },
  {
    name: 'magasin',
    title: 'Jeu de magasin : le magasin démarre le jeu 4 s plus tard, et reste ouvert après',
    mayRemain: /Magasin/,
    async run(r) {
      await r.launch('magasin')
      if (!(await inGame(r, 40_000))) return
      await r.sleep(2_500)
      await quitFromMenu(r)
      r.afterwards(gameSeenFullscreen)
    }
  },
  {
    name: 'jeu-en-fenetre',
    title: 'Jeu sans plein écran forcé (option décochée)',
    desktopAllowed: true, // (le jeu ne couvre pas l'écran : le rideau se lève, on voit ce qu'il y a derrière)
    async run(r) {
      await r.launch('fenetre')
      if (!(await inGame(r))) return
      await r.sleep(2_500)
      await quitFromMenu(r)
    }
  },
  // --- Un launcher qui APPELLE la fenêtre d'un autre programme, ou qui redémarre (voir summonedWindows.ts) ---
  {
    name: 'launcher-ouvre-une-page',
    title: 'Le launcher montré dans le panneau ouvre la fenêtre d’un autre programme : empruntée, puis rendue',
    mayRemain: /RobotPage/,
    async run(r) {
      await r.launch('launcher-appelle')
      if (!(await r.until('Launcher montré dans le panneau', (s) => s.panneau.rideau && s.panneau.montree, 20_000))) return
      r.step('Launcher dans le panneau')
      if (!(await r.untilJournal(/^page-visible/, 15_000))) return
      if (!(await r.until('Page empruntée et montrée', (s) => s.panneau.rideau && s.panneau.appelee && s.panneau.montree, 10_000))) return
      r.step('Page dans le panneau')
      await r.sleep(2_000)
      r.photo('page-dans-le-panneau')
      const curtain = await r.page('curtain')
      await curtain.key('Escape')
      r.step('Échap : revenir au launcher')
      const back = await r.until('Retour au launcher', (s) => s.panneau.rideau && !s.panneau.appelee && s.panneau.montree && /Launcher/.test(s.panneau.fenetre ?? ''), 8_000)
      if (back) r.expect(/Launcher/.test(back.panneau.fenetre ?? ''), `Après Échap, le panneau montre « ${back.panneau.fenetre} » au lieu du launcher`)
      await r.sleep(1_500)
      pageGivenBack(r)
      await r.cancel()
      r.afterwards(pageSeenBetween('Page dans le panneau', 'Échap : revenir'))
    }
  },
  {
    name: 'magasin-ouvre-une-page',
    title: 'Pendant le chargement, le magasin ouvre la fenêtre d’un autre programme : montrée, pas cachée derrière',
    mayRemain: /Magasin|RobotPage/,
    async run(r) {
      await r.launch('magasin-appelle')
      await r.until('Écran de chargement', (s) => s.rideau.couvre && !s.hub?.visible)
      if (!(await r.untilJournal(/^page-visible/, 15_000))) return
      if (!(await r.until('Page montrée sur l’écran de chargement', (s) => s.panneau.rideau && s.panneau.appelee && s.panneau.montree, 10_000))) return
      r.step('Page dans le panneau')
      await r.sleep(2_000)
      r.photo('page-sur-le-chargement')
      const curtain = await r.page('curtain')
      await curtain.key('Escape')
      r.step('Échap : revenir au chargement')
      await r.until('Panneau fermé', (s) => !s.panneau.rideau, 8_000)
      await r.sleep(4_000)
      // (La même page ne doit pas être reprise toute seule : le joueur vient d'en revenir)
      r.expect(!(await r.state()).panneau.rideau, 'Le panneau s’est rouvert tout seul sur la page que le joueur venait de quitter')
      pageGivenBack(r)
      await r.cancel()
      await r.untilHubBack()
      r.afterwards(pageSeenBetween('Page dans le panneau', 'Échap : revenir'))
    }
  },
  {
    // ⚠️ Ouvre un onglet (https://example.com) dans le VRAI navigateur du joueur et le laisse ouvert. Joué seulement
    // s'il est demandé. Le cas d'Isaac : un jeu Epic ouvre « autoriser l'accès à ton compte » dans un navigateur
    // déjà ouvert, qui ne prend pas la main et ne clignote pas : la page restait derrière l'écran de chargement.
    name: 'magasin-ouvre-navigateur-reel',
    title: 'Pendant le chargement, une page s’ouvre dans le VRAI navigateur déjà ouvert : montrée sur l’écran de chargement',
    onlyWhenAsked: true,
    mayRemain: /Magasin/,
    async run(r) {
      await r.launch('magasin-navigateur')
      await r.until('Écran de chargement', (s) => s.rideau.couvre && !s.hub?.visible)
      if (!(await r.until('Navigateur montré sur l’écran de chargement', (s) => s.panneau.rideau && s.panneau.appelee && s.panneau.montree, 25_000))) return
      r.step('Navigateur dans le panneau')
      await r.sleep(3_000)
      r.photo('navigateur-sur-le-chargement')
      r.expect((await r.state()).panneau.appelee, 'Le navigateur a quitté le panneau tout seul')
      const curtain = await r.page('curtain')
      await curtain.key('Escape')
      r.step('Échap : revenir au chargement')
      await r.until('Panneau fermé', (s) => !s.panneau.rideau, 8_000)
      await r.sleep(5_000)
      r.expect(!(await r.state()).panneau.rideau, 'Le panneau s’est rouvert tout seul sur la page que le joueur venait de quitter')
      await r.cancel()
      await r.untilHubBack()
    }
  },
  {
    name: 'launcher-redemarre',
    title: 'Le launcher montré dans le panneau se ferme et redémarre (mise à jour) : le panneau attend sa nouvelle fenêtre',
    async run(r) {
      await r.launch('launcher-redemarre')
      if (!(await r.until('Launcher montré dans le panneau', (s) => s.panneau.rideau && s.panneau.montree, 20_000))) return
      r.step('Launcher dans le panneau')
      if (!(await r.untilJournal(/^redemarre/, 15_000))) return
      r.step('Le launcher redémarre')
      await r.until('Panneau en attente du launcher', (s) => s.panneau.rideau && s.panneau.redemarre, 10_000)
      // Jusqu'à la nouvelle fenêtre, le panneau ne doit jamais se fermer
      const start = Date.now()
      let again = null
      while (Date.now() - start < 20_000 && !again) {
        const s = await r.state()
        if (!s.panneau.rideau) return r.fail(`Le panneau s’est fermé ${((Date.now() - start) / 1000).toFixed(1)} s après le redémarrage, sans attendre la nouvelle fenêtre`)
        if (s.panneau.montree && !s.panneau.redemarre && Date.now() - start > 3_000) again = s
        await r.sleep(150)
      }
      r.expect(!!again, 'La nouvelle fenêtre du launcher n’a jamais été montrée dans le panneau')
      r.step('Nouvelle fenêtre du launcher')
      await r.sleep(1_500)
      await r.cancel()
      r.afterwards((seen) => {
        r.expect(seen({ from: 'Nouvelle fenêtre du launcher' }).launcher.length > 0, 'Le launcher redémarré n’était pas visible dans le panneau')
      })
    }
  },
  {
    name: 'hub-panneau-ouvre-une-page',
    title: 'Panneau du hub : le launcher ouvre la fenêtre d’un autre programme (comme une page de connexion)',
    mayRemain: /RobotPage/,
    async run(r) {
      await r.openPanel('Boutique', SHOP_EXE, SHOP_ARGS.page)
      if (!(await r.until('Launcher montré dans le panneau', (s) => s.panneau.hub && s.panneau.montree, 20_000))) return
      r.step('Launcher dans le panneau')
      if (!(await r.untilJournal(/^page-visible/, 15_000))) return
      if (!(await r.until('Page empruntée et montrée', (s) => s.panneau.hub && s.panneau.appelee && s.panneau.montree, 10_000))) return
      r.step('Page dans le panneau')
      await r.sleep(2_000)
      r.photo('page-dans-le-panneau')
      r.escape('Échap : revenir au launcher')
      const back = await r.until('Retour au launcher', (s) => s.panneau.hub && !s.panneau.appelee && s.panneau.montree && /Boutique/.test(s.panneau.fenetre ?? ''), 8_000)
      if (back) r.expect(/Boutique/.test(back.panneau.fenetre ?? ''), `Après Échap, le panneau montre « ${back.panneau.fenetre} » au lieu du launcher`)
      await r.sleep(1_500)
      pageGivenBack(r)
      r.escape('Échap : fermer le panneau')
      await r.until('Panneau fermé', (s) => !s.panneau.hub, 8_000)
      r.afterwards(pageSeenBetween('Page dans le panneau', 'Échap : revenir'))
      r.afterwards(neverPageAfter('Échap : fermer le panneau'))
    }
  },
  {
    name: 'hub-panneau-clavier-manette',
    title: 'Panneau du hub : écrire dans la fenêtre d’un autre programme avec le clavier virtuel de la manette',
    mayRemain: /RobotPage/,
    async run(r) {
      await r.openPanel('Boutique', SHOP_EXE, SHOP_ARGS.page)
      if (!(await r.until('Launcher montré dans le panneau', (s) => s.panneau.hub && s.panneau.montree, 20_000))) return
      if (!(await r.untilJournal(/^page-visible/, 15_000))) return
      if (!(await r.until('Page empruntée et montrée', (s) => s.panneau.hub && s.panneau.appelee && s.panneau.montree, 10_000))) return
      await r.sleep(1_500)
      r.step('Ouvrir le clavier')
      r.expect(await r.keyboard({ ouvrir: true }), 'Le clavier virtuel ne s’ouvre pas (aucune fenêtre pilotable dans le panneau)')
      await r.until('Clavier à l’écran', (s) => s.clavier.ouvert && s.clavier.visible, 6_000)
      await r.sleep(600)
      // Lettres, majuscule (une fois), chiffre, symbole de l'autre page, effacer : tout doit arriver dans la page
      await r.typeOnKeyboard('ro')
      await r.keyboard({ touche: '⇧' })
      await r.typeOnKeyboard('b')
      await r.typeOnKeyboard('ot7x')
      await r.keyboard({ touche: '⌫' })
      await r.typeOnKeyboard('@é')
      await r.sleep(500)
      r.photo('clavier-de-la-manette')
      const texts = r.journal().filter((e) => /^page-texte /.test(e.what)).map((e) => e.what.slice('page-texte '.length))
      r.expect(texts.at(-1) === 'roBot7@é', `La page devait recevoir « roBot7@é », elle a reçu « ${texts.at(-1) ?? ''} »`)
      // Le clavier ne doit jamais prendre la main à la page (sinon les lettres iraient à Gamer Room)
      const s = await r.state()
      r.expect(s.panneau.hub && s.panneau.appelee && s.panneau.montree, 'Le panneau a changé pendant qu’on écrivait')
      r.step('Fermer le clavier')
      await r.keyboard({ fermer: true })
      await r.until('Clavier fermé', (s) => !s.clavier.ouvert && !s.clavier.visible, 4_000)
      r.escape('Échap : revenir au launcher')
      await r.until('Retour au launcher', (s) => s.panneau.hub && !s.panneau.appelee && s.panneau.montree && /Boutique/.test(s.panneau.fenetre ?? ''), 8_000)
      r.escape('Échap : fermer le panneau')
      await r.until('Panneau fermé', (s) => !s.panneau.hub, 8_000)
    }
  },
  {
    name: 'hub-panneau-mes-mails',
    title: 'Panneau du hub : « Mes mails » demande la messagerie une fois, puis ouvre la boîte mail dans le panneau',
    mayRemain: /RobotPage/,
    async run(r) {
      // Messagerie pas encore choisie ; la fausse page joue le navigateur (jamais la vraie boîte mail)
      await r.mails({ url: '', exe: PAGE_EXE, args: PAGE_ARGS })
      await r.openPanel('Boutique', SHOP_EXE, SHOP_ARGS.attend)
      if (!(await r.until('Launcher montré dans le panneau', (s) => s.panneau.hub && s.panneau.montree, 20_000))) return
      await r.sleep(1_500)
      if (!(await clickTile(r, 'hub', 'Mes mails'))) return
      // Première fois : Gamer Room demande où sont les mails (tuiles), rien ne s'ouvre encore
      const hub = await r.page('hub')
      const tiles = async () => hub.eval(`[...document.querySelectorAll('.launcher-tile')].map((b) => b.textContent.trim()).join('|')`)
      let shown = ''
      for (let i = 0; i < 20 && !/Gmail/.test(shown); i++) {
        await r.sleep(150)
        shown = await tiles()
      }
      r.expect(/^Gmail\|Outlook\|/.test(shown), `Le choix de la messagerie n’est pas affiché (tuiles : ${shown})`)
      r.expect(!r.journal().some((e) => /^page-visible/.test(e.what)), 'Une page s’est ouverte avant que la messagerie soit choisie')
      r.photo('choix-de-la-messagerie')
      // Échap annule la question : le panneau reste ouvert sur le launcher, rien n'est retenu
      r.escape('Échap : annuler la question')
      for (let i = 0; i < 20 && /Gmail/.test(shown); i++) {
        await r.sleep(150)
        shown = await tiles()
      }
      r.expect(!/Gmail/.test(shown), 'Échap n’a pas annulé le choix de la messagerie')
      const after = await r.state()
      r.expect(after.panneau.hub && after.panneau.montree, 'Échap pendant la question a fermé le panneau')
      r.expect((await r.mails({})) === '', 'Une messagerie a été retenue alors que la question a été annulée')
      if (!(await clickTile(r, 'hub', 'Mes mails'))) return
      for (let i = 0; i < 20 && !/Gmail/.test(shown); i++) {
        await r.sleep(150)
        shown = await tiles()
      }
      if (!(await clickTile(r, 'hub', 'Gmail'))) return
      if (!(await r.until('Boîte mail montrée dans le panneau', (s) => s.panneau.hub && s.panneau.appelee && s.panneau.montree, 15_000))) return
      r.step('Boîte mail dans le panneau')
      r.expect((await r.mails({})) === 'https://mail.google.com/', 'La messagerie choisie n’a pas été retenue dans les réglages')
      await r.sleep(2_000)
      r.escape('Échap : revenir au launcher')
      if (!(await r.until('Retour au launcher', (s) => s.panneau.hub && !s.panneau.appelee && s.panneau.montree && /Boutique/.test(s.panneau.fenetre ?? ''), 8_000))) return
      await r.sleep(3_000)
      // Deuxième fois : plus de question, la boîte mail s'ouvre directement
      if (!(await clickTile(r, 'hub', 'Mes mails'))) return
      if (!(await r.until('Boîte mail montrée directement', (s) => s.panneau.hub && s.panneau.appelee && s.panneau.montree, 15_000))) return
      await r.sleep(1_500)
      r.escape('Échap : revenir au launcher (2)')
      await r.until('Retour au launcher (2)', (s) => s.panneau.hub && !s.panneau.appelee && s.panneau.montree && /Boutique/.test(s.panneau.fenetre ?? ''), 8_000)
      await r.sleep(1_000)
      pageGivenBack(r)
      r.escape('Échap : fermer le panneau')
      await r.until('Panneau fermé', (s) => !s.panneau.hub, 8_000)
      r.afterwards(pageSeenBetween('Boîte mail dans le panneau', 'Échap : revenir au launcher'))
    }
  },
  {
    name: 'mes-mails-pendant-un-lancement',
    title: 'Pendant un lancement, le launcher attend un code : « Mes mails » ouvre la boîte mail sur l’écran de chargement',
    mayRemain: /RobotPage/,
    async run(r) {
      await r.mails({ url: 'https://mail.google.com/', exe: PAGE_EXE, args: PAGE_ARGS })
      await r.launch('launcher-attend')
      if (!(await r.until('Launcher montré dans le panneau', (s) => s.panneau.rideau && s.panneau.montree, 20_000))) return
      await r.sleep(1_500)
      if (!(await clickTile(r, 'curtain', 'Mes mails'))) return
      if (!(await r.until('Boîte mail montrée dans le panneau', (s) => s.panneau.rideau && s.panneau.appelee && s.panneau.montree, 15_000))) return
      r.step('Boîte mail dans le panneau')
      await r.sleep(2_000)
      r.photo('mes-mails-sur-le-chargement')
      const curtain = await r.page('curtain')
      await curtain.key('Escape')
      r.step('Échap : revenir au launcher')
      await r.until('Retour au launcher', (s) => s.panneau.rideau && !s.panneau.appelee && s.panneau.montree && /Launcher/.test(s.panneau.fenetre ?? ''), 8_000)
      await r.sleep(1_500)
      pageGivenBack(r)
      await r.cancel()
      r.afterwards(pageSeenBetween('Boîte mail dans le panneau', 'Échap : revenir'))
    }
  },
  {
    // ⚠️ Ouvre un onglet dans le VRAI navigateur du joueur (et le laisse ouvert : le robot ne ferme que ses faux
    // programmes). Joué seulement s'il est demandé : « tester navigateur-reel ».
    name: 'navigateur-reel',
    title: 'Panneau du hub : le launcher ouvre une page dans le VRAI navigateur par défaut (comme la connexion d’Epic)',
    onlyWhenAsked: true,
    async run(r) {
      await r.openPanel('Boutique', SHOP_EXE, realBrowserArgs())
      if (!(await r.until('Launcher montré dans le panneau', (s) => s.panneau.hub && s.panneau.montree, 20_000))) return
      r.step('Launcher dans le panneau')
      if (!(await r.until('Navigateur emprunté et montré', (s) => s.panneau.hub && s.panneau.appelee && s.panneau.montree, 25_000))) return
      r.step('Navigateur dans le panneau')
      // Il doit y RESTER (pas de va-et-vient, pas de retour tout seul au launcher)
      const start = Date.now()
      while (Date.now() - start < 4_000) {
        const s = await r.state()
        if (!(s.panneau.hub && s.panneau.appelee)) return r.fail(`Le navigateur a quitté le panneau tout seul après ${((Date.now() - start) / 1000).toFixed(1)} s`)
        await r.sleep(200)
      }
      r.escape('Échap : revenir au launcher')
      await r.until('Retour au launcher', (s) => s.panneau.hub && !s.panneau.appelee && s.panneau.montree && /Boutique/.test(s.panneau.fenetre ?? ''), 8_000)
      await r.sleep(3_500)
      // (Le navigateur ne doit pas revenir tout seul une fois quitté)
      const s = await r.state()
      r.expect(s.panneau.hub && !s.panneau.appelee, 'Le navigateur est revenu tout seul dans le panneau après Échap')
      r.escape('Échap : fermer le panneau')
      await r.until('Panneau fermé', (s) => !s.panneau.hub, 8_000)
    }
  },
  {
    // ⚠️ Ouvre un onglet (https://example.com, une page d'essai publique : JAMAIS une boîte mail) dans le VRAI
    // navigateur du joueur, et le laisse ouvert. Joué seulement s'il est demandé : « tester mes-mails-navigateur-reel ».
    // Le cas qui ne marchait pas chez Isaac : navigateur déjà ouvert (ou réduit), l'onglet s'ouvre sans prendre la
    // main ni clignoter. À jouer navigateur ouvert, puis navigateur réduit dans la barre des tâches.
    name: 'mes-mails-navigateur-reel',
    title: 'Panneau du hub : « Mes mails » ouvre la page dans le VRAI navigateur, déjà ouvert : montrée dans le panneau',
    onlyWhenAsked: true,
    async run(r) {
      await r.mails({ url: 'https://example.com/', reel: true })
      await r.openPanel('Boutique', SHOP_EXE, SHOP_ARGS.attend)
      if (!(await r.until('Launcher montré dans le panneau', (s) => s.panneau.hub && s.panneau.montree, 20_000))) return
      await r.sleep(1_500)
      // Comme le bouton Menu de la manette : la fenêtre du launcher garde la main (un clic sur la tuile la donnerait
      // au hub, et le navigateur pourrait alors la prendre : ce n'est pas le cas difficile)
      await r.mails({ ouvrir: true })
      r.step('« Mes mails » demandé comme à la manette')
      if (!(await r.until('Navigateur emprunté et montré', (s) => s.panneau.hub && s.panneau.appelee && s.panneau.montree, 20_000))) return
      r.step('Navigateur dans le panneau')
      await r.sleep(2_500)
      r.photo('mes-mails-vrai-navigateur')
      const shown = await r.state()
      r.expect(shown.panneau.hub && shown.panneau.appelee, 'Le navigateur a quitté le panneau tout seul')
      r.escape('Échap : revenir au launcher')
      await r.until('Retour au launcher', (s) => s.panneau.hub && !s.panneau.appelee && s.panneau.montree && /Boutique/.test(s.panneau.fenetre ?? ''), 8_000)
      await r.sleep(3_500)
      const s = await r.state()
      r.expect(s.panneau.hub && !s.panneau.appelee, 'Le navigateur est revenu tout seul dans le panneau après Échap')
      r.escape('Échap : fermer le panneau')
      await r.until('Panneau fermé', (s) => !s.panneau.hub, 8_000)
      await r.mails({ url: '' })
    }
  },
  {
    name: 'hub-panneau-page-agrandie',
    title: 'Panneau du hub : la fenêtre appelée était AGRANDIE (plein écran) : rétrécie pour le panneau, puis rendue',
    mayRemain: /RobotPage/,
    async run(r) {
      await r.openPanel('Boutique', SHOP_EXE, SHOP_ARGS.pageAgrandie)
      if (!(await r.until('Launcher montré dans le panneau', (s) => s.panneau.hub && s.panneau.montree, 20_000))) return
      if (!(await r.untilJournal(/^page-visible/, 15_000))) return
      if (!(await r.until('Page empruntée et montrée', (s) => s.panneau.hub && s.panneau.appelee && s.panneau.montree, 10_000))) return
      r.step('Page dans le panneau')
      await r.sleep(2_000)
      r.photo('page-agrandie-dans-le-panneau')
      // Le joueur ferme tout d'un coup : deux Échap (retour au launcher, puis fermeture)
      r.escape('Échap : revenir au launcher')
      await r.until('Retour au launcher', (s) => s.panneau.hub && !s.panneau.appelee && s.panneau.montree && /Boutique/.test(s.panneau.fenetre ?? ''), 8_000)
      r.escape('Échap : fermer le panneau')
      await r.until('Panneau fermé', (s) => !s.panneau.hub, 8_000)
      await r.sleep(1_000)
      // (Rendue réduite dans la barre des tâches, « à rouvrir agrandie » : voir wm.restoreWindowPlacement)
      pageGivenBack(r, 'Minimized')
      r.afterwards(neverPageAfter('Échap : fermer le panneau'))
    }
  },
  {
    name: 'hub-panneau-dossier',
    title: 'Panneau du hub : le launcher demande un dossier, choisi dans Gamer Room (la fenêtre de Windows ne se voit jamais)',
    async run(r) {
      await r.openPanel('Boutique', SHOP_EXE, SHOP_ARGS.dossier)
      if (!(await r.until('Launcher montré dans le panneau', (s) => s.panneau.hub && s.panneau.montree, 20_000))) return
      r.step('Launcher dans le panneau')
      if (!(await r.until('Dossier demandé, à choisir dans Gamer Room', (s) => s.panneau.dossier === 'open', 10_000))) return
      await r.sleep(1_200)
      r.step('Choix du dossier à l’écran')
      r.photo('choix-du-dossier')
      const hub = await r.page('hub')
      r.expect(await hub.eval(`!!document.querySelector('.folder-card.visible .install-row')`), 'La carte « Choisis un dossier » n’est pas à l’écran')
      r.expect((await r.state()).hub?.aLaMain, 'Le hub n’a pas la main pendant le choix : le clavier et la manette iraient dans la fenêtre cachée')
      // (un dossier qui existe sur tous les PC)
      const folder = process.env.SystemRoot ?? 'C:\\Windows'
      r.step('Dossier choisi')
      await hub.eval(`void window.api.answerFolder(${JSON.stringify(folder)})`)
      if (!(await r.until('Fenêtre du launcher revenue', (s) => s.panneau.hub && s.panneau.montree && !s.panneau.dossier, 8_000))) return
      r.step('Fenêtre du launcher revenue')
      const got = r.journal().filter((e) => /^dossier /.test(e.what)).at(-1)?.what.slice('dossier '.length)
      r.expect(got?.toLowerCase() === folder.toLowerCase(), `Le launcher devait recevoir « ${folder} », il a reçu « ${got ?? 'rien'} »`)
      await r.sleep(1_500)
      r.escape('Échap : fermer le panneau')
      await r.until('Panneau fermé', (s) => !s.panneau.hub, 8_000)
      r.afterwards((seen) => {
        r.expect(seen({ from: 'Launcher dans le panneau', to: 'Échap : fermer le panneau' }).boites.length === 0, 'La fenêtre « Choisir un dossier » de Windows s’est vue')
        r.expect(seen({ from: 'Choix du dossier à l’écran', to: 'Dossier choisi' }).launcher.length === 0, 'La fenêtre du launcher se voyait derrière le choix du dossier')
        r.expect(seen({ from: 'Fenêtre du launcher revenue', to: 'Échap : fermer le panneau' }).launcher.length > 0, 'La fenêtre du launcher n’est pas revenue à l’écran')
      })
    }
  },
  {
    name: 'hub-panneau-launcher-redemarre',
    title: 'Panneau du hub : le launcher se ferme et redémarre (mise à jour) : le panneau attend sa nouvelle fenêtre',
    async run(r) {
      await r.openPanel('Boutique', SHOP_EXE, SHOP_ARGS.redemarre, true)
      if (!(await r.until('Launcher montré dans le panneau', (s) => s.panneau.hub && s.panneau.montree, 20_000))) return
      r.step('Launcher dans le panneau')
      if (!(await r.untilJournal(/^redemarre/, 15_000))) return
      r.step('Le launcher redémarre')
      await r.until('Panneau en attente du launcher', (s) => s.panneau.hub && s.panneau.redemarre, 10_000)
      const start = Date.now()
      let again = null
      while (Date.now() - start < 20_000 && !again) {
        const s = await r.state()
        if (!s.panneau.hub) return r.fail(`Le panneau s’est fermé ${((Date.now() - start) / 1000).toFixed(1)} s après le redémarrage, sans attendre la nouvelle fenêtre`)
        if (s.panneau.montree && !s.panneau.redemarre && Date.now() - start > 3_000) again = s
        await r.sleep(150)
      }
      r.expect(!!again, 'La nouvelle fenêtre du launcher n’a jamais été montrée dans le panneau')
      r.step('Nouvelle fenêtre du launcher')
      await r.sleep(1_500)
      r.escape('Échap : fermer le panneau')
      await r.until('Panneau fermé', (s) => !s.panneau.hub, 8_000)
    }
  }
]
