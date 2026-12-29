// Dans le hub : la petite carte « prêt à jouer » de chaque jeu qui finit de s'installer, ou de se mettre à jour
// (InstalledToast.tsx), en haut à droite.
// Une à la fois, chacune son tour. Un clic dessus va au jeu ; pareil quand on a cliqué sur la même carte par-dessus un jeu (le
// hub vient alors de revenir : main/downloads/installedNotice.ts).
import { useEffect, useRef, useState } from 'react'
import type { ReadyNotice } from '@shared/downloads'
import InstalledToast from './InstalledToast'

const SHOWN_MS = 6_500
/** Durée de la sortie (installedToast.css : .leaving) */
const LEAVE_MS = 350

interface Props {
  /** Le hub va sur ce jeu. */
  onGoTo: (gameId: string) => void
}

export default function HubNotices({ onGoTo }: Props) {
  const [queue, setQueue] = useState<ReadyNotice[]>([])
  const [leaving, setLeaving] = useState(false)
  const shown = queue[0]
  const goTo = useRef(onGoTo)
  goTo.current = onGoTo
  useEffect(() => window.api.onGoToGame((gameId) => goTo.current(gameId)), [])

  useEffect(() => window.api.onGameReady((notice) => setQueue((list) => [...list.filter((n) => n.game.id !== notice.game.id), notice])), [])

  // Elle reste un moment, s'en va, puis laisse la place à la suivante
  useEffect(() => {
    if (!shown) return
    const timer = setTimeout(() => (leaving ? (setQueue((list) => list.slice(1)), setLeaving(false)) : setLeaving(true)), leaving ? LEAVE_MS : SHOWN_MS)
    return () => clearTimeout(timer)
  }, [shown, leaving])

  if (!shown) return null
  return (
    <InstalledToast
      key={shown.game.id}
      {...shown}
      leaving={leaving}
      onClick={() => {
        setLeaving(true)
        onGoTo(shown.game.id)
      }}
    />
  )
}
