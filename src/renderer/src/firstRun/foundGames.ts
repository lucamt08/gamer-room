// Premier démarrage : les jeux trouvés sur ce PC (Steam, Epic, Battle.net, GOG, Riot, et les autres), pas encore dans
// Gamer Room. Les mêmes recherches que « + Jeux de ce PC » (components/PcImport.tsx). Cherchés une seule fois (ça
// prend quelques secondes) : la page « Tes magasins » lance la recherche, la page « Jeux » la reprend. Ouvrir un
// magasin (pour s'y connecter) l'oublie : ses jeux ont pu changer.
import type { GameSource } from '@shared/types'
import { compareNames, t } from '@shared/i18n'

export type FoundSource = 'steam' | GameSource

/** Un jeu trouvé, tel que la page « Jeux » le montre. */
export interface FoundGame {
  /** « steam:<numéro> » pour Steam, sinon la clé de pcListGames (« epic:Sugar »…). */
  key: string
  name: string
  source: FoundSource
  installed: boolean
  /** Temps de jeu connu (Steam), en minutes : les plus joués d'abord. */
  minutes: number
  /** Numéro Steam (pour sa jaquette), sinon null. */
  steamAppId: number | null
  /** Proposé coché ? (un jeu « peut-être » de la détection générale est proposé décoché) */
  sure: boolean
}

export const SOURCE_LABEL: Record<FoundSource, string> = {
  steam: 'Steam',
  epic: 'Epic Games',
  battlenet: 'Battle.net',
  gog: 'GOG',
  riot: 'Riot Games',
  get pc() { return t('Ce PC') }
}

export const STEAM_PREFIX = 'steam:'

let search: Promise<FoundGame[]> | null = null

async function searchAll(): Promise<FoundGame[]> {
  const [steam, pc] = await Promise.all([
    window.api.steamListGames().catch(() => []),
    window.api.pcListGames().catch(() => ({ games: [], alreadyAdded: 0 }))
  ])
  const found: FoundGame[] = [
    ...steam
      .filter((g) => !g.alreadyAdded)
      .map((g) => ({
        key: STEAM_PREFIX + g.appId,
        name: g.name,
        source: 'steam' as const,
        installed: g.installed,
        minutes: g.playtimeMinutes,
        steamAppId: g.appId,
        sure: true
      })),
    ...pc.games.map((g) => ({
      key: g.key,
      name: g.name,
      source: g.source,
      installed: g.installed !== false,
      minutes: 0,
      steamAppId: null,
      sure: g.confidence === 'high'
    }))
  ]
  // Les plus joués d'abord, puis par nom
  return found.sort((a, b) => b.minutes - a.minutes || compareNames(a.name, b.name))
}

/** Les jeux trouvés (la recherche ne se fait qu'une fois, sauf après forgetFoundGames). */
export function loadFoundGames(): Promise<FoundGame[]> {
  search ??= searchAll().catch((error) => {
    search = null
    throw error
  })
  return search
}

/** À refaire : un magasin vient d'être ouvert (connexion), ou des jeux ont été ajoutés. */
export function forgetFoundGames(): void {
  search = null
}
