// Scénarios du robot testeur avec un VRAI jeu de la bibliothèque du joueur (Steam, Epic, launcher d'éditeur…).
//
// Les faux jeux (scenarios.mjs) imitent le principe de chaque situation ; ici on vérifie que ça tient avec les vrais
// programmes : Steam qui démarre le jeu quand il veut, un anti-triche, le launcher de l'éditeur qui s'ouvre…
// Les règles communes restent les mêmes (jamais le bureau, jamais la barre des tâches, le hub revient, plus aucun
// programme du jeu à la fin). Le robot ne sait pas « voir » un vrai jeu à sa couleur : il se fie à l'état de
// l'appli, aux programmes du dossier du jeu (prise de test), et à la fenêtre qui a la main (espion).
//
//   scripts\robot\lancer-appli.cmd vrais                       (onglet Terminal : la vraie bibliothèque)
//   node scripts/robot/robot.mjs vrais "elden ring"            (tous les scénarios, avec ce jeu)
//   node scripts/robot/robot.mjs vrais "divinity" annuler      (seulement ceux dont le nom contient « annuler »)
//   … --oublier       avant chaque scénario, le jeu redevient « jamais lancé » (launcher de l'éditeur compris)
//   … --magasin-ferme  Steam est fermé (proprement : steam.exe -shutdown) avant chaque scénario : il démarre avec le jeu
//   … --jouer=x,y     où est le bouton « Jouer » DANS la fenêtre du launcher montrée dans le panneau, en parts de
//                     sa largeur et de sa hauteur (ex. --jouer=0.36,0.84 pour le launcher de Larian)
//
// ⚠️ Ces scénarios lancent et ferment VRAIMENT le jeu, plusieurs fois : ne pas les lancer pendant une partie.

/** Un vrai jeu peut mettre longtemps à ouvrir sa fenêtre (Steam, anti-triche, premier démarrage). */
const GAME_TIMEOUT = 240_000

export async function loadingScreen(r) {
  return r.until('Écran de chargement', (s) => s.rideau.couvre && !s.hub?.visible, 25_000)
}

/**
 * Attend que le jeu soit à l'écran (trouvé par Gamer Room, rideau levé, hub caché). Si le launcher de l'éditeur
 * est montré dans le panneau entre-temps, on le photographie et on clique sur son « Jouer » (`play`).
 */
async function inGame(r, play) {
  const start = Date.now()
  let launcherSeen = false
  while (Date.now() - start < GAME_TIMEOUT) {
    const s = await r.state()
    if (s.enJeu && !s.rideau.couvre && !s.hub?.visible) {
      r.step('Jeu à l’écran')
      return true
    }
    if (!s.lancement) {
      r.fail('Le lancement s’est arrêté tout seul avant que le jeu arrive')
      return false
    }
    if (s.panneau.rideau && !launcherSeen) {
      launcherSeen = true
      r.step('Launcher montré dans le panneau')
      await r.sleep(2_500)
      r.photo('launcher-dans-le-panneau')
      // `play` : la place du bouton « Jouer » DANS la fenêtre montrée (0,36 = à 36 % de sa largeur…), pour ne pas
      // dépendre de l'endroit où le panneau la pose
      const { place, fenetre } = (await r.state()).panneau
      r.step(`Fenêtre du panneau : « ${fenetre} » ${place ? `${place[2] - place[0]} × ${place[3] - place[1]}` : ''}`)
      if (play && place) r.clickScreen(place[0] + play.x * (place[2] - place[0]), place[1] + play.y * (place[3] - place[1]))
      else if (play) r.fail('Panneau ouvert sans fenêtre dedans : impossible de cliquer sur « Jouer »')
      else {
        // Personne pour cliquer sur « Jouer » : on s'arrête là (la photo dit où est le bouton, pour --jouer=x,y)
        r.fail('Launcher montré dans le panneau, mais pas de --jouer=x,y : voir launcher-dans-le-panneau.jpg')
        await r.cancel()
        return false
      }
    }
    await r.sleep(300)
  }
  r.fail(`Le jeu n'est jamais arrivé à l'écran en ${GAME_TIMEOUT / 1000} s`)
  r.photo('jeu-jamais-arrive')
  // Le joueur, lui, finirait par annuler : on ne laisse pas l'écran de chargement au scénario suivant
  if ((await r.state()).lancement) {
    await r.cancel()
    await r.untilHubBack()
  }
  return false
}

export async function quitFromMenu(r) {
  await r.longPress()
  await r.until('Menu en jeu ouvert', (s) => s.menuEnJeu, 10_000)
  await r.sleep(1_200) // (un choix fait juste après l'ouverture est ignoré, exprès)
  await r.overlayChoice('quit')
}

