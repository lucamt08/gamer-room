// QUI a aimé ou réagi à QUOI, toutes sources mêlées, sans rien compter deux fois :
//  - nous (carnetStore.ts) ;
//  - nos amis : la copie de leur carnet (friendCarnets.ts), qui contient leurs J'aime et leurs réactions ;
//  - tout le monde : les J'aime et réactions PUBLICS lus sur les relais (publicReader.ts).
// Pour une même personne et un même avis, c'est le plus récent qui compte. La copie d'un ami fait foi jusqu'à sa
// version : un message public plus ancien qu'elle est déjà dedans (ou il l'a retiré depuis).

import type { Cheer, Reaction, ReactionId } from '@shared/carnet'
import type { PubReact } from './publicReader'

/** Ce qu'une personne (`from`) a posé sur l'avis (ou le clip) `key` de `owner`. */
export interface Given {
  from: string
  owner: string
  key: string
  cheer: boolean
  r: ReactionId | null
  at: number
}

/** Une source : une personne, ses J'aime et ses réactions (nous, ou la copie d'un ami à sa version). */
export interface GivenSource {
  from: string
  cheers: Cheer[]
  reactions: Reaction[]
  /** La copie fait foi jusqu'à ce moment (millisecondes) ; Infinity pour nous. */
  version: number
}

export class GivenIndex {
  private readonly items = new Map<string, Given>()
  /** Par avis : « owner key » → ce que chacun y a posé. */
  private readonly byTarget = new Map<string, Given[]>()

  constructor(sources: GivenSource[], publicReacts: PubReact[], muted: Set<string>) {
    const versions = new Map(sources.map((source) => [source.from, source.version]))
    for (const source of sources) {
      for (const cheer of source.cheers) this.merge({ from: source.from, owner: cheer.owner, key: cheer.key, cheer: true, r: null, at: cheer.at }, true)
      for (const reaction of source.reactions) {
        this.merge({ from: source.from, owner: reaction.owner, key: reaction.key, cheer: false, r: reaction.r, at: reaction.at }, true)
      }
    }
    for (const item of publicReacts) {
      if (muted.has(item.from)) continue
      // (déjà dans la copie de cet ami, ou retiré depuis)
      if (item.at <= (versions.get(item.from) ?? -1)) continue
      this.merge({ ...item }, false)
    }
    for (const item of this.items.values()) {
      if (!item.cheer && !item.r) continue
      const target = `${item.owner} ${item.key}`
      let list = this.byTarget.get(target)
      if (!list) this.byTarget.set(target, (list = []))
      list.push(item)
    }
  }

  /**
   * Ajoute ce que quelqu'un a posé. Une source « complète » (nous, une copie) ajoute le J'aime et la réaction l'un à
   * l'autre ; un message public est complet à lui seul (il dit les deux) : le plus récent remplace tout.
   */
  private merge(item: Given, partial: boolean): void {
    const id = `${item.from} ${item.owner} ${item.key}`
    const known = this.items.get(id)
    if (!known) {
      this.items.set(id, item)
      return
    }
    if (partial) {
      this.items.set(id, { ...known, cheer: known.cheer || item.cheer, r: item.r ?? known.r, at: Math.max(known.at, item.at) })
      return
    }
    if (item.at > known.at) this.items.set(id, item)
  }

  /** Ce que chacun a posé sur cet avis (sans l'auteur lui-même). */
  on(owner: string, key: string): Given[] {
    return (this.byTarget.get(`${owner} ${key}`) ?? []).filter((item) => item.from !== owner)
  }

  /** Tout ce qui a été posé sur les avis de cette personne. */
  allOn(owner: string): Given[] {
    const list: Given[] = []
    for (const items of this.byTarget.values()) for (const item of items) if (item.owner === owner && item.from !== owner) list.push(item)
    return list
  }
}
