// Les points de sauvegarde dans l'avant-lancement (LaunchStage.tsx) : leur liste, où est la manette (boutons ou
// points), et les fenêtres « Revenir à… ? », « Ce point », « Nommer ce point » et « Comment ça marche ? »
// (SaveDialogs.tsx).
//  - Bas, depuis les boutons : on descend dans les points ; haut, depuis le premier : on remonte aux boutons ;
//  - A sur un point : « Revenir à… ? » ; A sur « Faire un point maintenant » : le point est fait ;
//  - X (touche C) : « Ce point » (nommer, épingler, effacer) ; Y (touche E) : « Comment ça marche ? » ;
//  - B : remonte aux boutons (puis referme l'avant-lancement).
// Le main fait tout le travail (main/saves/) ; ici, seulement ce qu'on montre.

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Game } from '@shared/types'
import type { GameSaves, SavePoint } from '@shared/saves'
import type { NavAction } from '../../input/actions'
import { openVirtualKeyboard } from '../../input/virtualKeyboard'
import { pointWhenInSentence } from './pointText'
import { HELP_TABS, type HelpTab } from './SavesHelp'

/** Une carte de la liste : « Faire un point maintenant », ou un point. */
export type SaveCard = { kind: 'make' } | { kind: 'point'; point: SavePoint }

/** Une fenêtre (« dialog ») ouverte par-dessus l'avant-lancement. */
export type SaveDialog =
  | { kind: 'restore'; point: SavePoint; busy: boolean; error: string | null }
  | { kind: 'options'; point: SavePoint; confirmDelete: boolean }
  | { kind: 'rename'; point: SavePoint; name: string }
  | { kind: 'help'; tab: HelpTab }

export interface StageSaves {
  saves: GameSaves | null
  cards: SaveCard[]
  zone: 'buttons' | 'points'
  /** Carte choisie (numéro dans `cards`). */
  index: number
  dialog: SaveDialog | null
  /** Bouton choisi dans la fenêtre. */
  dialogFocus: number
  setIndex: (index: number) => void
  setZone: (zone: 'buttons' | 'points') => void
  setDialogFocus: (index: number) => void
  /** A (ou un clic) sur une carte. */
  chooseCard: (index: number) => void
  openOptions: (index: number) => void
  closeDialog: () => void
  /** Un bouton d'une fenêtre ('play', 'restore', 'cancel', 'pin', 'delete'…). */
  dialogAction: (action: DialogAction) => void
  /** Le nom tapé dans « Nommer ce point ». */
  setDialogName: (name: string) => void
  /** « Comment ça marche ? » */
  openHelp: () => void
  /** Manette et clavier : renvoie true si l'action a servi ici. */
  onAction: (action: NavAction) => boolean
}

export type DialogAction =
  | 'play'
  | 'restore'
  | 'cancel'
  | 'rename'
  | 'pin'
  | 'delete'
  | 'field' // (le champ du nom)
  | 'save'
  | `help-${HelpTab}`
  | 'close'

/** Les boutons de chaque fenêtre, de gauche à droite (le champ du nom compte comme le premier). */
export function dialogButtons(dialog: SaveDialog, game: Game): DialogAction[] {
  switch (dialog.kind) {
    case 'restore':
      return game.installed === false ? ['restore', 'cancel'] : ['play', 'restore', 'cancel']
    case 'options':
      return ['rename', 'pin', 'delete', 'cancel']
    case 'rename':
      return ['field', 'save', 'cancel']
    case 'help':
      return [...HELP_TABS.map((t) => `help-${t.id}` as const), 'close']
  }
}

