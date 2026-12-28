// Menu en jeu : « Clip des 30 dernières secondes » (main/clips/, shared/clips.ts).
// La première fois, il ALLUME les clips (Gamer Room se met à filmer la partie) ; ensuite il garde les 30 dernières
// secondes, puis demande quoi en faire : les publier dans le carnet, les garder pour soi, ou les effacer.
import { useEffect, useRef, useState } from 'react'
import type { ClipSaved, ClipStatus } from '@shared/clips'
import { t } from '@shared/i18n'

export interface MenuClip {
  status: ClipStatus
  /** Le fichier est en train de s'écrire. */
  busy: boolean
  /** Il vient d'être gardé : on demande quoi en faire. */
  saved: ClipSaved | null
  /** Ce qu'on en a fait, le temps que le menu reste ouvert (sa pastille reste cochée). */
  kept: boolean
  make: () => void
  answer: (what: 'publish' | 'keep' | 'erase') => void
}

export function useClip(first: ClipStatus | undefined, say: (text: string) => void): MenuClip {
  const [status, setStatus] = useState<ClipStatus>(first ?? 'off')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState<ClipSaved | null>(null)
  const [kept, setKept] = useState(false)
  // (menu refermé pendant que le fichier s'écrit : le clip est gardé, il n'y a plus personne à qui poser la question)
  const here = useRef(true)
  useEffect(() => {
    here.current = true
    return () => {
      here.current = false
    }
  }, [])

  const make = (): void => {
    if (busy || saved) return
    if (status === 'off') {
      void window.api.setClipsEnabled(true).then(setStatus)
      return say(t('Clips allumés : Gamer Room garde maintenant les 30 dernières secondes de tes parties.'))
    }
    if (status === 'waiting') {
      void window.api.clipStatus().then(setStatus)
      return say(t('Pas encore assez d’images : reprends ta partie et reviens dans un instant.'))
    }
    setBusy(true)
    void window.api
      .saveClip()
      .then((clip) => {
        if (!here.current) return
        if (clip) setSaved(clip)
        else say(t('Le clip n’a pas pu être enregistré.'))
      })
      .catch(() => here.current && say(t('Le clip n’a pas pu être enregistré.')))
      .finally(() => here.current && setBusy(false))
  }

  const answer = (what: 'publish' | 'keep' | 'erase'): void => {
    if (!saved) return
    setSaved(null)
    setKept(what !== 'erase')
    if (what === 'publish') {
      void window.api.publishClip(saved.clip.id, '')
      say(t('Clip publié dans ton carnet.'))
    } else if (what === 'erase') {
      void window.api.removeClip(saved.clip.id)
      say(t('Clip effacé.'))
    } else say(t('Clip gardé : tu le retrouveras dans ton carnet, à publier quand tu veux.'))
  }

  return { status, busy, saved, kept, make, answer }
}
