// Les étoiles du carnet (demi-étoiles comprises) et le cœur, DESSINÉS pour Gamer Room (carnetIcons.tsx).
//  - <Stars rating={7} /> : ★★★½. Seulement les étoiles allumées, comme une signature (pas 5 étoiles dont 2 grises) ;
//  - <StarPicker> : pour CHOISIR une note. C'est une vraie jauge (<input type="range">, de 0 à 10) posée, invisible,
//    sur les étoiles : la manette la règle avec gauche / droite (input/focusNav.ts le fait pour toutes les jauges),
//    la souris montre la note au survol et la donne d'un clic (la moitié gauche d'une étoile = ½ ; un clic sur la note
//    déjà donnée l'efface). Chaque note joue sa note de musique, et les étoiles s'allument une à une (fx.ts) ;
//  - <Heart> : le coup de cœur (2e couleur de la palette).
// Aussi utilisés par la fiche d'un jeu du hub (components/GameDetails.tsx).
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { focusOptions } from '../input/focusNav'
import { HEART_PATH, STAR_PATH } from './carnetIcons'
import { carnetSounds } from './carnetSounds'
import { starsFx } from './fx'
import { formatNumber, t } from '@shared/i18n'

type StarKind = 'full' | 'half' | 'empty'

function Star({ kind }: { kind: StarKind }) {
  return (
    <svg viewBox="0 0 24 24" className={kind !== 'empty' ? 'is-lit' : undefined} aria-hidden="true">
      {kind !== 'full' && <path className="off" d={STAR_PATH} />}
      {kind !== 'empty' && <path className={`on${kind === 'half' ? ' is-half' : ''}`} d={STAR_PATH} />}
    </svg>
  )
}

/** Les 5 étoiles d'une note sur 10 (en demi-étoiles). */
function kinds(rating: number): StarKind[] {
  return [0, 1, 2, 3, 4].map((i) => {
    const left = rating - i * 2
    return left >= 2 ? 'full' : left === 1 ? 'half' : 'empty'
  })
}

const sized = (size: number): CSSProperties => ({ ['--z' as string]: `${size}px` })

/** Une note en étoiles (null ou 0 : rien, sauf `showEmpty`, qui montre aussi les étoiles éteintes). */
export function Stars({ rating, size = 20, showEmpty = false }: { rating: number | null; size?: number; showEmpty?: boolean }) {
  if (!rating && !showEmpty) return null
  const label = rating ? t('{note} sur 5', { note: formatNumber(rating / 2) }) : t('Pas de note')
  const list = kinds(rating ?? 0).filter((kind) => showEmpty || kind !== 'empty')
  return (
    <span className="ck-stars" style={sized(size)} role="img" aria-label={label}>
      {list.map((kind, index) => (
        <Star key={index} kind={kind} />
      ))}
    </span>
  )
}

interface PickerProps {
  value: number | null
  onChange: (rating: number | null) => void
  size?: number
  label?: string
  /** Le premier élément choisi quand l'écran s'ouvre (la manette part de là). */
  first?: boolean
  /**
   * La note « posée » : tout de suite au clic, mais à la manette seulement quand on s'arrête (sinon le 1er cran, une
   * demi-étoile, serait déjà la note). Pour une note qui part toute seule (« Tu en as pensé quoi ? »).
   */
  onSettle?: (rating: number | null) => void
}

/** À la manette, la note est posée après tant de temps sans bouger (ou en quittant les étoiles). */
const SETTLE_MS = 900

/** Choisir une note : une jauge invisible sur les étoiles (voir en haut du fichier). */
export function StarPicker({ value, onChange, size = 30, label = t('Ta note'), first = false, onSettle }: PickerProps) {
  // Survol à la souris : les étoiles montrent la note qu'un clic donnerait
  const [hover, setHover] = useState<number | null>(null)
  const root = useRef<HTMLSpanElement>(null)
  const shown = hover ?? value ?? 0
  const settleTimer = useRef<number | null>(null)
  const pending = useRef<number | null | undefined>(undefined)
  useEffect(() => () => void (settleTimer.current && window.clearTimeout(settleTimer.current)), [])

  const settle = (next: number | null, now: boolean): void => {
    if (!onSettle) return
    if (settleTimer.current) window.clearTimeout(settleTimer.current)
    settleTimer.current = null
    pending.current = undefined
    if (now) return onSettle(next)
    pending.current = next
    settleTimer.current = window.setTimeout(() => {
      settleTimer.current = null
      pending.current = undefined
      onSettle(next)
    }, SETTLE_MS)
  }
  const commit = (next: number | null): void => {
    onChange(next)
    if (!next) return
    carnetSounds.stars(next)
    // (après le rendu : les étoiles allumées sont celles de la nouvelle note)
    requestAnimationFrame(() => root.current && starsFx(root.current, next === 10))
  }
  const valueAt = (x: number, rect: DOMRect): number => Math.max(1, Math.min(10, Math.ceil(((x - rect.left) / rect.width) * 10)))

  return (
    <span ref={root} className={`ck-pick${hover !== null ? ' is-preview' : ''}`} style={sized(size)}>
      {kinds(shown).map((kind, index) => (
        <Star key={index} kind={kind} />
      ))}
      <span className="ck-ring" aria-hidden="true" />
      <input
        type="range"
        min={0}
        max={10}
        step={1}
        value={value ?? 0}
        aria-label={label}
        aria-valuetext={value ? t('{note} sur 5', { note: formatNumber(value / 2) }) : t('Pas de note')}
        data-first={first || undefined}
        // Manette et flèches : la jauge monte ou descend d'une demi-étoile
        onChange={(event) => {
          const next = Number(event.target.value) || null
          commit(next)
          settle(next, false)
        }}
        // (on quitte les étoiles avant la fin de l'attente : la note est posée tout de suite)
        onBlur={() => pending.current !== undefined && settle(pending.current, true)}
        // Souris : la note de l'endroit cliqué (pas celle que la jauge calculerait : elle compte autrement)
        onPointerDown={(event) => {
          event.preventDefault()
          event.currentTarget.focus(focusOptions())
          const picked = valueAt(event.clientX, event.currentTarget.getBoundingClientRect())
          const next = picked === value ? null : picked
          commit(next)
          settle(next, true)
        }}
        onPointerMove={(event) => setHover(valueAt(event.clientX, event.currentTarget.getBoundingClientRect()))}
        onPointerLeave={() => setHover(null)}
      />
    </span>
  )
}

/** Le coup de cœur. */
export function Heart({ filled = true, size = 20 }: { filled?: boolean; size?: number }) {
  return (
    <span className={`ck-heart${filled ? '' : ' is-empty'}`} style={sized(size)} aria-hidden="true">
      <svg viewBox="0 0 24 24">
        <path d={HEART_PATH} />
      </svg>
    </span>
  )
}

/** Les points cachés d'un bouton « J'aime », qui jaillissent quand on aime (fx.ts : heartFx). */
export function Burst() {
  return (
    <span className="ck-burst" aria-hidden="true">
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <i key={i} />
      ))}
    </span>
  )
}
