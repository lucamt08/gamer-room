// LA TOURNÉE DES VRAIS JEUX du robot testeur (voir docs/robot-testeur.md).
//
// Le robot prend, dans la VRAIE bibliothèque du joueur, quelques jeux de chaque magasin (Steam, Epic, Battle.net,
// Riot, GOG, et les jeux lancés par leur .exe) et les essaie dans le cas le plus difficile : le magasin
// COMPLÈTEMENT fermé avant chaque essai (magasins.mjs). Il démarre donc avec le jeu, ou avec « Installer ».
//  - jeux installés : annuler tout de suite ; annuler pendant que le magasin démarre ; lancer jusqu'au jeu puis
//    quitter. Ce que le magasin demande en chemin (connexion, mise à jour, question…) est photographié ;
//  - jeux PAS installés : « Installer », puis on regarde ce que le JOUEUR voit dans le panneau. La règle : UNE seule
//    fenêtre, la petite fenêtre du téléchargement. Pas plusieurs fenêtres de tailles différentes à la suite, pas la
//    grande fenêtre du launcher autour. Puis Échap, et une 2e fois magasin ouvert, pour comparer.
// Le robot ne clique JAMAIS dans un magasin (sauf --jouer=x,y, sur « Jouer ») : rien n'est téléchargé ni acheté.
//
//   scripts\robot\lancer-appli.cmd vrais                   (onglet Terminal : l'appli avec la vraie bibliothèque)
//   node scripts/robot/robot.mjs tournee liste             (les jeux choisis et la durée prévue ; ne touche à rien)
//   node scripts/robot/robot.mjs tournee --accord          (la tournée entière)
//   … steam epic                 seulement ces magasins (steam, epic, battle, riot, gog, pc)
//   … --par-magasin=1            jeux installés par magasin (2 par défaut)
//   … --pc=4                     jeux du PC, lancés par leur .exe (1 par défaut)
//   … --a-installer=0            jeux pas installés par magasin (1 par défaut)
//   … --seulement=installer      seulement ces essais (annuler-tot, annuler-pendant, jusqu-au-jeu, installer)
//   … --jeux="elden ring,hades"  ces jeux-là au lieu du choix automatique ; --sauf="valorant" pour en écarter
//   … --hasard                   jeux tirés au hasard (sinon : les derniers joués, qui marchent sûrement)

import { closeStoreCompletely, STORE_NAMES } from './magasins.mjs'
import { guardStop } from './blocage.mjs'
import { adminProgram } from './droits.mjs'
import { loadingScreen, quitFromMenu, staysCancelled } from './vrais-jeux.mjs'
import { checkCycle } from './installer.mjs'

/** Les groupes de la tournée, dans l'ordre du rapport (« Jeux du PC » : lancés par leur .exe, sans magasin). */
export const TOUR_STORES = [...STORE_NAMES, 'Jeux du PC']
/** Les magasins où Gamer Room sait « Installer » (steamInstalls.ts) */
const CAN_INSTALL = new Set(['Steam', 'Epic Games', 'Battle.net', 'Riot Client'])

/** Un vrai jeu peut mettre longtemps à arriver (magasin fermé qui démarre, se met à jour, anti-triche…) */
const GAME_TIMEOUT = 240_000
/** Rien à l'écran depuis ce temps (ni jeu, ni fenêtre du magasin) : comme le joueur, « Afficher le launcher » */
const STUCK_MS = 45_000
/** « Installer » : le panneau est calme (même fenêtre, même taille) depuis ce temps → on regarde, puis Échap */
const CALM_MS = 6_000
const DOWNLOAD_PATIENCE = 8 * 60_000
const INSTALL_TIMEOUT = 75_000

/** Durée prévue de chaque essai, fermeture du magasin comprise (secondes), pour « tournee liste » */
const DURATIONS = { 'annuler-tot': 80, 'annuler-pendant-le-demarrage': 105, 'jusqu-au-jeu': 210, installer: 160 }

