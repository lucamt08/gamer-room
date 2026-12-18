// La recherche de musique du Lecteur (MusicSearch.tsx) : ce qu'on tape part chez Apple Music (main/appleMusicWeb.ts,
// dans la page d'Apple Music qui tourne en arrière-plan) un court instant APRÈS la dernière lettre, pas à chaque
// lettre : au clavier virtuel de la manette comme au vrai clavier, on tape plusieurs lettres d'affilée.
// Les anciens résultats restent affichés pendant qu'on cherche les nouveaux : la liste ne se vide pas d'un coup.
import { useEffect, useRef, useState } from 'react'
import type { MusicSearchResult } from '@shared/types'

/** Attente après la dernière lettre tapée avant de chercher (ms) */
const TYPING_PAUSE_MS = 380
/** Pas de recherche en dessous (une seule lettre ne veut rien dire) */
export const MIN_SEARCH_LENGTH = 2

export interface MusicSearchState {
  /** Les derniers résultats reçus (null : rien encore) */
  result: MusicSearchResult | null
  /** Le texte de ces résultats-là */
  resultFor: string
  /** Une recherche est en route */
  loading: boolean
  error: string | null
}

const EMPTY: MusicSearchState = { result: null, resultFor: '', loading: false, error: null }

/** `enabled` : Apple Music est connecté (sinon on ne cherche pas, le Lecteur propose de le démarrer). */
export function useMusicSearch(query: string, enabled: boolean): MusicSearchState {
  const [state, setState] = useState<MusicSearchState>(EMPTY)
  /** Numéro de la dernière recherche : une réponse plus ancienne qui arrive après est ignorée */
  const latest = useRef(0)
  const text = query.trim()

  useEffect(() => {
    if (!enabled || text.length < MIN_SEARCH_LENGTH) {
      latest.current++
      setState((s) => (text ? { ...s, loading: false, error: null } : EMPTY))
      return
    }
    const id = ++latest.current
    setState((s) => ({ ...s, loading: true }))
    const timer = setTimeout(() => {
      void window.api.appleWebSearch(text).then((answer) => {
        if (id !== latest.current) return
        if ('error' in answer) setState((s) => ({ ...s, loading: false, error: answer.error }))
        else setState({ result: answer, resultFor: text, loading: false, error: null })
      })
    }, TYPING_PAUSE_MS)
    return () => clearTimeout(timer)
  }, [text, enabled])

  return state
}
