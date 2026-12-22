// Lecteur d'articles du menu Nouveautés : une barre (retour, titre de la page) et une place vide dessous.
// Le processus principal pose la vraie page web dans cette place (main/news/newsReader.ts) : on lui envoie
// donc sa position et sa taille dès qu'elles changent, comme le panneau des fenêtres (LauncherPanel.tsx).
//
// Manette : haut / bas (et stick droit) font défiler la page, B revient à la liste (NewsPanel.tsx, onAction).
import { useEffect, useRef, useState } from 'react'
import type { NewsReaderState } from '@shared/types'
import { t } from '@shared/i18n'
import ControlHints from './ControlHints'

/** Place d'un élément dans la fenêtre, sans les animations en cours (voir LauncherPanel.tsx, même calcul). */
function layoutRect(el: HTMLElement): { x: number; y: number; width: number; height: number } {
  let x = 0
  let y = 0
  for (let node: HTMLElement | null = el; node; node = node.offsetParent as HTMLElement | null) {
    x += node.offsetLeft - node.scrollLeft
    y += node.offsetTop - node.scrollTop
  }
  return { x, y, width: el.offsetWidth, height: el.offsetHeight }
}

interface Props {
  url: string
  /** Titre connu avant le chargement (celui de l'article ou du jeu) */
  title: string
  onClose: () => void
}

export default function NewsReader({ url, title, onClose }: Props) {
  const slotRef = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<NewsReaderState>({ open: true, title: '', loading: true, canGoBack: false })

  // Ouvre la page, et la ferme quand le lecteur disparaît (retour à la liste, fenêtre fermée)
  useEffect(() => {
    void window.api.openNewsReader(url)
    return () => void window.api.closeNewsReader()
  }, [url])

  // Fermé par le main (Échap dans la page) : retour à la liste
  useEffect(
    () =>
      window.api.onNewsReader((next) => {
        if (next.open) setState(next)
        else onClose()
      }),
    [onClose]
  )

  // Envoie la place du lecteur au main (à l'ouverture, puis à chaque changement de taille)
  useEffect(() => {
    const slot = slotRef.current
    if (!slot) return
    const send = (): void => void window.api.setNewsReaderSlot(layoutRect(slot))
    send()
    const observer = new ResizeObserver(send)
    observer.observe(slot)
    window.addEventListener('resize', send)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', send)
    }
  }, [url])

  return (
    <div className="news-reader">
      <div className="news-reader-bar">
        <button className="btn btn-ghost" onClick={onClose} title={t('Revenir à la liste (Échap, B à la manette)')}>
          {t('← Retour')}
        </button>
        {state.canGoBack && (
          <button className="btn btn-ghost" onClick={() => void window.api.newsReaderBack()} title={t('Page précédente (Alt + ←)')}>
            {t('Page précédente')}
          </button>
        )}
        <span className="news-reader-title">{state.title || title}</span>
        {state.loading && <span className="news-reader-loading">{t('Chargement…')}</span>}
        <ControlHints
          placement="inline"
          className="news-reader-help"
          hints={[
            { pad: 'dpad-v', keys: ['↑↓', 'molette'], label: t('Défiler') },
            { pad: 'face-right', keys: [t('Échap')], label: t('Retour') }
          ]}
        />
      </div>
      <div ref={slotRef} className="news-reader-slot">
        <span className="hint">{t('Chargement de la page…')}</span>
      </div>
    </div>
  )
}
