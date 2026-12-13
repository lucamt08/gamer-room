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
  await r.sleep(1_200) // (un choix fait juste après l'ouverture est ignoré, exprès)
  await r.overlayChoice('quit')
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

/** Après le scénario : le faux jeu n'a jamais ouvert sa fenêtre (d'après son propre journal). */
const windowNeverOpened = (r) => {
  const opened = r.journal().filter((e) => /^fenetre-visible/.test(e.what))
  r.expect(opened.length === 0, `Le jeu a quand même ouvert sa fenêtre (${opened.map((e) => e.exe).join(', ')})`)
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
      await r.sleep(11_000) // (sans annulation, la fenêtre du jeu serait arrivée 9 s après le lancement)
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
      await r.sleep(12_000)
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
      await r.sleep(12_000)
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
      await r.sleep(14_000) // (le magasin démarre le jeu 12 s après l'ordre)
      windowNeverOpened(r)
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
      await r.launch('normal')
      await r.sleep(120)
      await r.launch('normal')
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
  // Jeu en plein écran EXCLUSIF (fenêtre « toujours au-dessus », comme Divinity: Original Sin 2) : figé trop tôt par
  // Gamer Room, il restait PAR-DESSUS le hub (image figée sur tout l'écran, plus rien d'accessible, PC à redémarrer).
  // Le « têtu » ne range jamais sa fenêtre : c'est le hub qui doit passer au-dessus.
  ...['exclusif', 'exclusif-tetu'].map((id) => ({
    name: `bouton-court-jeu-${id}`,
    title: `En jeu (${id === 'exclusif' ? 'plein écran exclusif' : 'exclusif qui ne se range jamais'}) : appui court, le hub doit être DEVANT le jeu, puis reprise`,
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
  {
    name: 'menu-en-jeu-jeu-exclusif',
    title: 'En jeu (plein écran exclusif) : ouvrir le menu (appui long), le refermer, le jeu reprend la main',
    async run(r) {
      await r.launch('exclusif')
      if (!(await inGame(r))) return
      await r.sleep(2_500)
      await r.longPress()
      await r.until('Menu en jeu ouvert', (s) => s.menuEnJeu, 8_000)
      await r.sleep(2_500)
      await r.overlayChoice('resume')
      await r.until('Menu en jeu fermé', (s) => !s.menuEnJeu, 8_000)
      await r.sleep(1_500)
      const focus = r.journal().filter((e) => e.what === 'a-la-main')
      r.expect(focus.at(-1)?.t > r.timeOf('Menu en jeu : resume'), 'Après la fermeture du menu, le jeu n’a pas repris la main')
      await quitFromMenu(r)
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
      const focus = r.journal().filter((e) => e.what === 'a-la-main')
      r.expect(focus.at(-1)?.t > r.timeOf('Menu en jeu : resume'), 'Après la fermeture du menu, le jeu n’a pas repris la main')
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
  }
]