const simple = (text) => String(text ?? '').normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '')
const slug = (text) => String(text ?? '').normalize('NFD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30)
const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`
const sizeText = (size) => (size ? `${size[0]} × ${size[1]}` : '?')

/** Le magasin d'un jeu, comme storeName() de shared/launch.ts (« Jeux du PC » pour un .exe lancé directement). */
export function storeOf(game) {
  if (game.launchKind === 'steam' || game.steamAppId) return 'Steam'
  if (game.source === 'epic') return 'Epic Games'
  if (game.source === 'battlenet') return 'Battle.net'
  if (game.source === 'riot') return 'Riot Client'
  if (game.source === 'gog') return 'GOG'
  return 'Jeux du PC'
}

/** Les options de la ligne de commande (voir en haut). */
export function parseTourOptions(args) {
  const value = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3)
  const list = (text) => (text ?? '').replace(/^"|"$/g, '').split(',').map((x) => x.trim()).filter(Boolean)
  const words = args.filter((a) => !a.startsWith('--') && a !== 'liste').map(simple)
  const stores = words.length ? TOUR_STORES.filter((s) => words.some((w) => simple(s).includes(w))) : TOUR_STORES
  const play = (value('jouer') ?? '').split(',').map(Number)
  return {
    list: args.includes('liste'),
    stores,
    perStore: value('par-magasin') !== undefined ? Number(value('par-magasin')) : 2,
    perPc: value('pc') !== undefined ? Number(value('pc')) : value('par-magasin') === '0' ? 0 : 1,
    toInstall: value('a-installer') !== undefined ? Number(value('a-installer')) : 1,
    only: list(value('jeux')),
    except: list(value('sauf')),
    kinds: list(value('seulement')),
    random: args.includes('--hasard'),
    autonomous: args.includes('--autonome'),
    play: play.length === 2 && play.every((n) => n >= 0 && n <= 1) ? { x: play[0], y: play[1] } : null
  }
}

/**
 * Le choix des jeux : pour chaque magasin, `perStore` jeux installés (les derniers joués d'abord : ceux-là marchent
 * sûrement, un échec veut donc dire quelque chose) et `toInstall` jeux pas installés.
 */
export function planTour(games, options) {
  const named = (game, names) => names.some((n) => simple(game.name).includes(simple(n)))
  const mayTry = games.filter((g) => !String(g.id).startsWith('robot-') && !named(g, options.except))
  // Tournée autonome : jamais un jeu qui demande les droits administrateur (personne pour répondre à Windows, et
  // impossible à fermer ensuite : droits.mjs). Avec le joueur devant le PC, il est essayé.
  const admin = new Map(options.autonomous ? mayTry.filter((g) => g.installed !== false).map((g) => [g.id, adminProgram(g)]).filter(([, exe]) => exe) : [])
  const pool = mayTry.filter((g) => !admin.has(g.id))
  const shuffle = (list) => list.map((g) => [Math.random(), g]).sort((a, b) => a[0] - b[0]).map(([, g]) => g)
  const byRecent = (list) => [...list].sort((a, b) => (b.lastPlayedAt ?? '').localeCompare(a.lastPlayedAt ?? '') || a.name.localeCompare(b.name))
  const byName = (list) => [...list].sort((a, b) => a.name.localeCompare(b.name))
  const choose = (store) => {
    const mine = pool.filter((g) => storeOf(g) === store)
    const installed = mine.filter((g) => g.installed !== false)
    const notInstalled = CAN_INSTALL.has(store) ? mine.filter((g) => g.installed === false) : []
    // (Reprise d'une tournée : exactement les mêmes jeux, même s'ils ne sont plus les derniers joués)
    if (options.ids) {
      return { store, available: mine.length, installed: installed.filter((g) => options.ids.includes(g.id)), toInstall: notInstalled.filter((g) => options.ids.includes(g.id)) }
    }
    if (options.only.length) {
      return { store, available: mine.length, installed: installed.filter((g) => named(g, options.only)), toInstall: notInstalled.filter((g) => named(g, options.only)) }
    }
    const count = store === 'Jeux du PC' ? options.perPc : options.perStore
    return {
      store,
      available: mine.length,
      installed: (options.random ? shuffle(installed) : byRecent(installed)).slice(0, count),
      toInstall: (options.random ? shuffle(notInstalled) : byName(notInstalled)).slice(0, options.toInstall)
    }
  }
  return options.stores.map((store) => ({
    ...choose(store),
    admin: mayTry.filter((g) => admin.has(g.id) && storeOf(g) === store).map((g) => `${g.name} (${admin.get(g.id)})`)
  }))
}

/** Un jeu qui arrête Gamer Room autant de fois est laissé de côté pour le reste de la tournée. */
const GAME_STOPS_MAX = 2

/**
 * Ce qui reste à faire, sachant les résultats déjà là (`kept`, vide au premier passage).
 *  - tournée autonome : le premier jeu de chaque magasin d'abord, puis le deuxième… Si le temps manque, aucun magasin
 *    n'est oublié ;
 *  - un jeu qui a déjà arrêté Gamer Room deux fois, ou qui a refusé de se fermer (`leftOpen`) : ses autres essais sont
 *    sautés (`skipped`, pour le rapport).
 */
export function remainingScenarios(scenarios, plan, kept, autonomous) {
  const rank = new Map(plan.flatMap((group) => [...group.installed.map((g, i) => [g.id, i]), ...group.toInstall.map((g, i) => [g.id, i])]))
  const ordered = autonomous ? scenarios.map((s, i) => [rank.get(s.game.id) ?? 0, i, s]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([, , s]) => s) : scenarios
  const left = ordered.filter((s) => !kept.some((r) => r.name === s.name))
  return {
    scenarios: left.filter((s) => !whyAside(s, kept)),
    skipped: left.filter((s) => whyAside(s, kept)).map((s) => setAside(s, whyAside(s, kept)))
  }
}

/** Pourquoi les autres essais de ce jeu sont laissés de côté, d'après les résultats déjà là (null : on continue). */
export function whyAside(scenario, results) {
  const mine = results.filter((r) => r.group === scenario.group && r.gameName === scenario.gameName)
  if (mine.some((r) => r.leftOpen)) return 'ce jeu a refusé de se fermer pendant un essai d’avant'
  const stops = mine.filter((r) => r.stopped).length
  return stops >= GAME_STOPS_MAX ? `Gamer Room s'est arrêté ${stops} fois avec ce jeu` : null
}