/**
 * Après une annulation, pendant `ms` : le hub reste seul à l'écran, avec la main, et le jeu ne revient pas. Les
 * programmes du jeu aperçus (le magasin les démarre parfois quand même, la garde les ferme) sont notés.
 */
export async function staysCancelled(r, ms) {
  if (!(await r.untilHubBack(45_000))) return
  r.step('Hub revenu')
  const start = Date.now()
  const noted = new Set()
  let lost = false
  let badSince = 0
  while (Date.now() - start < ms) {
    const s = await r.state()
    // (Une fenêtre du magasin, ouverte DERRIÈRE le hub, lui prend la main un instant : il la reprend aussitôt.
    //  Ce qui compte : qu'il ne la perde pas pour de bon, et qu'on ne voie rien d'autre que lui — voir plus bas.)
    const bad = s.lancement || !s.hub?.visible || !s.hub.aLaMain
    if (!bad) badSince = 0
    else if (!badSince) badSince = Date.now()
    if (!lost && bad && (s.lancement || !s.hub?.visible || Date.now() - badSince > 1_500)) {
      lost = true
      r.fail(`Le hub n'est plus seul à l'écran ${((Date.now() - start) / 1000).toFixed(0)} s après son retour (${JSON.stringify(s)})`)
      r.photo('apres-annulation')
    }
    for (const p of await r.gameProcesses()) {
      if (noted.has(p.pid)) continue
      noted.add(p.pid)
      r.step(`Programme du jeu démarré après l'annulation : ${p.nom}`)
    }
    await r.sleep(500)
  }
  // Ce que l'espion a vu après le retour du hub : aucune fenêtre d'un autre programme posée PAR-DESSUS lui (même
  // une fraction de seconde), et la main jamais laissée longtemps à une autre fenêtre
  r.afterwards((seen) => {
    const after = seen({ from: 'Hub revenu' })
    const shown = new Map()
    for (const e of after.dessus) for (const w of e.fenetres) shown.set(`${w.exe} « ${w.titre} »`, (shown.get(`${w.exe} « ${w.titre} »`) ?? 0) + e.fin - e.t)
    for (const [name, time] of shown) if (time >= 30) r.fail(`Fenêtre d'un autre programme vue par-dessus le hub après l'annulation, pendant ${(time / 1000).toFixed(2)} s : ${name}`)
    const hands = after.main
    hands.forEach((w, i) => {
      const until = hands[i + 1]?.t ?? Infinity
      if (/^(electron|gamer room)/i.test(w.exe ?? '') || until - w.t < 700) return
      r.fail(`Après l'annulation, la main est restée ${until === Infinity ? "jusqu'à la fin" : ((until - w.t) / 1000).toFixed(1) + ' s'} à : ${w.exe} « ${w.titre} »`)
    })
    const stolen = hands.filter((w) => !/^(electron|gamer room)/i.test(w.exe ?? '') && w.exe !== '(aucune)')
    if (stolen.length) r.warn(`Main prise un instant au hub (sans rien montrer) par : ${[...new Set(stolen.map((w) => `${w.exe} « ${w.titre} »`))].join(', ')}`)
  })
}

/**
 * Les scénarios pour ce jeu. `forget` : comme un premier lancement à chaque fois ; `play` : où est « Jouer » ;
 * `storeClosed` : le magasin (Steam) est fermé avant chaque scénario, il doit donc démarrer avec le jeu.
 */
