// Une rangée d'onglets avec, de chaque côté, le bouton de la manette qui y mène (LB / RB). Au clavier : Maj+Tab / Tab,
// jamais écrit à l'écran. L'onglet choisi est en gras et souligné d'un petit trait aux couleurs de la palette, qui glisse d'un
// onglet à l'autre. Sert à l'accueil (sections) et à la page « Tous les jeux » (bibliothèques).

import { useLayoutEffect, useRef, useState } from 'react'
import PadGlyph from '../components/PadGlyph'
import { t } from '@shared/i18n'

interface Props {
  labels: string[]
  active: number
  /** On joue à la manette : montrer LB / RB. */
  padUi: boolean
  onPick: (index: number) => void
  /** Les onglets sont « éteints » (on n'est pas dessus) : le trait reste, en plus discret. */
  dim?: boolean
  className?: string
}

const PadKey = ({ name }: { name: 'lb' | 'rb' }) => (
  <span className="tab-strip-key">
    <PadGlyph name={name} size={20} />
  </span>
)

export default function TabStrip({ labels, active, padUi, onPick, dim, className }: Props) {
  const row = useRef<HTMLDivElement>(null)
  // Position et largeur du trait sous l'onglet choisi (px, mesurées)
  const [bar, setBar] = useState({ left: 0, width: 0 })

  useLayoutEffect(() => {
    const tab = row.current?.children[active] as HTMLElement | undefined
    if (tab) setBar({ left: tab.offsetLeft + tab.offsetWidth / 2, width: Math.min(32, tab.offsetWidth) })
  }, [active, labels.join('|')])

  return (
    <nav className={`tab-strip${dim ? ' tab-strip-dim' : ''}${className ? ` ${className}` : ''}`}>
      {padUi && <PadKey name="lb" />}
      <div className="tab-strip-row" ref={row}>
        {labels.map((label, index) => (
          <button
            key={index}
            type="button"
            tabIndex={-1}
            className={`tab-strip-tab${index === active ? ' tab-strip-active' : ''}`}
            onClick={() => onPick(index)}
          >
            {label}
          </button>
        ))}
        <span className="tab-strip-bar" style={{ left: bar.left - bar.width / 2, width: bar.width }} />
      </div>
      {padUi && <PadKey name="rb" />}
    </nav>
  )
}
