// La LIGNE D'INFOS sous un tiroir du menu sous le carrousel : le nom de la carte choisie, ce que fait A (avec le trait de
// couleur), et quelques mots. Quand on change de carte, l'ancien texte s'en va d'abord (vite), le nouveau arrive ensuite :
// jamais l'un sur l'autre.
import { useEffect, useRef, useState } from 'react'
import { ControlKey } from '../components/ControlHints'
import { useInputMode } from '../input/inputMode'
import { t } from '@shared/i18n'
import { stage } from './motion'
import { PlayMark } from './PieceName'
import type { FloorCardItem } from './floorTypes'

/** Le temps que l'ancien texte met à partir. */
const WAIT_MS = 60

export function Caption({ card, id, onRun }: { card: FloorCardItem; id: string; onRun: () => void }) {
  const [shown, setShown] = useState({ card, id })
  const latest = useRef({ card, id })
  latest.current = { card, id }
  const pad = useInputMode() === 'pad'
  const same = shown.id === id
  useEffect(() => {
    if (shown.id === id) return
    const timer = setTimeout(() => setShown(latest.current), WAIT_MS)
    return () => clearTimeout(timer)
  }, [id, shown.id])
  const now = same ? card : shown.card
  return (
    <div className={`floor-caption-text floor-role-${now.role}${same ? ' is-in' : ''}`} key={same ? id : shown.id}>
      <b className="floor-caption-title">{now.label}</b>
      <button type="button" tabIndex={-1} className="floor-caption-verb" onClick={onRun}>
        {pad ? <ControlKey pad="face-down" keyName={t('Entrée')} size={Math.round(stage.u * 1.9)} /> : now.play ? <PlayMark /> : null}
        <span>{now.verb}</span>
      </button>
      <span className="floor-caption-facts">
        {now.facts.filter(Boolean).map((fact, n) => (
          <span key={n} className={n === 0 && now.live ? 'is-live' : undefined}>
            {fact}
          </span>
        ))}
      </span>
    </div>
  )
}