/** Le résultat d'un essai laissé de côté (pour le rapport). */
export function setAside(s, why) {
  return { name: s.name, title: s.title, group: s.group, gameName: s.gameName, kind: s.kind, skipped: why, failures: [], warnings: [], marks: [] }
}

/** Texte de « tournee liste » : les jeux choisis, et combien de temps ça prendra. */
export function describePlan(plan, scenarios, running) {
  const lines = ['', 'La tournée essaiera :']
  for (const group of plan) {
    const state = running[group.store] ? `ouvert en ce moment (${running[group.store].join(', ')})` : 'fermé'
    lines.push('', `  ${group.store} — ${group.available} jeu(x) dans la bibliothèque${group.store === 'Jeux du PC' ? '' : `, ${state}`}`)
    if (!group.installed.length && !group.toInstall.length) lines.push('    (aucun jeu choisi)')
    for (const g of group.installed) lines.push(`    ▶ ${g.name}${g.lastPlayedAt ? ` (joué le ${g.lastPlayedAt.slice(0, 10)})` : ''}`)
    if (group.admin.length) lines.push(`    ✋ écartés, ils demandent les droits administrateur : ${group.admin.join(', ')}`)
    for (const g of group.toInstall) lines.push(`    ⤓ ${g.name} (pas installé : « Installer », puis Échap)`)
  }
  const total = scenarios.reduce((sum, s) => sum + (DURATIONS[s.kind] ?? 120), 0)
  const others = Object.keys(running).filter((name) => !STORE_NAMES.includes(name))
  lines.push(
    '',
    `${scenarios.length} essai(s), environ ${Math.round(total / 60)} minutes. Le robot prend tout l'écran : ne pas utiliser le PC.`,
    `Avant chaque essai, le magasin du jeu ET les launchers des éditeurs (Ubisoft, EA, Rockstar) sont fermés complètement ;`,
    `ils restent fermés à la fin.${others.length ? ` (Aussi fermés au passage s'ils sont ouverts : ${others.join(', ')}.)` : ''}`
  )
  return lines.join('\n')
}

/** Avant chaque essai : le magasin du jeu fermé complètement (et les launchers des éditeurs). null = c'est bon. */
async function closeFirst(r, store) {
  let result = await closeStoreCompletely(store === 'Jeux du PC' ? null : store)
  // Tournée autonome : un téléchargement en cours (ex. la mise à jour d'un jeu qu'on vient de lancer) a 8 min pour
  // finir. Jamais coupé : ensuite, l'essai est sauté.
  const start = Date.now()
  while (result.telecharge && r.patient && Date.now() - start < DOWNLOAD_PATIENCE && !guardStop()) {
    if (!r.has('Téléchargement en cours')) r.step('Téléchargement en cours : on attend qu’il finisse')
    await r.sleep(15_000)
    result = await closeStoreCompletely(store)
  }
  if (result.refus) return result.refus
  r.step(result.ferme.length ? `Fermé avant l'essai : ${result.ferme.join(', ')}` : `${store === 'Jeux du PC' ? 'Aucun launcher ouvert' : `${store} déjà fermé`}`)
  return null
}

// ---------------------------------------------------------------------------------------------------------------
//  Ce que le joueur voit dans le panneau (suivi par robot.mjs : r.panelSeen, r.panelWindows, r.storeWindows)
// ---------------------------------------------------------------------------------------------------------------

/** Les fenêtres que le joueur a vues dans le panneau entre deux heures (les apparitions de moins de 0,15 s comptées à part). */
function seenBetween(r, from, to = Infinity) {
  return r.panelSeen.filter((e) => e.t >= from && e.t <= to && (e.fin ?? Date.now()) - e.t >= 150)
}

/** « « Steam » 540 × 480 (2,3 s) → … » */
function describeSeen(entries) {
  return entries.map((e) => `« ${e.titre} » ${sizeText(e.taille)} (${seconds((e.fin ?? Date.now()) - e.t)}, photo ${e.photo}.jpg)`).join(' → ')
}

/** La taille d'une petite boîte (pas la grande fenêtre du launcher), comme isDialogSized de launcherEmbed.ts */
function isDialogSize(size, scale) {
  return !!size && size[0] / scale < 900 && size[1] / scale < 800
}

/**
 * Les fenêtres que le magasin a ouvertes pendant l'essai (montrées ou cachées derrière Gamer Room), dans l'ordre :
 * c'est ce qui dit pourquoi le joueur a vu, ou aurait pu voir, plusieurs fenêtres à la suite.
 */
function noteStoreWindows(r, from, label) {
  const list = [...r.storeWindows.values()].filter((w) => w.to >= from).sort((a, b) => a.from - b.from)
  if (!list.length) return
  const parts = list.map((w) => `${w.exe} « ${w.titre} » ${w.tailles.map(sizeText).join(' puis ')}, de ${seconds(w.from - r.startedAt)} à ${seconds(w.to - r.startedAt)}${w.devantMs >= 100 ? `, visible ${seconds(w.devantMs)}` : ', cachée'}`)
  r.note(`${label} : ${list.length} fenêtre(s) — ${parts.join(' ; ')}`)
}

/**
 * Pendant un lancement : une fenêtre d'un LAUNCHER (pas du jeu) vue PAR-DESSUS Gamer Room sans être dans le panneau :
 * elle s'est ouverte « à l'ancienne », par-dessus l'écran de chargement ou le hub. Vérifié sur ce que l'espion a vu,
 * du clic jusqu'à l'arrivée du jeu (ensuite c'est la partie) ou jusqu'au retour du hub.
 */
function checkNothingPoppedUp(r) {
  r.afterwards((seen) => {
    const inPanel = new Set(r.panelSeen.map((e) => e.hwnd))
    const launchers = new Set([...r.storeWindows.values()].filter((w) => !w.jeu).map((w) => w.hwnd))
    const to = r.has('Jeu à l’écran') ? 'Jeu à l’écran' : r.has('Hub revenu') ? 'Hub revenu' : undefined
    const shown = new Map()
    for (const e of seen({ from: 'Lancer «', to }).dessus) {
      for (const w of e.fenetres) {
        if (inPanel.has(String(w.h)) || !launchers.has(String(w.h))) continue
        const name = `${w.exe} « ${w.titre} »`
        shown.set(name, (shown.get(name) ?? 0) + e.fin - e.t)
      }
    }
    for (const [name, time] of shown) if (time >= 100) r.fail(`Fenêtre vue par-dessus l'écran de chargement, HORS du panneau, pendant ${seconds(time)} : ${name}`)
  })
}

// ---------------------------------------------------------------------------------------------------------------
//  Les essais
// ---------------------------------------------------------------------------------------------------------------

/**
 * Suit un lancement jusqu'au jeu. Renvoie 'jeu' (le jeu est à l'écran), 'attend' (le magasin attend le joueur :
 * sa fenêtre est montrée dans le panneau), 'arrete' (retour au hub tout seul) ou 'trop-long'.
 */
async function followLaunch(r, store, play) {
  const start = Date.now()
  let asked = false
  const looked = new Set()
  while (Date.now() - start < GAME_TIMEOUT) {
    const s = await r.state()
    if (s.enJeu && !s.rideau.couvre && !s.hub?.visible) {
      r.step('Jeu à l’écran')
      r.note(`Jeu à l'écran ${seconds(Date.now() - r.timeOf('Lancer «'))} après le clic`)
      return 'jeu'
    }
    if (!s.lancement) {
      await r.sleep(1_500)
      r.photo('lancement-arrete')
      r.note('Le lancement s’est arrêté tout seul : retour au hub sans le jeu (voir lancement-arrete.jpg)')
      return 'arrete'
    }
    const p = s.panneau
    if (p?.rideau && p.montree && p.hwnd && !looked.has(p.hwnd)) {
      looked.add(p.hwnd)
      await r.sleep(2_500) // (le temps qu'elle finisse de se dessiner)
      const now = (await r.state()).panneau
      const size = now?.place ? [now.place[2] - now.place[0], now.place[3] - now.place[1]] : null
      r.photo(`${slug(store)}-demande-${looked.size}`)
      r.note(`${store} attend le joueur : « ${now?.fenetre ?? '?'} » ${sizeText(size)} (photo ${slug(store)}-demande-${looked.size}.jpg)`)
      if (!play || !now?.place) return 'attend'
      r.clickScreen(now.place[0] + play.x * (now.place[2] - now.place[0]), now.place[1] + play.y * (now.place[3] - now.place[1]))
    }
    if (!asked && Date.now() - start > STUCK_MS && !p?.rideau) {
      // Rien ne se passe à l'écran : comme le joueur, « Afficher le launcher » (mis en avant au bout de 6 s)
      asked = true
      const curtain = await r.page('curtain')
      const clicked = await curtain.click(`[...document.querySelectorAll('button')].find((b) => b.textContent.includes('Afficher le launcher'))`)
      r.step(clicked ? `Rien depuis ${STUCK_MS / 1000} s : « Afficher le launcher »` : `Rien depuis ${STUCK_MS / 1000} s (pas de bouton « Afficher le launcher »)`)
      if (!clicked) r.photo('rien-ne-se-passe')
    }
    await r.sleep(300)
  }
  r.fail(`Ni le jeu ni une fenêtre de ${store} en ${GAME_TIMEOUT / 1000} s`)
  r.photo('jeu-jamais-arrive')
  return 'trop-long'
}

function launchScenarios(game, store, play) {
  const base = { game: { id: game.id, name: game.name }, group: store, gameName: game.name, watchWindows: true, prepare: (r) => closeFirst(r, store) }
  const id = `${slug(store)}·${slug(game.name)}`
  const closed = store === 'Jeux du PC' ? '' : ` (${store} fermé)`
  return [
    {
      ...base,
      kind: 'annuler-tot',
      name: `${id}·annuler-tot`,
      title: `${game.name}${closed} : annuler 1,5 s après l'arrivée de l'écran de chargement`,
      async run(r) {
        await r.launchReal()
        if (!(await loadingScreen(r))) return
        await r.sleep(1_500)
        await r.cancel()
        await staysCancelled(r, 45_000)
        noteStoreWindows(r, r.startedAt, `Fenêtres des launchers et du jeu`)
        checkNothingPoppedUp(r)
      }
    },
    {
      ...base,
      kind: 'annuler-pendant-le-demarrage',
      name: `${id}·annuler-pendant-le-demarrage`,
      title: `${game.name}${closed} : annuler après 8 s, pendant que ${store === 'Jeux du PC' ? 'le jeu' : store} démarre`,
      async run(r) {
        await r.launchReal()
        if (!(await loadingScreen(r))) return
        await r.sleep(8_000)
        r.photo('avant-annulation')
        await r.cancel()
        await staysCancelled(r, 60_000)
        noteStoreWindows(r, r.startedAt, `Fenêtres des launchers et du jeu`)
        checkNothingPoppedUp(r)
      }
    },
    {
      ...base,
      kind: 'jusqu-au-jeu',
      name: `${id}·jusqu-au-jeu`,
      title: `${game.name}${closed} : lancer jusqu'au jeu (ce que le magasin demande est photographié), puis quitter`,
      async run(r) {
        await r.launchReal()
        const how = await followLaunch(r, store, play)
        if (how === 'jeu') {
          await r.sleep(10_000)
          r.photo('en-jeu')
          await quitFromMenu(r)
          // Le jeu demande peut-être confirmation : Gamer Room le remet devant ; on redemande alors « Quitter »
          const back = await r.until('Retour au hub (ou jeu remis devant)', (s) => !s.lancement || (s.enJeu && !s.rideau.couvre), 60_000)
          if (back?.lancement) {
            r.step('Le jeu ne s’est pas fermé : remis devant')
            await r.sleep(2_000)
            r.photo('jeu-remis-devant')
            r.note('Le jeu a demandé une confirmation pour quitter (voir jeu-remis-devant.jpg)')
            await quitFromMenu(r)
          }
          if (await r.untilHubBack(75_000)) r.step('Hub revenu')
        } else if (how === 'attend' || how === 'trop-long') {
          // Le robot ne répond jamais à la place du joueur : il annule (B), comme lui s'il ne voulait pas
          await r.cancel()
          await staysCancelled(r, 30_000)
        } else if (await r.untilHubBack(20_000)) r.step('Hub revenu')
        noteStoreWindows(r, r.startedAt, `Fenêtres des launchers et du jeu`)
        checkNothingPoppedUp(r)
        // Sur l'écran de chargement : plusieurs fenêtres de tailles différentes à la suite dans le panneau
        r.afterwards(() => {
          const shown = seenBetween(r, r.startedAt).filter((e) => e.hote === 'curtain')
          const distinct = new Set(shown.map((e) => e.hwnd))
          if (distinct.size > 1) r.warn(`${distinct.size} fenêtres se sont succédé dans le panneau de l'écran de chargement : ${describeSeen(shown)}`)
        })
      }
    }
  ]
}

/** Attend que le panneau du hub soit calme (même fenêtre, même taille, depuis CALM_MS). Renvoie l'état, ou null. */
async function untilPanelCalm(r, n) {
  const start = Date.now()
  let key = null
  let since = 0
  while (Date.now() - start < INSTALL_TIMEOUT) {
    const s = await r.state()
    const p = s.panneau
    if (!p?.hub) {
      if (Date.now() - start > 3_000) {
        r.note(`n°${n} : le panneau s'est refermé tout seul ${seconds(Date.now() - start)} après « Installer »`)
        return null
      }
    } else if (p.vitrine && p.montree && p.place) {
      // (La première fois : l'heure où la fenêtre est passée devant le hub, pour checkCycle d'installer.mjs)
      if (key === null) r.step(`Fenêtre montrée n°${n}`)
      const now = `${p.hwnd}|${p.place[2] - p.place[0]}x${p.place[3] - p.place[1]}`
      if (now !== key) {
        key = now
        since = Date.now()
      } else if (Date.now() - since >= CALM_MS) return s
    }
    await r.sleep(200)
  }
  r.fail(`n°${n} : pas de fenêtre calme dans le panneau ${INSTALL_TIMEOUT / 1000} s après « Installer »`)
  r.photo(`installer-${n}-rien`)
  return null
}

/** Ces magasins ont une petite boîte « Installer ». Battle.net et Riot non : leur bouton est sur leur grande page. */
const WITH_SMALL_BOX = ['Steam', 'Epic Games']

/**
 * Epic seulement : « Installer » d'un AUTRE jeu juste après (sa boîte remplace-t-elle celle d'avant ?), puis un clic
 * de souris sur « Annuler » dans la boîte (sa place est donnée par la prise de test, jamais devinée) : le panneau doit
 * se fermer tout seul, sans montrer la bibliothèque d'Epic.
 */
async function otherGameThenCancel(r, other) {
  await r.install(`Installer n°3`, other)
  const calm = await untilPanelCalm(r, 3)
  await r.photoWithMask('installer-3')
  if (!calm) return void (await r.closePanel())
  const at = (await r.state()).panneau.annuler
  if (!at) {
    r.warn('n°3 : bouton « Annuler » de la boîte pas repéré : pas de clic, panneau fermé avec Échap')
    r.escape('Échap n°3')
  } else {
    r.step('Échap n°3 (clic sur « Annuler » dans la boîte)')
    r.clickScreen(at[0], at[1])
  }
  const closed = await r.until('Panneau fermé et hub de retour (n°3)', (s) => !s.panneau.hub && s.hub?.aLaMain, 8_000)
  if (!closed) {
    r.fail('n°3 : « Annuler » cliqué dans la boîte, mais le panneau reste ouvert')
    await r.closePanel()
  }
  r.step('Panneau fermé n°3')
  await r.sleep(4_000)
}

function installScenario(game, store, scale, other) {
  return {
    game: { id: game.id, name: game.name },
    group: store,
    gameName: game.name,
    watchWindows: true,
    prepare: (r) => closeFirst(r, store),
    kind: 'installer',
    name: `${slug(store)}·${slug(game.name)}·installer`,
    title: `${game.name} (pas installé, ${store} fermé) : « Installer », regarder le panneau, Échap ; puis pareil ${store} ouvert`,
    async run(r) {
      for (const n of [1, 2]) {
        await r.install(`Installer n°${n}`)
        const clickAt = Date.now()
        const calm = await untilPanelCalm(r, n)
        if (calm) {
          r.step(`Fenêtre calme n°${n} : on la regarde`)
          await r.photoWithMask(`installer-${n}`)
          const first = seenBetween(r, clickAt)[0]
          if (first) r.note(`n°${n}${n === 1 ? ` (${store} fermé)` : ` (${store} ouvert)`} : le joueur voit le panneau ${seconds(first.t - clickAt)} après « Installer »`)
        }
        r.escape(`Échap n°${n}`)
        const closed = await r.until(`Panneau fermé et hub de retour (n°${n})`, (s) => !s.panneau.hub && s.hub?.aLaMain, 15_000)
        if (!closed) await r.closePanel()
        r.step(`Panneau fermé n°${n}`)
        noteStoreWindows(r, clickAt, `n°${n} : fenêtres ouvertes par ${store}`)
        await r.sleep(6_000)
      }
      const third = store === 'Epic Games' && !!other && other.id !== game.id
      if (third) await otherGameThenCancel(r, other)
      r.afterwards((seen) => {
        for (const n of third ? [1, 2, 3] : [1, 2]) {
          checkCycle(r, seen, n, n === 1 ? 'Installer n°2' : n === 2 && third ? 'Installer n°3' : undefined)
          const from = r.timeOf(`Installer n°${n}`)
          const to = r.has(`Échap n°${n}`) ? r.timeOf(`Échap n°${n}`) : Infinity
          const shown = seenBetween(r, from, to)
          const windows = [...new Set(shown.map((e) => e.hwnd))]
          // La règle d'Isaac : UNE seule fenêtre, et seulement la petite fenêtre du téléchargement
          if (windows.length > 1) r.fail(`n°${n} : le joueur a vu ${windows.length} fenêtres à la suite dans le panneau : ${describeSeen(shown)}`)
          const sizes = [...new Set(shown.map((e) => sizeText(e.taille)))]
          if (windows.length === 1 && sizes.length > 1) r.fail(`n°${n} : la fenêtre du panneau a changé de taille sous les yeux du joueur : ${sizes.join(' → ')}`)
          const last = shown.at(-1)
          if (last && !isDialogSize(last.taille, scale) && !WITH_SMALL_BOX.includes(store)) {
            r.note(`n°${n} : ${store} n'a pas de petite fenêtre d'installation : son bouton est sur sa grande page (${sizeText(last.taille)})`)
          } else if (last && !isDialogSize(last.taille, scale)) {
            r.fail(`n°${n} : c'est la GRANDE fenêtre de ${store} qui est montrée (« ${last.titre} » ${sizeText(last.taille)}), pas seulement sa petite fenêtre de téléchargement (photo ${last.photo}.jpg)`)
          }
          if (shown.length) r.note(`n°${n} : vu dans le panneau : ${describeSeen(shown)}`)
        }
      })
    }
  }
}

/** Tous les essais de la tournée, dans l'ordre (magasin par magasin), filtrés par --seulement. */
export function tourScenarios(plan, options, scale) {
  const list = []
  for (const group of plan) {
    for (const game of group.installed) list.push(...launchScenarios(game, group.store, options.play))
    group.toInstall.forEach((game, i) => list.push(installScenario(game, group.store, scale, group.toInstall[(i + 1) % group.toInstall.length])))
  }
  return options.kinds.length ? list.filter((s) => options.kinds.some((k) => s.kind.includes(simple(k)) || s.kind.includes(k))) : list
}
