// Un vrai jeu dans une démo filmée (demo.mjs) : attendre qu'il soit à l'écran, puis le fermer une fois le plan fini.
//
//   { "jeu": "attendre" }     après « Jouer » : attend que la fenêtre du jeu soit vraiment visible (2 min au plus, « max »)
// Le fermer n'est PAS une étape : demo.mjs le fait tout seul après le plan, réussi ou raté, pour ne jamais laisser un jeu
// ouvert derrière la suite du tournage.
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Un jeu qui vérifie ses fichiers ou se met à jour peut être long. */
const START_MAX = 120_000
/** Un gros jeu met parfois 45 s à se fermer (docs/fonctionnalites/rideau.md). */
const QUIT_MAX = 60_000

export const GAME_GESTURES = {
  jeu: async (player, step) => {
    if (step.jeu !== 'attendre') throw new Error('« jeu » ne connaît que « attendre »')
    await player.until(async () => {
      const state = await player.bridge('/etat')
      return state.enJeu && !state.rideau.couvre && !state.hub?.visible
    }, "Le jeu n'est pas arrivé à l'écran", step.max ?? START_MAX)
  }
}

/** Attend un état de l'appli, même après un Ctrl+C (`player.until`, lui, s'arrête aussitôt). null = trop long. */
async function waitState(player, check, max) {
  for (const end = Date.now() + max; Date.now() < end; await sleep(300)) {
    const state = await player.bridge('/etat')
    if (check(state)) return state
  }
  return null
}

/** Ferme le jeu en cours comme un joueur (menu en jeu, « Quitter le jeu »). Ne fait rien s'il n'y en a pas. */
export async function leaveGame(player) {
  const start = await player.bridge('/etat')
  if (!start.lancement) return
  const closed = (state) => !state.lancement && state.hub?.visible && !state.rideau.couvre
  if (!start.enJeu) {
    // (encore sur l'écran de chargement : c'est comme « Annuler »)
    await (await player.page()).eval('window.api.killGame()')
    if (await waitState(player, closed, QUIT_MAX)) return
  }
  // Deux fois au plus : un jeu qui demande « Voulez-vous vraiment quitter ? » est fermé de force à la 2e demande
  for (let i = 0; i < 2; i++) {
    await player.bridge('/bouton-long', 'POST')
    if (!(await waitState(player, (state) => state.menuPret, 10_000))) break
    await (await player.page('overlay')).eval("window.api.overlayAction('quit')")
    await sleep(1500) // (le temps que le rideau couvre l'écran)
    const state = await waitState(player, (now) => closed(now) || (now.enJeu && !now.rideau.couvre), QUIT_MAX)
    if (state && closed(state)) return
  }
  throw new Error("le jeu ne s'est pas fermé : le fermer à la main avant de continuer")
}
