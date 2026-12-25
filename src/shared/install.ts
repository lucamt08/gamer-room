// Installer un jeu : ce que montre la carte « Installer » de Gamer Room (components/InstallCard.tsx), et ce que le joueur y
// change (main/installCard/). Partagé par le main et l'interface.
//
// La carte est un MIROIR de la boîte du magasin : elle ne montre que ce que cette boîte dit, et chaque choix du joueur y est fait
// tout de suite. (Avant, elle montrait ses propres valeurs en attendant la boîte, et n'y recopiait tout qu'à la fin : on croyait
// que cliquer sur un disque ne faisait rien.)

/** Un disque où installer le jeu. */
export interface InstallPlace {
  /** « C: » */
  id: string
  /** Son nom (« Disque local »), ou null */
  name: string | null
  /** Place libre (octets), ou null si on ne sait pas */
  freeBytes: number | null
}

/** Un choix à cocher. `label` : écrit par le magasin (seulement pour un choix que Gamer Room ne connaît pas). */
export interface InstallOption {
  id: string
  label: string | null
  checked: boolean
}

/** Ce que montre la carte « Installer ». */
export interface InstallCard {
  /**
   * 'waiting' : le magasin n'a pas encore ouvert sa boîte, il n'y a donc rien à montrer ; 'ready' : elle est ouverte, cachée derrière
   * Gamer Room, et voilà ce qu'elle dit ; 'sending' : le joueur a validé, le magasin s'exécute.
   */
  status: 'waiting' | 'ready' | 'sending'
  /** En attendant : les lignes et les cases qui vont sûrement venir. Leur place est gardée, la carte ne change pas de taille */
  expected: { places: number; options: string[] }
  places: InstallPlace[]
  /** Le disque choisi (InstallPlace.id), ou null : on ne le sait pas encore */
  place: string | null
  /** Le dossier, écrit comme le magasin l'écrit (tous, sauf Steam : il ne demande qu'un disque), sinon null */
  folder: string | null
  /** N'importe quel dossier peut être choisi (Epic, Riot, Battle.net). Steam : seulement ses disques. */
  anyFolder: boolean
  options: InstallOption[]
  /** Ce qui est en train de changer chez le magasin : un disque (« D: »), le dossier (FOLDER), une case (InstallOption.id) */
  changing: string[]
  /** Le dernier choix que le magasin a refusé (pareil), ou null */
  refused: string | null
  /** Ce que le magasin tient à dire avant (Riot : son anti-triche s'installe avec le jeu). Ses mots, dans SA langue */
  notes: string[]
  /** Place prise sur le disque, et taille à télécharger quand le magasin la dit (octets) */
  diskBytes: number | null
  downloadBytes: number | null
}

/** Le dossier, dans InstallCard.changing et InstallCard.refused */
export const FOLDER = 'folder'

/** Un choix du joueur dans la carte : un disque, un dossier, ou une case. */
export type InstallChoice = { drive: string } | { folder: string } | { option: string; checked: boolean }

/** Un disque ou un dossier, dans le choix de dossier de Gamer Room (components/FolderPicker.tsx). */
export interface FolderEntry {
  name: string
  path: string
  /** Un disque : sa place libre (octets). Un dossier : null */
  freeBytes: number | null
}

export interface FolderListing {
  /** Le dossier ouvert, ou null : la liste des disques */
  path: string | null
  /** Le dossier du dessus, ou null (on est sur un disque : au-dessus, la liste des disques) */
  parent: string | null
  folders: FolderEntry[]
  /** Place libre là où on est (octets) */
  freeBytes: number | null
}

/** Le jeu tient-il sur ce disque ? (Oui tant qu'on ne sait pas : le magasin, lui, le vérifie.) */
export function fitsIn(place: InstallPlace | undefined, diskBytes: number | null): boolean {
  return !place || place.freeBytes === null || diskBytes === null || place.freeBytes > diskBytes
}
