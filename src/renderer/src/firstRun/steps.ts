// Les étapes du premier démarrage, dans l'ordre (la barre en haut de l'écran les montre). Maquette choisie par Isaac :
// maquettes/premier-demarrage. Avant elles, l'accueil (« Gamer Room… pour commencer ») ; après, « C'est prêt ».
// Ajouter une étape : son identifiant ici, puis son écran dans FirstRun.tsx.

export const FIRST_RUN_STEPS = [
  { id: 'account', label: 'Compte' },
  { id: 'pc', label: 'Ton PC' },
  { id: 'stores', label: 'Magasins' },
  { id: 'games', label: 'Jeux' },
  { id: 'style', label: 'Style' },
  { id: 'friends', label: 'Amis' }
] as const

export type FirstRunStepId = (typeof FIRST_RUN_STEPS)[number]['id']

/** Tous les écrans : l'accueil, les étapes, puis « C'est prêt ». */
export type FirstRunScreen = 'welcome' | FirstRunStepId | 'ready'

export const SCREENS: FirstRunScreen[] = ['welcome', ...FIRST_RUN_STEPS.map((s) => s.id), 'ready']

/** Un écran enregistré (firstRunStep des réglages) qui existe encore ; sinon l'accueil. */
export function screenOf(id: string): FirstRunScreen {
  return (SCREENS as string[]).includes(id) ? (id as FirstRunScreen) : 'welcome'
}