export function realScenarios(game, { forget = false, play = null, storeClosed = false } = {}) {
  const base = { game: { id: game.id, name: game.name }, forget, closeStore: storeClosed && game.launchKind === 'steam' ? game.exePath : null }
  return [
    {
      ...base,
      name: 'vrai-annuler-vite',
      title: `${game.name} : annuler 1,5 s après l'arrivée de l'écran de chargement`,
      async run(r) {
        await r.launchReal()
        if (!(await loadingScreen(r))) return
        await r.sleep(1_500)
        await r.cancel()
        await staysCancelled(r, 75_000)
      }
    },
    {
      ...base,
      name: 'vrai-annuler-apres-8s',
      title: `${game.name} : annuler après 8 s (le magasin, l'anti-triche ou le launcher ont démarré)`,
      async run(r) {
        await r.launchReal()
        if (!(await loadingScreen(r))) return
        await r.sleep(8_000)
        r.photo('avant-annulation')
        await r.cancel()
        await staysCancelled(r, 75_000)
      }
    },
    {
      ...base,
      name: 'vrai-annuler-quand-le-jeu-demarre',
      title: `${game.name} : annuler 2,5 s après le démarrage de son premier programme`,
      async run(r) {
        await r.launchReal()
        if (!(await loadingScreen(r))) return
        const start = Date.now()
        while (Date.now() - start < 120_000 && (await r.gameProcesses()).length === 0) await r.sleep(250)
        r.step('Un programme du jeu a démarré')
        await r.sleep(2_500)
        await r.cancel()
        await staysCancelled(r, 75_000)
      }
    },
    {
      ...base,
      name: 'vrai-lancer-puis-quitter',
      title: `${game.name} : lancer, attendre le jeu, quitter par le menu en jeu`,
      async run(r) {
        await r.launchReal()
        if (!(await inGame(r, play))) return
        await r.sleep(12_000)
        r.photo('en-jeu')
        await quitFromMenu(r)
        // Le jeu demande peut-être confirmation : Gamer Room le remet devant ; on redemande alors « Quitter »
        const back = await r.until('Retour au hub (ou jeu remis devant)', (s) => !s.lancement || (s.enJeu && !s.rideau.couvre), 40_000)
        if (back?.lancement) {
          r.step('Le jeu ne s’est pas fermé : remis devant')
          await r.sleep(2_000)
          r.photo('jeu-remis-devant')
          await quitFromMenu(r)
        }
      }
    },
    {
      ...base,
      name: 'vrai-hub-reprendre-forcer',
      title: `${game.name} : en jeu, appui court (hub), « Reprendre », puis fermeture forcée`,
      async run(r) {
        await r.launchReal()
        if (!(await inGame(r, play))) return
        await r.sleep(8_000)
        await r.shortPress()
        await r.until('Hub affiché pendant la partie', (s) => s.hub?.visible && s.hub.aLaMain && !s.rideau.couvre, 20_000)
        r.step('Hub à l’écran')
        await r.sleep(2_000)
        r.photo('hub-pendant-la-partie')
        await r.sleep(2_000)
        await r.resume()
        await r.until('Jeu de retour à l’écran', (s) => s.enJeu && !s.hub?.visible && !s.rideau.couvre, 30_000)
        await r.sleep(5_000)
        await r.kill()
        // Le hub « ouvert et avec la main » ne suffit pas : la fenêtre du jeu (plein écran exclusif, « toujours
        // au-dessus ») peut être restée PAR-DESSUS lui. Divinity: Original Sin 2, figé trop tôt : image figée du
        // jeu sur tout l'écran, hub derrière, PC à redémarrer. On regarde donc l'ordre des fenêtres.
        r.afterwards((seen) => {
          const onHub = seen({ from: 'Hub à l’écran', to: '« Reprendre', after: 1_200 })
          const shown = new Map()
          for (const e of onHub.dessus) for (const w of e.fenetres) shown.set(`${w.exe} « ${w.titre} »`, (shown.get(`${w.exe} « ${w.titre} »`) ?? 0) + e.fin - e.t)
          for (const [name, time] of shown) if (time >= 300) r.fail(`Fenêtre restée PAR-DESSUS le hub ouvert pendant la partie, ${(time / 1000).toFixed(1)} s : ${name}`)
        })
      }
    },
    {
      ...base,
      // (À la demande : les jeux qui se réduisent en perdant la main, comme Baldur's Gate 3 en plein écran exclusif. Le menu s'ouvrait
      //  sans que personne le voie, et le retour au jeu laissait un écran noir. Rien n'est touché dans le jeu.)
      onRequest: true,
      name: 'vrai-menu-et-hub',
      title: `${game.name} : menu de l’appui long, puis hub (appui court), et retour au jeu à chaque fois`,
      async run(r) {
        const backOnScreen = async (when) => {
          await r.sleep(4_000)
          r.photo(when)
          const windows = await r.gameWindows()
          r.expect(windows.some((w) => w.devant), `${when} : ${windows.length ? 'le jeu est resté derrière Gamer Room' : 'la fenêtre du jeu est réduite, il ne reste que du noir'}`)
        }
        await r.launchReal()
        if (!(await inGame(r, play))) return
        await r.sleep(20_000) // (ses logos, puis son menu principal)
        r.photo('en-jeu')
        await r.longPress()
        await r.until('Menu en jeu prêt', (s) => s.menuPret, 10_000)
        await r.sleep(1_000)
        r.photo('menu-en-jeu')
        await r.overlayChoice('resume')
        await r.until('Menu en jeu fermé', (s) => !s.menuEnJeu, 10_000)
        await backOnScreen('apres-le-menu')

        await r.shortPress()
        await r.until('Hub affiché pendant la partie', (s) => s.hub?.visible && s.hub.aLaMain && !s.rideau.couvre, 20_000)
        r.step('Hub à l’écran')
        await r.sleep(2_500)
        r.photo('hub-pendant-la-partie')
        await r.resume()
        await r.until('Jeu de retour à l’écran', (s) => s.enJeu && !s.hub?.visible && !s.rideau.couvre, 30_000)
        await backOnScreen('apres-le-hub')
        await quitFromMenu(r)
      }
    },
    {
      ...base,
      // (À la demande : un jeu qui demande ses réglages avant de démarrer, démo d'Attack on Titan 2. Il doit passer par son launcher :
      //  « Lancer le jeu directement » éteint. Le robot ne choisit et ne valide RIEN.)
      onRequest: true,
      name: 'vrai-reglages',
      title: `${game.name} : sa fenêtre de réglages. Une liste ouverte reste ouverte, Échap la referme, un 2e Échap renonce au jeu`,
      async run(r) {
        const shown = (s) => s.panneau.rideau && s.panneau.montree
        await r.launchReal()
        if (!(await loadingScreen(r))) return
        // Elle doit être proposée toute seule. Sinon, comme le joueur : « Afficher le launcher », une fois
        for (let waited = 0; waited < 30_000 && !shown(await r.state()); waited += 300) await r.sleep(300)
        if (!shown(await r.state())) {
          r.warn('Fenêtre de réglages pas montrée toute seule en 30 s : « Afficher le launcher »')
          const curtain = await r.page('curtain')
          await curtain.click(`[...document.querySelectorAll('button')].find((b) => b.textContent.includes('Afficher le launcher'))`)
        }
        if (!(await r.until('Fenêtre de réglages montrée', shown, 30_000))) return r.cancel()
        r.step(`Fenêtre montrée : « ${(await r.state()).panneau.fenetre} »`)
        await r.sleep(2_500)
        r.photo('reglages')
        const list = (await r.panelElements()).find((e) => e.liste)
        if (!list) {
          r.fail('Aucune liste déroulante trouvée dans cette fenêtre')
          return r.cancel()
        }
        r.clickScreen(list.x, list.y)
        await r.until('Liste ouverte', (s) => s.panneau.liste, 3_000)
        await r.sleep(2_000)
        r.photo('liste-ouverte')
        r.expect((await r.state()).panneau.liste, 'La liste s’est refermée toute seule')
        r.escape('Échap : refermer la liste')
        await r.sleep(1_500)
        const after = (await r.state()).panneau
        r.expect(!after.liste, 'Échap n’a pas refermé la liste')
        r.expect(after.montree, 'Échap a fermé toute la fenêtre au lieu de la liste')
        r.escape('Échap : renoncer au jeu')
        await staysCancelled(r, 12_000)
      }
    },
    {
      ...base,
      // (À la demande seulement : pour un jeu qui ne démarre pas parce que son magasin attend le joueur, compte
      //  déconnecté par exemple. Le robot regarde la fenêtre du magasin dans le panneau, sans y cliquer.)
      onRequest: true,
      name: 'vrai-afficher-le-launcher',
      title: `${game.name} : le jeu ne démarre pas, « Afficher le launcher », regarder, Échap, annuler (2 fois)`,
      async run(r) {
        await r.launchReal()
        if (!(await loadingScreen(r))) return
        for (const n of [1, 2]) {
          await r.sleep(n === 1 ? 9_000 : 2_000)
          const curtain = await r.page('curtain')
          const clicked = await curtain.click(`[...document.querySelectorAll('button')].find((b) => b.textContent.includes('Afficher le launcher'))`)
          if (!clicked) return r.fail('Pas de bouton « Afficher le launcher » sur l’écran de chargement')
          r.step(`Afficher le launcher n°${n}`)
          const s = await r.until(`Fenêtre du magasin montrée (n°${n})`, (s) => s.panneau.rideau && s.panneau.montree, 30_000)
          if (!s) break
          r.step(`Fenêtre montrée n°${n} : « ${s.panneau.fenetre} » ${s.panneau.place ? `${s.panneau.place[2] - s.panneau.place[0]} × ${s.panneau.place[3] - s.panneau.place[1]}` : ''}`)
          await r.sleep(3_000)
          r.photo(`launcher-dans-le-panneau-${n}`)
          r.escape(`Échap n°${n}`)
          if (!(await r.until(`Panneau fermé (n°${n})`, (s) => !s.panneau.rideau, 10_000))) break
          r.step(`Panneau fermé n°${n}`)
        }
        await r.sleep(1_500)
        await r.cancel()
        await staysCancelled(r, 30_000)
      }
    }
  ]
}