export function useStageSaves(
  game: Game,
  onPlay: () => void,
  onToast: (text: string, error?: boolean) => void,
  onMove: () => void
): StageSaves {
  const [saves, setSaves] = useState<GameSaves | null>(null)
  const [zone, setZone] = useState<'buttons' | 'points'>('buttons')
  const [index, setIndex] = useState(0)
  const [dialog, setDialog] = useState<SaveDialog | null>(null)
  const [dialogFocus, setDialogFocus] = useState(0)
  const making = useRef(false)

  const reload = useCallback(async (): Promise<GameSaves | null> => {
    const next = await window.api.getGameSaves(game.id)
    setSaves(next)
    return next
  }, [game.id])

  useEffect(() => {
    void reload()
    // (un point fait à la fin d'une partie, ou la liste de Ludusavi qui vient d'être lue)
    return window.api.onSavesChanged((gameId) => {
      if (gameId === null || gameId === game.id) void reload()
    })
  }, [reload, game.id])

  const cards: SaveCard[] = []
  if (saves?.status === 'ok' && saves.changedSinceLastPoint) cards.push({ kind: 'make' })
  for (const point of saves?.points ?? []) cards.push({ kind: 'point', point })
  const safeIndex = Math.min(index, Math.max(0, cards.length - 1))

  const openDialog = (next: SaveDialog): void => {
    setDialog(next)
    setDialogFocus(0)
  }

  const makeNow = async (): Promise<void> => {
    if (making.current) return
    making.current = true
    try {
      const result = await window.api.makeSavePoint(game.id)
      onToast(result.message, !result.ok)
      await reload()
    } finally {
      making.current = false
    }
  }

  const chooseCard = (i: number): void => {
    const card = cards[i]
    if (!card) return
    setIndex(i)
    if (card.kind === 'make') void makeNow()
    else openDialog({ kind: 'restore', point: card.point, busy: false, error: null })
  }

  const openOptions = (i: number): void => {
    const card = cards[i]
    if (card?.kind !== 'point') return
    setIndex(i)
    openDialog({ kind: 'options', point: card.point, confirmDelete: false })
  }

  const openHelp = (): void => openDialog({ kind: 'help', tab: 'points' })

  const restore = async (point: SavePoint, play: boolean): Promise<void> => {
    // (la partie en place était celle d'un autre joueur : elle est rangée chez lui, pas dans « Avant le retour »)
    const other = saves?.inPlaceName
    setDialog({ kind: 'restore', point, busy: true, error: null })
    const result = await window.api.restoreSavePoint(game.id, point.id)
    if (!result.ok) {
      setDialog({ kind: 'restore', point, busy: false, error: result.message })
      return
    }
    setDialog(null)
    const fresh = await reload()
    // (la liste remonte sur le point remis, qui est maintenant « ta partie actuelle »)
    const at = fresh ? fresh.points.findIndex((p) => p.id === point.id) : -1
    if (at >= 0) setIndex(at + (fresh?.status === 'ok' && fresh.changedSinceLastPoint ? 1 : 0))
    if (play) onPlay()
    else if (other) onToast(`Tu es revenu à ${pointWhenInSentence(point)}. La partie de ${other} est rangée dans ses points.`)
    else onToast(`Tu es revenu à ${pointWhenInSentence(point)}. Ta partie d’avant est gardée : « Avant le retour ».`)
  }

  const saveName = (point: SavePoint, name: string): void => {
    const clean = name.replace(/\s+/g, ' ').trim()
    void window.api.editSavePoint(game.id, point.id, { name: clean }).then(reload)
    onToast(clean ? `Point nommé « ${clean} ».` : 'Nom retiré.')
    setDialog(null)
  }

  const dialogAction = (action: DialogAction): void => {
    if (!dialog) return
    if (action === 'cancel' || action === 'close') return setDialog(null)
    if (dialog.kind === 'help') {
      const tab = HELP_TABS.find((t) => action === `help-${t.id}`)
      if (tab) setDialog({ kind: 'help', tab: tab.id })
      return
    }
    if (dialog.kind === 'rename') {
      if (action === 'save') saveName(dialog.point, dialog.name)
      else if (action === 'field') {
        // À la manette : le clavier virtuel écrit dans le champ (au clavier, on y tape directement)
        const input = document.querySelector<HTMLInputElement>('.save-dialog input')
        if (input) openVirtualKeyboard(input)
      }
      return
    }
    if (dialog.kind === 'restore') {
      if (dialog.busy) return
      if (action === 'play' || action === 'restore') void restore(dialog.point, action === 'play')
      return
    }
    // « Ce point »
    if (action === 'rename') {
      openDialog({ kind: 'rename', point: dialog.point, name: dialog.point.name })
      return
    }
    if (action === 'pin') {
      void window.api
        .editSavePoint(game.id, dialog.point.id, { pinned: !dialog.point.pinned })
        .then(reload)
      onToast(dialog.point.pinned ? 'Point détaché : il sera effacé avec les plus anciens.' : 'Point épinglé : il ne sera jamais effacé.')
      setDialog(null)
    } else if (action === 'delete') {
      if (!dialog.confirmDelete) {
        setDialog({ ...dialog, confirmDelete: true }) // (un 2e appui efface pour de bon)
        return
      }
      void window.api
        .removeSavePoint(game.id, dialog.point.id)
        .then((result) => {
          onToast(result.message, !result.ok)
          return reload()
        })
      setDialog(null)
    }
  }

  const onAction = (action: NavAction): boolean => {
    // Une fenêtre ouverte : gauche / droite choisissent un bouton, A le valide, B la ferme. (Nommer : haut / bas aussi,
    // entre le champ et les boutons ; l'aide : l'onglet choisi s'affiche tout de suite.)
    if (dialog) {
      const buttons = dialogButtons(dialog, game)
      const vertical = dialog.kind === 'rename' && (action === 'up' || action === 'down')
      if (action === 'left' || action === 'right' || vertical) {
        const step = action === 'left' || action === 'up' ? -1 : 1
        const next = Math.max(0, Math.min(buttons.length - 1, dialogFocus + step))
        if (next !== dialogFocus) {
          setDialogFocus(next)
          onMove()
          const tab = dialog.kind === 'help' ? HELP_TABS.find((t) => buttons[next] === `help-${t.id}`) : undefined
          if (tab) setDialog({ kind: 'help', tab: tab.id })
        }
      } else if (action === 'confirm') dialogAction(buttons[dialogFocus])
      else if (action === 'back') setDialog(null)
      return true // (rien d'autre ne répond tant que la fenêtre est là)
    }
    // Y (touche E) : « Comment ça marche ? », sur les boutons comme dans les points
    if (action === 'edit') {
      openHelp()
      return true
    }
    if (zone === 'buttons') {
      if (action === 'down' && cards.length > 0) {
        setZone('points')
        setIndex(0)
        onMove()
        return true
      }
      return false
    }
    // Dans les points
    switch (action) {
      case 'up':
        if (safeIndex === 0) setZone('buttons')
        else setIndex(safeIndex - 1)
        onMove()
        return true
      case 'down':
        if (safeIndex < cards.length - 1) {
          setIndex(safeIndex + 1)
          onMove()
        }
        return true
      case 'confirm':
        chooseCard(safeIndex)
        return true
      case 'cover': // X / touche C : « Ce point »
        openOptions(safeIndex)
        return true
      case 'back':
        setZone('buttons')
        return true
      case 'left':
      case 'right':
        return true // (rien sur le côté dans la liste)
      default:
        return false
    }
  }

  return {
    saves,
    cards,
    zone,
    index: safeIndex,
    dialog,
    dialogFocus,
    setIndex,
    setZone,
    setDialogFocus,
    chooseCard,
    openOptions,
    closeDialog: () => setDialog(null),
    dialogAction,
    setDialogName: (name) => setDialog((current) => (current?.kind === 'rename' ? { ...current, name } : current)),
    openHelp,
    onAction
  }
}

