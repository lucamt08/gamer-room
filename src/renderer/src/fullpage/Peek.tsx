// « Voir mon hub » : la page des Paramètres s'efface un instant, pour regarder ce qu'on vient de changer. N'importe quelle touche, ou
// un clic, la ramène. (App.tsx met alors le hub sur les jeux.)
import { useEffect, useRef, useState, type ReactElement } from 'react'
import { createPortal } from 'react-dom'
import { t } from '@shared/i18n'
import ControlHints from '../components/ControlHints'
import { useFrameOf } from '../panels/frame'
import { peekAtHub } from './pageState'

/** La touche qui l'a ouvert ne le referme pas aussitôt (ms). */
const SETTLE_MS = 350

export function Peek({ onEnd }: { onEnd: () => void }): ReactElement | null {
  const { keys, arrive } = useFrameOf()
  const [page] = useState(() => document.querySelector<HTMLElement>('.fp'))
  const end = useRef(onEnd)
  end.current = onEnd
  const comeBack = useRef(arrive)
  comeBack.current = arrive
  useEffect(() => {
    const before = keys.current
    const since = performance.now()
    peekAtHub(true)
    keys.current = () => {
      if (performance.now() - since > SETTLE_MS) end.current()
      return true
    }
    return () => {
      keys.current = before
      peekAtHub(false)
      // (cachée, la page avait perdu son choix : il revient sur « Voir mon hub »)
      comeBack.current(page?.querySelector<HTMLElement>('.fp-main') ?? null, 'peek')
    }
  }, [keys, page])
  if (!page) return null
  return createPortal(
    <button type="button" className="fp-eye" tabIndex={-1} onClick={onEnd}>
      <span>{t('Voilà ton hub. Clique n’importe où pour revenir aux réglages.')}</span>
      <ControlHints hints={[{ pad: 'face-right', keys: [t('Échap')], label: t('Revenir aux réglages') }]} />
    </button>,
    page
  )
}
