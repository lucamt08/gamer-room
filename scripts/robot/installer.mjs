// Scénarios du robot testeur pour le bouton « Installer » d'un VRAI jeu pas installé (Steam, Epic, Battle.net, Riot).
//
// Ce qu'on vérifie n'est PAS le téléchargement (c'est l'affaire du magasin) mais la façon dont sa fenêtre arrive
// dans le panneau de Gamer Room et en repart : une seule fenêtre à la fois, jamais posée « à l'ancienne » par-dessus
// le hub, jamais le bureau, la même chose à chaque fois (durée, taille), et plus rien devant une fois fermé.
//
// La fenêtre du magasin reste cachée derrière le hub, et c'est la CARTE « Installer » de Gamer Room qui se montre
// (src/main/installCard/). Le robot attend l'une ou l'autre ; avec la carte, aucune fenêtre du magasin ne doit se voir.
//
// ⚠️ Le robot ne clique JAMAIS « Installer » dans la fenêtre du magasin, ni sur la carte : il ouvre (comme le bouton
// « Installer »), regarde, et ferme avec Échap (comme le joueur). Aucun téléchargement n'est lancé.
//
//   scripts\robot\lancer-appli.cmd vrais                        (onglet Terminal : la vraie bibliothèque)
//   node scripts/robot/robot.mjs installer "brawlhalla"         (tous les scénarios, avec ce jeu pas installé)
//   node scripts/robot/robot.mjs installer "a short hike" ouvrir --fois=5

const OPEN_TIMEOUT = 60_000 // (un magasin fermé doit d'abord démarrer)
const CLOSE_TIMEOUT = 15_000

const describe = (w) => `${w.exe} « ${w.titre || w.classe} »`
const sizeOf = (w) => `${w.rect[2] - w.rect[0]} × ${w.rect[3] - w.rect[1]}`

/** La fenêtre du magasin est dans le panneau, ou la carte de Gamer Room l'a lue et la remplace. */
const isShown = (s) => s.panneau.hub && (s.panneau.montree || s.panneau.carte?.lue)

/** À noter quand elle est là. (Avec la carte, un mot de plus : checkCycle n'attend alors aucune fenêtre du magasin.) */
function noteShown(r, s, n) {
  if (s.panneau.carte) r.step(`Carte de Gamer Room n°${n}`)
  r.step(`Fenêtre montrée n°${n}`)
}

/** Clic sur « Installer », puis attente de la fenêtre du magasin dans le panneau, ou de la carte. Renvoie le temps mis (ou null). */
async function open(r, n) {
  await r.install(`Installer n°${n}`)
  const start = Date.now()
  const s = await r.until(`Fenêtre du magasin (ou carte) montrée (n°${n})`, isShown, OPEN_TIMEOUT)
  if (!s) return null
  noteShown(r, s, n)
  return Date.now() - start
}

/** Échap, puis attente du hub seul. Si le panneau reste, on le signale et on le ferme par la commande (ménage). */
async function close(r, n) {
  r.escape(`Échap n°${n}`)
  const start = Date.now()
  const s = await r.until(`Panneau fermé et hub de retour (n°${n})`, (s) => !s.panneau.hub && s.hub?.aLaMain, CLOSE_TIMEOUT)
  if (!s) await r.closePanel()
  r.step(`Panneau fermé n°${n}`)
  return Date.now() - start
}

/**
 * Ce que l'espion a vu d'un cycle « Installer → Échap » : les fenêtres d'autres programmes posées au-dessus du hub.
 *  - avant que le panneau la montre : aucune (elle se prépare cachée) ;
 *  - pendant : une seule à la fois, et aucune si c'est la carte de Gamer Room qui la remplace ;
 *  - après la fermeture : plus aucune, et c'est Gamer Room qui a la main.
 */
