// Ce que Gamer Room lit dans la fenêtre d'un autre programme (uia.ts) : ses boîtes de dialogue, et leurs éléments dans l'ordre
// où on les voit. Des types seulement : partagés par le petit programme qui lit et par ceux qui comprennent.

export type WindowNodeKind =
  | 'button'
  | 'checkbox'
  | 'edit'
  | 'image'
  | 'link'
  | 'list'
  | 'progress'
  | 'radio'
  | 'text'
  | 'window'
  | 'other'

export interface WindowNode {
  /** Son numéro dans cette lecture (pour appuyer dessus ensuite) */
  id: number
  /** De combien de crans il est « dedans » (0 = la boîte elle-même) */
  depth: number
  kind: WindowNodeKind
  /** Son rôle dans la page (« dialog », « switch »…), le même dans toutes les langues ; vide s'il n'en a pas */
  role: string
  name: string
  /** Faux : grisé */
  enabled: boolean
  /** Case à cocher, interrupteur : coché ? Un choix parmi plusieurs (« radio ») : choisi ? */
  checked?: boolean
  /** Le nom que lui donne le code de la page ou du programme (« shortcut-checkbox »), le même dans toutes les langues */
  key?: string
  /** Ni un bouton ni un lien pour la page, mais on peut quand même cliquer dessus (chez Steam, « Jouer » est parfois un simple cadre) */
  clickable?: boolean
  /** Ce qui est écrit dans une zone EN LECTURE SEULE. Jamais une zone où l'on tape. */
  value?: string
  /** Une zone où l'on tape un mot de passe (ce qu'elle contient n'est jamais lu) */
  password?: boolean
  /** Un texte tel qu'il est écrit, espaces des bords et retours à la ligne compris : une phrase est souvent en plusieurs morceaux */
  raw?: string
  /** La bulle d'aide d'un bouton (chez Riot, le chemin complet d'un dossier dont le bouton n'écrit que le début et la fin) */
  help?: string
  /** Où il est à l'écran (pixels réels) ; null : nulle part */
  rect?: { left: number; top: number; right: number; bottom: number } | null
}

/** Éléments lus au plus dans une boîte. Une boîte coupée là n'est jamais comprise : il en manque un bout. */
export const MAX_NODES = 250

/**
 * Quelles boîtes de dialogue lire :
 *  - `blocking` : seulement celles qui bloquent le reste de la fenêtre. Pour Epic : sa liste d'amis se présente aussi comme une
 *    « boîte », et elle ne nous regarde pas ;
 *  - `any` : toutes (Steam ne dit pas lesquelles bloquent) ;
 *  - `window` : la fenêtre ENTIÈRE. Seulement une petite fenêtre à part, qui n'est elle-même qu'une boîte : un message de Steam
 *    avant un jeu, « Installation de … » chez Battle.net, un message de Windows. Jamais la grande fenêtre d'un magasin.
 */
export type BoxKind = 'blocking' | 'any' | 'window'

/**
 * Un bouton précis dans la page d'un magasin, cherché sans lire le reste :
 *  - `className` : par un morceau de la « sorte » que lui donne le code de la page, la même dans toutes les langues ;
 *  - `buttonOf` : par le jeu dont il parle (« Installer: Hearthstone »), un de ces noms-là exactement ;
 *  - `buttonSaying` : par ce qu'il dit (« Mettre à jour »), seulement si un des noms de `beside` est écrit sur la même ligne, à sa
 *    droite. Chez Steam, le nom du jeu dont on voit la page : jamais le bouton d'un AUTRE jeu, sa page pas encore changée.
 */
export type NodeSearch = { className: string } | { buttonOf: string[] } | { buttonSaying: string[]; beside: string[] }

export interface WindowReading {
  /** Les boîtes ouvertes dans la fenêtre, chacune avec ses éléments (le premier : la boîte elle-même, son titre) */
  boxes: WindowNode[][]
  /** Temps de la lecture (ms) */
  ms: number
}

/** Ce qu'on peut faire d'un élément : appuyer dessus, changer sa case, ou le choisir parmi d'autres */
export type NodeAction = 'press' | 'toggle' | 'select'

/** Ce que Gamer Room demande au petit programme qui lit (index.ts → readerProcess.ts), et sa réponse */
export type ReaderRequest = { id: number; hwnd: string } & (
  | { do: 'read'; kind: BoxKind }
  | { do: 'find'; search: NodeSearch }
  | { do: 'password' }
  | { do: NodeAction; node: number }
)
export interface ReaderAnswer {
  id: number
  /** La lecture ('read', 'find'), « c'est fait » (NodeAction), « oui » ou « non » ('password') ; null : rien à lire, ou une erreur */
  result: WindowReading | boolean | null
  error?: string
}
