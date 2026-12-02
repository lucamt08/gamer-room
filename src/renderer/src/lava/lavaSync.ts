// Côté interface de la lave partagée (voir main/lavaSync.ts) : le hub et le rideau répondent quand le processus
// principal demande l'état de leur lave, et reçoivent celui de l'autre fenêtre. Ce fichier écoute dès le chargement
// de la page : un état reçu avant que la lave ne soit créée (le rideau, au premier affichage) n'est pas perdu.
// Il transporte aussi la CARTE du jeu (l'image que dessine l'étagère) : le rideau l'affiche à l'identique.
import { useEffect, useState } from 'react'
import type { LavaState } from '@shared/types'

let pending: LavaState | null = null
const listeners = new Set<(state: LavaState) => void>()
let current: (() => LavaState | null) | null = null
/** Comment le hub obtient l'image de la carte du jeu du centre (donnée par l'étagère, Shelf.tsx). */
let cardProvider: (() => LavaState['card'] | null) | null = null
/** Comment le hub connaît la place de sa carte à l'écran (donnée par l'étagère). */
let cardRectProvider: (() => LavaState['cardRect'] | null) | null = null
/** Place de la carte reçue du hub, à consommer UNE fois par le rideau (voir takeCardRect). */
let pendingCardRect: LavaState['cardRect'] | null = null

/** Dernière carte reçue (rideau) : sert à afficher la jaquette du chargement à l'identique de celle du hub. */
let card: NonNullable<LavaState['card']> | null = null
const cardListeners = new Set<() => void>()
let cardPreload: HTMLImageElement | null = null // (gardée : sinon l'image décodée est jetée)

window.api.onLavaApply((state) => {
  if (state.cardRect) pendingCardRect = state.cardRect
  if (state.card) {
    card = state.card
    // Décodée tout de suite (pendant l'animation du hub) : au moment du rideau, elle est prête à être dessinée
    cardPreload = new Image()
    cardPreload.src = state.card.image
    void cardPreload.decode().catch(() => {})
    cardListeners.forEach((listener) => listener())
  }
  if (listeners.size === 0) pending = state // (pas encore de lave : on garde l'état pour elle)
  else listeners.forEach((listener) => listener(state))
})
window.api.onLavaRequest(({ id, withCard }) => {
  const state = current?.() ?? null
  const full = state && withCard && cardProvider ? { ...state, card: cardProvider() ?? undefined } : state
  // (la place de la carte part à chaque fois : elle est légère, et c'est la dernière qui compte)
  window.api.sendLavaState(id, full && cardRectProvider ? { ...full, cardRect: cardRectProvider() ?? undefined } : full)
})

/** L'étagère donne l'image de la carte du jeu du centre. Renvoie de quoi se retirer. */
export function registerCardProvider(provider: () => LavaState['card'] | null): () => void {
  cardProvider = provider
  return () => {
    if (cardProvider === provider) cardProvider = null
  }
}

/** L'étagère donne la place de la carte du jeu du centre à l'écran. Renvoie de quoi se retirer. */
export function registerCardRectProvider(provider: () => LavaState['cardRect'] | null): () => void {
  cardRectProvider = provider
  return () => {
    if (cardRectProvider === provider) cardRectProvider = null
  }
}

/** Place de la carte dans le hub au dernier changement de fenêtre (une seule fois), ou null. */
export function takeCardRect(): LavaState['cardRect'] | null {
  const rect = pendingCardRect ?? null
  pendingCardRect = null
  return rect
}

/** Image de la carte de ce jeu, reçue du hub (undefined si on n'en a pas pour lui). */
export function useLaunchCard(gameId: string | undefined): string | undefined {
  const [, refresh] = useState(0)
  useEffect(() => {
    const listener = (): void => refresh((n) => n + 1)
    cardListeners.add(listener)
    return () => {
      cardListeners.delete(listener)
    }
  }, [])
  return card && card.gameId === gameId ? card.image : undefined
}

/** La lave de cette fenêtre : comment lire son état, et quoi faire quand un état arrive. Renvoie de quoi se retirer. */
export function registerLava(read: () => LavaState, onApply: (state: LavaState) => void): () => void {
  current = read
  listeners.add(onApply)
  if (pending) {
    onApply(pending)
    pending = null
  }
  return () => {
    if (current === read) current = null
    listeners.delete(onApply)
  }
}
