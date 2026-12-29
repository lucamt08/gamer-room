// « Un seul trait » : des choses POSÉES sur le trait, comme sur une étagère (playlists, amis, sorties du son). Gauche et
// droite passent de l'une à l'autre, le trait s'allume jusqu'à celle qu'on vise, et son nom s'écrit dessous. Une longue
// rangée glisse pour garder le choix à l'écran.
import { useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { t } from '@shared/i18n'
import { clamp, setStyle, Spring } from '../motion'
import { useLine, useLineTools, type Line } from './line'

export interface ShelfItem {
  id: string
  /** Sa largeur, en cqh. */
  width: number
  picture: ReactNode
  /** Son allure (trait.css). */
  look: 'cover' | 'face' | 'icon'
  name: string
  about?: string
  /** Allumée (celle qui joue, la sortie qui sert…). */
  lit?: boolean
  /** Ce que fait « Valider », en un mot ('' : rien). */
  does?: string
  press?: () => void
}

interface Props {
  items: ShelfItem[]
  gap?: number
  /** Celle qu'on vise en arrivant. */
  start?: string
  /** Le trait ondule (la partie vocale) : reçoit la place du milieu de chaque chose, en cqh. */
  wave?: (x: number, now: number, places: Map<string, number>) => number
  frame?: Line['frame']
}

export function Shelf({ items, gap = 2.4, start, wave, frame }: Props): ReactElement {
  const { length, unit } = useLineTools()
  const [aimed, setAimed] = useState(start ?? items[0]?.id)
  const at = Math.max(0, items.findIndex((one) => one.id === aimed))
  const row = useRef<HTMLDivElement>(null)
  const captions = useRef<(HTMLDivElement | null)[]>([])
  const widths = useRef<number[]>([])
  const [slide] = useState(() => new Spring(0, 12))
  const fresh = useRef(true)

  // La place de chacune, l'une après l'autre
  const lefts: number[] = []
  let total = 0
  for (const one of items) {
    lefts.push(total)
    total += one.width + gap
  }
  total -= gap

  const place = (): void => {
    const room = length()
    const one = items[at]
    slide.to(!one || total <= room ? 0 : -clamp(lefts[at] + one.width / 2 - room * 0.42, 0, total - room))
    if (fresh.current) slide.jump(slide.target)
    fresh.current = false
  }
  const draw = (dt: number): void => {
    place()
    const x = slide.step(dt)
    setStyle(row.current, 'transform', `translate3d(${x.toFixed(2)}cqh,0,0)`)
    // La légende reste sous sa chose, sans jamais sortir de l'écran
    captions.current.forEach((caption, i) => {
      const left = clamp((lefts[i] ?? 0) + x, 0, Math.max(0, length() - (widths.current[i] ?? 0)))
      setStyle(caption, 'transform', `translate3d(${left.toFixed(2)}cqh,0,0)`)
    })
  }
  useLayoutEffect(() => {
    widths.current = captions.current.map((caption) => (caption?.offsetWidth ?? 0) / unit())
    draw(0)
  })

  const choose = (i: number): void => {
    if (items[i]) setAimed(items[i].id)
  }
  const places = new Map(items.map((one, i) => [one.id, lefts[i] + one.width / 2]))
  useLine(
    {
      lit: () => (items[at] ? lefts[at] + items[at].width + slide.target : 'word'),
      left: () => choose(at - 1),
      right: () => choose(at + 1),
      confirm: () => items[at]?.press?.(),
      frame: (dt, now) => {
        draw(dt)
        frame?.(dt, now)
      },
      wave: wave && ((x, now) => wave(x - slide.value, now, places))
    },
    { confirm: items[at]?.does ?? '', turn: items.length > 1 ? t('Choisir') : '' }
  )
  return (
    <div className="tr-line">
      <div className="tr-over tr-window">
        <div ref={row} className="tr-shelf">
          {items.map((one, i) => (
            <button
              key={one.id}
              type="button"
              tabIndex={-1}
              className={`tr-thing is-${one.look}${i === at ? ' is-on' : ''}${one.lit ? ' is-lit' : ''}`}
              style={{ width: `${one.width}cqh`, left: `${lefts[i]}cqh` }}
              aria-label={one.name}
              onPointerMove={(event) => (event.movementX || event.movementY) && i !== at && choose(i)}
              onClick={() => (i === at ? one.press?.() : choose(i))}
            >
              {one.picture}
            </button>
          ))}
        </div>
      </div>
      <div className="tr-under">
        {items.map((one, i) => (
          <div
            key={one.id}
            ref={(node) => {
              captions.current[i] = node
            }}
            className={`tr-cap${i === at ? ' is-on' : ''}`}
          >
            <b>{one.name}</b>
            {one.about && <span>{one.about}</span>}
          </div>
        ))}
      </div>
    </div>
  )
}