export function checkCycle(r, seen, n, next) {
  const long = (entries, min) => entries.filter((e) => e.fin - e.t >= min)
  const list = (entries) => [...new Set(entries.flatMap((e) => e.fenetres.map(describe)))].join(', ')
  const shownAt = r.has(`Fenêtre montrée n°${n}`) ? r.timeOf(`Fenêtre montrée n°${n}`) : null
  const closedAt = r.has(`Panneau fermé n°${n}`) ? r.timeOf(`Panneau fermé n°${n}`) : null
  const clickAt = r.timeOf(`Installer n°${n}`)

  if (shownAt) {
    const early = long(seen({ from: `Installer n°${n}` }).dessus.filter((e) => e.t < shownAt - 600 && e.fenetres.length), 50)
    if (early.length) {
      r.fail(`n°${n} : fenêtre posée par-dessus le hub AVANT d'être montrée dans le panneau, ${((early[0].t - clickAt) / 1000).toFixed(2)} s après « Installer » : ${list(early)}`)
    }
    const during = seen({ from: `Fenêtre montrée n°${n}`, to: `Échap n°${n}` }).dessus
    const card = r.has(`Carte de Gamer Room n°${n}`)
    const behindCard = card ? long(during.filter((e) => e.fenetres.length), 50) : []
    if (behindCard.length) {
      r.fail(`n°${n} : fenêtre du magasin visible alors que la carte de Gamer Room la remplace, pendant ${(behindCard.reduce((sum, e) => sum + e.fin - e.t, 0) / 1000).toFixed(2)} s : ${list(behindCard)}`)
    }
    const several = long(during.filter((e) => e.fenetres.length > 1), 100)
    if (several.length) {
      const total = several.reduce((sum, e) => sum + e.fin - e.t, 0)
      r.fail(`n°${n} : plusieurs fenêtres d'un autre programme en même temps devant le hub pendant ${(total / 1000).toFixed(2)} s : ${list(several)}`)
    }
    const windows = new Map(during.flatMap((e) => e.fenetres.map((w) => [w.h, w])))
    if (windows.size > 1) r.warn(`n°${n} : ${windows.size} fenêtres différentes se sont succédé dans le panneau : ${[...windows.values()].map(describe).join(', ')}`)
    const sizes = new Set(during.flatMap((e) => e.fenetres.map(sizeOf)))
    if (sizes.size > 2) r.warn(`n°${n} : la fenêtre du panneau a changé ${sizes.size - 1} fois de taille (${[...sizes].join(' → ')})`)
    const empty = long(during.filter((e) => e.fenetres.length === 0 && e.t > shownAt + 400), 250)
    if (empty.length && !card) r.warn(`n°${n} : panneau ouvert sans fenêtre dedans pendant ${((empty[0].fin - empty[0].t) / 1000).toFixed(2)} s`)
  }
  if (closedAt) {
    const after = seen({ from: `Panneau fermé n°${n}`, to: next, after: 500 })
    const left = long(after.dessus.filter((e) => e.fenetres.length), 50)
    if (left.length) {
      r.fail(`n°${n} : fenêtre d'un autre programme devant le hub APRÈS la fermeture du panneau, pendant ${(left.reduce((sum, e) => sum + e.fin - e.t, 0) / 1000).toFixed(2)} s : ${list(left)}`)
    }
    // Le clavier (la « main ») : à Gamer Room. Un autre programme qui la garde, même invisible, reçoit les touches du
    // joueur à sa place (Entrée dans le hub = Entrée dans la boîte du magasin).
    const hands = after.main
    hands.forEach((w, i) => {
      const until = hands[i + 1]?.t
      const time = until === undefined ? null : until - w.t
      // (Jusqu'à 2,5 s : Epic doit avoir le clavier pour que Gamer Room clique sur son « Annuler », voir
      //  cancelEpicDialogs dans launcherEmbed.ts. Avant la correction, ça durait 8 s.)
      if (/^(electron|gamer room)/i.test(w.exe ?? '') || (time !== null && time < 2_500)) return
      r.fail(`n°${n} : après la fermeture du panneau, le clavier est resté ${time === null ? "jusqu'à la suite" : (time / 1000).toFixed(1) + ' s'} à ${w.exe} « ${w.titre} » (les touches du joueur ne vont plus au hub)`)
    })
  }
}

/** La taille de la fenêtre montrée à chaque cycle (la dernière vue avant Échap). */
function shownSize(r, seen, n) {
  if (!r.has(`Fenêtre montrée n°${n}`)) return null
  const during = seen({ from: `Fenêtre montrée n°${n}`, to: `Échap n°${n}` }).dessus
  const last = during.findLast((e) => e.fenetres.length)
  return last ? sizeOf(last.fenetres[0]) : null
}

