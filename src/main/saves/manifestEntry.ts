// Ce que Gamer Room garde de la liste de Ludusavi pour UN jeu (lu par manifestWorker.ts, utilisé par savePaths.ts).
// La liste complète (≈ 18 Mo, des dizaines de milliers de jeux) n'est jamais gardée en mémoire : seulement les jeux
// de la bibliothèque.

/** Une condition de la liste : ce chemin ne compte que sur ce système et / ou pour ce magasin. */
export interface ManifestWhen {
  os?: string // 'windows', 'linux', 'mac', 'dos'
  store?: string // 'steam', 'epic', 'gog', 'uplay', 'origin', 'microsoft'…
}

/** Un chemin de la liste, ex. "<winAppData>/EldenRing" avec ses étiquettes ('save', 'config'). */
export interface ManifestPath {
  path: string
  tags: string[]
  /** Vide = toujours. Sinon il suffit qu'UNE condition soit vraie. */
  when: ManifestWhen[]
}

export interface ManifestGame {
  /** Nom du jeu dans la liste de Ludusavi. */
  title: string
  files: ManifestPath[]
  /** Noms de son dossier d'installation (ce que remplace <game>). */
  installDirs: string[]
  /** Magasins qui gardent aussi ses sauvegardes en ligne : 'steam', 'epic', 'gog', 'uplay', 'origin'. */
  cloud: string[]
}

/** Un jeu de la bibliothèque à chercher dans la liste. */
export interface ManifestQuery {
  gameId: string
  name: string
  steamAppId: number | null
  /** Numéro GOG (jeux GOG : storeId). */
  gogId: number | null
}
