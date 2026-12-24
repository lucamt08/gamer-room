// Magasin : la GRANDE IMAGE (Steam, « library_hero ») des jeux qui viennent d'un autre magasin.
//
// Les cartes d'Instant Gaming (et de GOG) arrivent sans numéro Steam, avec une petite image seulement : en haut de la page,
// elle était floue. On cherche donc le jeu sur Steam par son NOM (réponse gardée 7 jours sur le PC, steamStore.ts), puis
// l'adresse de sa grande image, pour plusieurs jeux en une seule demande. L'interface le demande un peu à l'avance
// (pages/shopPictures.ts) : l'ouverture du Magasin n'attend rien.
//
// Le numéro trouvé ne sert QU'À l'image, jamais au prix ni à « Déjà à toi » : pour une édition spéciale, c'est celui du
// jeu de base.
import { findSteamAppIdByName } from '../steamStore'
import { storeItems, toNewsGame } from '../news/steamNews'

/** Combien de jeux cherchés à la fois (Steam refuse vite si on insiste) */
const AT_ONCE = 3
/** La fin du nom d'une édition spéciale : « … Commander Edition », « … Game of the Year Edition » */
const EDITION = /[\s:–-]+(?:game of the year|digital deluxe|super deluxe|\S+)\s+edition$/i

/** Le numéro Steam du jeu, sinon celui du jeu de base d'une édition spéciale. `undefined` : pas de réponse. */
async function findGame(name: string): Promise<number | null | undefined> {
  const exact = await findSteamAppIdByName(name)
  const base = name.replace(EDITION, '').trim()
  return exact !== null || !base || base === name ? exact : findSteamAppIdByName(base)
}

/** La grande image de chaque jeu, ou null s'il n'en a pas. Un jeu absent de la réponse : pas de réponse, à redemander. */
export async function steamPictures(names: string[]): Promise<Record<string, string | null>> {
  const ids = new Map<string, number | null>()
  const left = [...names]
  const work = async (): Promise<void> => {
    for (let name = left.shift(); name !== undefined; name = left.shift()) {
      const id = await findGame(name)
      if (id !== undefined) ids.set(name, id)
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, work))

  const wanted = [...new Set([...ids.values()].filter((id): id is number => !!id))]
  const items = new Map((await storeItems(wanted)).map((item) => [item.appid, item]))
  const pictures: [string, string | null][] = []
  for (const [name, id] of ids) {
    const item = id ? items.get(id) : undefined
    if (id && !item) continue // (Steam n'a rien dit de ce jeu : on redemandera)
    pictures.push([name, (item && toNewsGame(item)?.hero) ?? null])
  }
  return Object.fromEntries(pictures)
}
