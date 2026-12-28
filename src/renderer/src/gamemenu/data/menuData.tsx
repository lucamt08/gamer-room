// Tout ce que le menu en jeu montre et commande, au même endroit : « Le volet » et « Un seul trait » lisent la même
// chose, ils ne font que l'habiller différemment. Rien n'est écouté tant que le menu est fermé (GameMenu.tsx ne monte
// ce morceau qu'à l'ouverture).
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
  /** Le jeu en cours (absent : le menu est ouvert par-dessus le hub). */
  game?: Game
  startedAt?: number
  /** La dernière image du jeu (sa photo, prise à l'ouverture du menu). */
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
  say: (text: string) => void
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
  children: ReactNode
}

export function MenuDataProvider({ info, kind, layout, games, children }: Props): ReactElement {
  const [notice, setNotice] = useState<string | null>(null)
  const say = useCallback((text: string) => setNotice(text), [])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), NOTICE_MS)
    return () => clearTimeout(timer)
  }, [notice])
  // « Luca a rejoint la partie vocale », et le petit son d'une invitation
  useEffect(() => window.api.onSocialNotice(setNotice), [])
  const social = useSocialState()
  useInviteChime(social?.invite)

  const data: MenuData = {
    kind,
    game: info.game,
    startedAt: info.startedAt,
    photo: info.background,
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
