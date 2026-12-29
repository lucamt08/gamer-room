// La carte « Mise à jour » (UpdateCard.tsx) : quand elle s'ouvre, pour quel jeu, et ce qu'on fait ensuite. La même pour les deux
// accueils (App.tsx, AppConsole.tsx).

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Download, Downloads } from '@shared/downloads'
import type { Game } from '@shared/types'
import type { PanelActionRef } from '../components/InstallCard'
import { LEAVE_MS } from '../components/useLauncherPanel'
import type { NavAction } from '../input/actions'

/**
 * « Jouer » : faut-il d'abord parler de sa mise à jour ? Oui, toujours chez Steam ; ailleurs, seulement si elle empêche de jouer (on
 * joue à un jeu de Battle.net pendant qu'il finit de se mettre à jour).
 */
const asksBeforePlaying = (game: Game, download: Download | undefined): boolean =>
  game.installed !== false && !!download?.update && (!!game.steamAppId || !download.playable)

/** Son téléchargement a-t-il sa carte ? (Celui des autres magasins se montre chez eux : Gamer Room ne sait pas l'arrêter.) */
export const hasDownloadCard = (game: Game): boolean => !!game.steamAppId

export interface UpdateCardControl {
  /** Pour quel jeu (`closing` : elle s'efface) ; null : pas de carte */
  card: { gameId: string; closing: boolean } | null
  /** Elle reçoit les touches et la manette (aussi pendant qu'elle s'efface, si le jeu va partir) */
  listens: boolean
  actionRef: PanelActionRef
  /**
   * Lance ce jeu… sauf si une mise à jour l'attend : la carte la propose d'abord. `before` : à faire juste avant qu'il parte
   * (refermer sa fiche…).
   */
  play: (game: Game | undefined, before?: () => void) => void
  /** Où en est ce téléchargement : la carte (jeu Steam), ou la fenêtre de son magasin */
  show: (game: Game) => void
  close: () => void
  /** Le joueur a choisi : jouer, après sa mise à jour ou tel quel */
  choose: (updateFirst: boolean) => void
}

/**
 * `all` : tous les téléchargements, mises à jour en attente comprises. `busy` : une partie est en cours ou se lance (il n'est plus
 * temps d'en parler). `launch` : lance pour de bon.
 */
export function useUpdateCard(all: Downloads, busy: boolean, launch: (game: Game, updateFirst: boolean) => void): UpdateCardControl {
  const [card, setCard] = useState<{ gameId: string; closing: boolean; plays: boolean } | null>(null)
  const actionRef: PanelActionRef = useRef<((action: NavAction) => void) | null>(null)
  const now = useRef({ all, busy, launch })
  now.current = { all, busy, launch }
  const onPlay = useRef<(updateFirst: boolean) => void>(() => {})
  const leaving = useRef(0)

  const open = useCallback((game: Game, before?: () => void) => {
    window.clearTimeout(leaving.current)
    leaving.current = 0
    onPlay.current = (updateFirst) => {
      before?.()
      now.current.launch(game, updateFirst)
    }
    setCard({ gameId: game.id, closing: false, plays: false })
  }, [])
  // (Le jeu ne se lance qu'une fois la carte partie : son animation commence sur un hub net)
  const leave = useCallback((then?: () => void) => {
    if (leaving.current) return
    setCard((shown) => shown && { ...shown, closing: true, plays: !!then })
    leaving.current = window.setTimeout(() => {
      leaving.current = 0
      setCard(null)
      then?.()
    }, LEAVE_MS)
  }, [])

  const play = useCallback((game: Game | undefined, before?: () => void) => {
    if (!game) return
    if (!now.current.busy && asksBeforePlaying(game, now.current.all[game.id])) return open(game, before)
    before?.()
    now.current.launch(game, false)
  }, [])
  const show = useCallback((game: Game) => {
    if (hasDownloadCard(game)) open(game)
    else void window.api.openDownloads(game.id)
  }, [])
  const close = useCallback(() => leave(), [])
  const choose = useCallback((updateFirst: boolean) => leave(() => onPlay.current(updateFirst)), [])

  useEffect(() => {
    if (busy && card && !card.closing) close()
  }, [busy])
  useEffect(() => () => window.clearTimeout(leaving.current), [])
  return { card, listens: !!card && (!card.closing || card.plays), actionRef, play, show, close, choose }
}
