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

/**
 * Le magasin (Epic, Battle.net, Riot) télécharge-t-il en ce moment ? Pendant un lancement, c'est sûrement
 * une mise à jour du jeu (ex. Overwatch : Battle.net le met à jour avant de le lancer). Steam, lui, dit où
 * il en est (pourcentage, voir steamInstalls.ts) ; les autres non : on regarde combien leur programme de
 * téléchargement écrit sur le disque (comme un gestionnaire des tâches), sans rien lire de ce qu'il écrit.
 * Un launcher qui démarre écrit aussi un peu (caches) : il faut écrire beaucoup, et longtemps.
 */
const DOWNLOAD_RATE = 1_000_000 // octets écrits par seconde au-dessus desquels « ça télécharge »
const DOWNLOAD_SAMPLE_MS = 3_000 // on mesure sur 3 s…
const DOWNLOAD_SAMPLES = 2 // …et il faut 2 mesures de suite au-dessus (6 s) pour y croire

export class StoreDownloadWatch {
  private since = 0
  private bytesAtStart = new Map<number, number>()
  private fastSamples = 0
  /** Le dernier avis : le magasin télécharge-t-il ? */
  downloading = false

  /**
   * `isDownloader` : ce programme (pid) est-il celui qui télécharge pour ce magasin ?
   * `writtenBytes` : octets écrits sur le disque par un programme depuis son démarrage (null si illisible).
   * À appeler régulièrement (toutes les secondes) ; renvoie le dernier avis.
   */
  check(pids: Iterable<number>, isDownloader: (pid: number) => boolean, writtenBytes: (pid: number) => number | null): boolean {
    const now = Date.now()
    if (this.since && now - this.since < DOWNLOAD_SAMPLE_MS) return this.downloading
    const current = new Map<number, number>()
    for (const pid of pids) {
      if (!isDownloader(pid)) continue
      const bytes = writtenBytes(pid)
      if (bytes !== null) current.set(pid, bytes)
    }
    if (this.since) {
      let written = 0
      for (const [pid, bytes] of current) {
        const before = this.bytesAtStart.get(pid)
        if (before !== undefined && bytes > before) written += bytes - before
      }
      const fast = (written * 1000) / (now - this.since) >= DOWNLOAD_RATE
      this.fastSamples = fast ? this.fastSamples + 1 : 0
      this.downloading = this.fastSamples >= DOWNLOAD_SAMPLES
    }
    this.since = now
    this.bytesAtStart = current
    return this.downloading
  }
}
