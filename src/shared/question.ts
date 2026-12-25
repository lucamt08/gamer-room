// Une petite question d'un magasin (« Ta manette n'est pas compatible… OK », « Quelle version lancer ? »), posée par Gamer Room à
// la place de la fenêtre du magasin : ce que montre la carte (components/QuestionCard.tsx), et la réponse du joueur
// (main/questionCard/). Partagé par le main et l'interface.

/** Un choix parmi plusieurs, ou une case à cocher. */
export interface QuestionOption {
  label: string
  checked: boolean
}

export interface QuestionButton {
  label: string
  /** C'est « Annuler » : jamais choisi d'office, et toujours le dernier */
  cancels: boolean
}

export interface QuestionCard {
  /** Son numéro : une autre question a un autre numéro */
  id: number
  /** 'open' : elle attend le joueur ; 'sending' : il a répondu, le magasin s'exécute */
  status: 'open' | 'sending'
  /** Qui demande : le magasin (« Steam »), sinon le jeu ou le programme */
  from: string
  /** null : elle n'a pas de titre à elle */
  title: string | null
  lines: string[]
  /** Un seul à choisir (« DirectX 11 », « DirectX 12 ») */
  choices: QuestionOption[]
  /** À cocher ou non (« Ne plus afficher ce message ») */
  checks: QuestionOption[]
  /** Écrit sous les choix, en plus petit */
  notes: string[]
  buttons: QuestionButton[]
}

/** La réponse du joueur : le bouton (son rang), le choix (son rang, null s'il n'y en a pas), et l'état voulu de chaque case. */
export interface QuestionAnswer {
  id: number
  button: number
  choice: number | null
  checks: boolean[]
}

/** Ce qui arrive de l'interface est-il bien une réponse ? */
export function isQuestionAnswer(value: unknown): value is QuestionAnswer {
  if (!value || typeof value !== 'object') return false
  const { id, button, choice, checks } = value as Partial<QuestionAnswer>
  const whole = (n: unknown): boolean => Number.isInteger(n) && (n as number) >= 0
  return whole(id) && whole(button) && (choice === null || whole(choice)) && Array.isArray(checks) && checks.every((on) => typeof on === 'boolean')
}
