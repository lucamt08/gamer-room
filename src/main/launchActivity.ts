// « Le lancement avance-t-il encore ? » : sert au filet de sécurité de l'écran de chargement.
//
// Gamer Room ne sait pas LIRE ce qu'affiche un launcher (ça dépend de la langue, et Steam / Epic sont des
// pages web) : impossible de reconnaître « c'est une fenêtre de connexion ». On regarde donc des signes de vie :
// un nouveau programme du lancement, une nouvelle fenêtre, un téléchargement qui avance…
// Si plus rien ne bouge pendant STUCK_DELAY alors que le jeu n'est pas là, c'est sûrement qu'une fenêtre
// attend le joueur : l'écran de chargement le dit et met « Afficher le launcher » en avant.
//
// Une fausse alerte ne coûte presque rien (juste un message, rien ne s'ouvre tout seul) : on peut être rapide.

/** Temps sans aucun signe de vie avant de penser que le lancement attend le joueur. */
export const STUCK_DELAY = 6_000

export class LaunchActivity {
  /** Signes de vie déjà vus (ex. « pid:1234 », « win:5678 », « dl:45 »). */
  private seen = new Set<string>()
  /** Heure du dernier signe de vie (à lire seulement : changé par note() et touch()). */
  lastActivityAt = Date.now()

  /** Note un signe de vie. Il ne compte que la première fois (un programme qui tourne déjà n'est pas nouveau). */
  note(key: string): void {
    if (this.seen.has(key)) return
    this.seen.add(key)
    this.lastActivityAt = Date.now()
  }

  /** Quelque chose avance en ce moment (le jeu charge, un téléchargement…) : le compteur repart de zéro. */
  touch(): void {
    this.lastActivityAt = Date.now()
  }

  /** Plus aucun signe de vie depuis STUCK_DELAY ? */
  isStuck(): boolean {
    return Date.now() - this.lastActivityAt >= STUCK_DELAY
  }
}
