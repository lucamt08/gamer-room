// Tout ce que le menu en jeu montre et commande, au même endroit : « Le volet » et « Un seul trait » lisent la même
// chose, ils ne font que l'habiller différemment. Les pages du hub (fullpage/) et son menu du bas (floors/) aussi. Rien n'est
// écouté tant que le menu est fermé (GameMenu.tsx ne monte ce morceau qu'à l'ouverture).
import { createContext, useCallback, useContext, useEffect, useState, type ReactElement, type ReactNode } from 'react'
import type { Game, OverlayInfo, SocialState } from '@shared/types'
import type { GameMenuKind, GameMenuLayout, MenuItemId } from '@shared/gameMenu'
import { useInviteChime } from '../../party/chime'
import { useSocialState } from '../../social/useSocialState'
import { useClip, type MenuClip } from './useClip'
import { useDownloads, useNote, useSave, useTrophies, type Download, type MenuNote, type MenuSave, type Trophies } from './useGameThings'
import { useMusic, type MenuMusic } from './useMusic'
import { useSound, type MenuSound } from './useSound'

export interface MenuData {
  kind: GameMenuKind
  /** On est dans le hub (une de ses pages, ou le menu ouvert par-dessus), pas dans une partie. */
  overHub: boolean
  /** Le jeu en cours. Dans le hub : celui qui attend derrière, en pause (absent : il n'y en a pas). */
  game?: Game
  startedAt?: number
  /** La dernière image du jeu, en petit (prise à l'ouverture du menu). */
  photo?: string
  /** Notre bibliothèque (les jaquettes des jeux des amis). */
  games: Game[]
  sound: MenuSound
  music: MenuMusic
  social: SocialState | null
  clip: MenuClip
  /** undefined : pas encore lus ; null : ce jeu n'en a pas. */
  trophies: Trophies | null | undefined
  note: MenuNote
  save: MenuSave
  downloads: Download[]
  /** Le petit mot en bas de l'écran (« Clip publié dans ton carnet. »). */
  notice: string | null
  /** Le dire. `stays` : il attend le mot suivant (« Apple Music démarre… ») au lieu de s'en aller tout seul ; '' : il s'efface. */
  say: (text: string, stays?: boolean) => void
}

const Context = createContext<MenuData | null>(null)

export function useMenuData(): MenuData {
  const data = useContext(Context)
  if (!data) throw new Error('useMenuData : hors du menu en jeu') // pas-a-traduire (journal)
  return data
}

/** Le petit mot reste assez longtemps pour être lu, puis s'en va. */
const NOTICE_MS = 4500

interface Props {
  info: OverlayInfo
  kind: GameMenuKind
  layout: GameMenuLayout
  games: Game[]
  /** Dans une page du hub : App.tsx y donne déjà les nouvelles des amis, et sonne quand on nous appelle. */
  inHub?: boolean
  children: ReactNode
}

export function MenuDataProvider({ info, kind, layout, games, inHub = false, children }: Props): ReactElement {
  const [said, setSaid] = useState<{ text: string; stays: boolean } | null>(null)
  const notice = said?.text ?? null
  const say = useCallback((text: string, stays = false) => setSaid(text ? { text, stays } : null), [])
  useEffect(() => {
    if (!said || said.stays) return
    const timer = setTimeout(() => setSaid(null), NOTICE_MS)
    return () => clearTimeout(timer)
  }, [said])
  // « Luca a rejoint la partie vocale », et le petit son d'une invitation
  useEffect(() => (inHub ? undefined : window.api.onSocialNotice((text) => say(text))), [inHub, say])
  const social = useSocialState()
  useInviteChime(inHub ? null : social?.invite)

  const data: MenuData = {
    kind,
    overHub: !!info.overHub,
    game: info.game,
    startedAt: info.startedAt,
    photo: info.small,
    games,
    sound: useSound(),
    music: useMusic(say),
    social,
    clip: useClip(info.clips, say),
    trophies: useTrophies(info.game, layout[kind].includes('trophies')),
    note: useNote(info.game),
    save: useSave(info.game),
    downloads: useDownloads(games),
    notice,
    say
  }
  return <Context.Provider value={data}>{children}</Context.Provider>
}

/**
 * Une chose a-t-elle de quoi être montrée en ce moment ? Un jeu sans succès n'a pas de case « Succès » vide, « Playlists »
 * attend qu'un service soit relié. (Dans « Personnaliser », tout est montré : on range, on ne s'en sert pas.)
 */
export function isUseful(id: MenuItemId, data: MenuData): boolean {
  switch (id) {
    case 'trophies':
      return data.trophies !== null // (undefined : on les lit, sa place est gardée)
    case 'playlists':
      return data.music.playlists.length > 0
    case 'download':
      return data.downloads.length > 0
    default:
      return true
  }
}