/** Les scénarios pour ce jeu pas installé. `times` : combien de fois on répète chaque geste. */
export function installScenarios(game, { times = 3, cancelAt = null, maxClicks = 1 } = {}) {
  const base = { game: { id: game.id, name: game.name } }
  const cycles = Array.from({ length: times }, (_, i) => i + 1)
  return [
    {
      ...base,
      name: 'installer-ouvrir-fermer',
      title: `${game.name} : « Installer », regarder la fenêtre 5 s, Échap (${times} fois de suite)`,
      async run(r) {
        const delays = []
        for (const n of cycles) {
          const ms = await open(r, n)
          if (ms !== null) delays.push(ms)
          await r.sleep(n === 1 ? 2_500 : 5_000)
          if (n === 1) {
            r.photo('fenetre-dans-le-panneau')
            await r.sleep(2_500)
          }
          const closing = await close(r, n)
          r.step(`n°${n} : ouverte en ${ms === null ? '?' : (ms / 1000).toFixed(1)} s, fermée en ${(closing / 1000).toFixed(1)} s`)
          await r.sleep(6_000)
        }
        // Régulier ? (la première ouverture compte à part : le magasin devait peut-être démarrer)
        const later = delays.slice(1)
        if (later.length > 1 && Math.max(...later) - Math.min(...later) > 3_000) {
          r.warn(`Ouvertures pas régulières : ${delays.map((d) => (d / 1000).toFixed(1) + ' s').join(', ')}`)
        }
        r.afterwards((seen) => {
          cycles.forEach((n) => checkCycle(r, seen, n, n < times ? `Installer n°${n + 1}` : undefined))
          const sizes = cycles.map((n) => shownSize(r, seen, n))
          if (new Set(sizes.filter(Boolean)).size > 1) r.warn(`La fenêtre n'a pas la même taille à chaque fois : ${sizes.join(', ')}`)
          else r.step(sizes[0] ? `Taille de la fenêtre montrée : ${sizes[0]} (pareil à chaque fois)` : 'Carte de Gamer Room : aucune fenêtre du magasin à mesurer')
        })
      }
    },
    {
      ...base,
      name: 'installer-fermer-avant-la-fenetre',
      title: `${game.name} : « Installer », puis Échap 0,5 s après, avant que la fenêtre arrive (${times} fois)`,
      async run(r) {
        for (const n of cycles) {
          await r.install(`Installer n°${n}`)
          await r.sleep(500)
          await close(r, n)
          // La fenêtre du magasin arrive peut-être quand même, après coup : elle ne doit jamais se voir
          await r.sleep(12_000)
        }
        r.afterwards((seen) => cycles.forEach((n) => checkCycle(r, seen, n, n < times ? `Installer n°${n + 1}` : undefined)))
      }
    },
    {
      ...base,
      name: 'installer-fermer-a-l-arrivee',
      title: `${game.name} : Échap à l'instant où la fenêtre arrive dans le panneau (${times} fois)`,
      async run(r) {
        for (const n of cycles) {
          if ((await open(r, n)) === null) continue
          await close(r, n)
          await r.sleep(8_000)
        }
        r.afterwards((seen) => cycles.forEach((n) => checkCycle(r, seen, n, n < times ? `Installer n°${n + 1}` : undefined)))
      }
    },
    {
      ...base,
      name: 'installer-rouvrir-aussitot',
      title: `${game.name} : Échap puis « Installer » aussitôt, ${times} fois, sans laisser le temps de souffler`,
      async run(r) {
        for (const n of cycles) {
          if ((await open(r, n)) === null) continue
          await r.sleep(1_500)
          await close(r, n)
          await r.sleep(150)
        }
        await r.sleep(10_000)
        r.afterwards((seen) => cycles.forEach((n) => checkCycle(r, seen, n, n < times ? `Installer n°${n + 1}` : undefined)))
      }
    },
    {
      ...base,
      // (À la demande, avec --annuler=x,y : où est le bouton « Annuler » du magasin dans la fenêtre montrée, en part
      //  de sa largeur et de sa hauteur. Sert à savoir si le magasin obéit encore à un clic NORMAL sur « Annuler ».
      //  ⚠️ Jamais les coordonnées d'un bouton « Installer ».)
      onRequest: true,
      name: 'installer-annuler-a-la-main',
      title: `${game.name} : « Installer », puis un clic normal sur « Annuler » du magasin, panneau ouvert`,
      async run(r) {
        if (!cancelAt) return r.fail('Il faut --annuler=x,y (place du bouton « Annuler » dans la fenêtre montrée)')
        if ((await open(r, 1)) === null) return
        await r.sleep(2_500)
        r.photo('avant-le-clic')
        const { place } = (await r.state()).panneau
        if (!place) return r.fail('Panneau ouvert sans fenêtre dedans')
        // La boîte est-elle encore là ? Sa bande blanche, à gauche (jamais de clic sans elle : derrière la boîte,
        // il y a la page du magasin, avec ses propres boutons).
        const boxThere = () => r.pixelAt(place[0] + 0.15 * (place[2] - place[0]), place[1] + 0.6 * (place[3] - place[1])).every((c) => c > 245)
        let clicks = 0
        while (clicks < maxClicks && boxThere()) {
          r.clickScreen(place[0] + cancelAt.x * (place[2] - place[0]), place[1] + cancelAt.y * (place[3] - place[1]))
          clicks++
          await r.sleep(1_200)
        }
        r.step(`${clicks} clic(s) sur « Annuler » : la boîte est ${boxThere() ? 'ENCORE là' : 'partie'}`)
        await r.sleep(1_500)
        r.photo('apres-le-clic')
        const after = (await r.state()).panneau
        r.step(`Après le clic : panneau ${after.hub ? 'encore ouvert' : 'fermé'}${after.fenetre ? `, fenêtre « ${after.fenetre} »` : ''}`)
        if (after.hub) await close(r, 1)
        await r.sleep(10_000)
      }
    },
    {
      ...base,
      name: 'installer-deux-appuis',
      title: `${game.name} : deux appuis sur « Installer » coup sur coup, puis Échap`,
      async run(r) {
        await r.install('Installer n°1')
        await r.sleep(250)
        await r.install('Deuxième appui')
        const s = await r.until('Fenêtre du magasin (ou carte) montrée', isShown, OPEN_TIMEOUT)
        if (s) noteShown(r, s, 1)
        await r.sleep(4_000)
        await close(r, 1)
        await r.sleep(12_000)
        r.afterwards((seen) => checkCycle(r, seen, 1))
      }
    }
  ]
}
