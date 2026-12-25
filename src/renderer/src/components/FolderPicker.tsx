// Choisir un dossier SANS quitter Gamer Room, dans la carte « Installer » (InstallCard.tsx) ou quand le programme du panneau en
// demande un (FolderCard.tsx) : les disques du PC, puis leurs dossiers. Gamer Room écrit ensuite ce choix lui-même dans la
// fenêtre de Windows du programme, qui reste cachée (main/installCard/answerBox.ts, main/folderWindow.ts).
//
//  - A (ou un clic) ouvre un dossier ; tout en haut de la liste, « Choisir ce dossier » ;
//  - B (ou la flèche) remonte d'un dossier, puis revient à la carte.

import { useEffect, useRef, useState, type MutableRefObject, type ReactNode } from 'react'
import type { FolderListing } from '@shared/install'
import { formatSize } from '@shared/playtime'
import { t } from '@shared/i18n'
import type { NavAction } from '../input/actions'
import { focusElement, moveFocus } from '../input/focusNav'
import { playBack } from '../uiSounds'

interface Props {
  visible: boolean
  actionRef: MutableRefObject<((action: NavAction) => void) | null>
  onPick: (folder: string) => void
  onBack: () => void
  /** Sous la liste (FolderCard.tsx : « Voir la fenêtre de Windows ») */
  children?: ReactNode
}

export default function FolderPicker({ visible, actionRef, onPick, onBack, children }: Props) {
  const rootRef = useRef<HTMLDivElement>(null)
  const [listing, setListing] = useState<FolderListing | null>(null)
  /** Le dossier qu'on vient de quitter en remontant : le choix se repose dessus */
  const from = useRef<string | null>(null)
  /** La dernière demande : une réponse en retard ne remplace pas la bonne */
  const asked = useRef(0)

  const open = async (path: string | null, leaving: string | null = null): Promise<void> => {
    const number = ++asked.current
    const next = await window.api.listFolders(path)
    if (number !== asked.current) return
    from.current = leaving
    setListing(next)
  }
  useEffect(() => {
    if (visible) void open(null)
    else asked.current++
  }, [visible])

  // Une nouvelle liste : le choix va sur le dossier qu'on vient de quitter, sinon sur la première ligne
  useEffect(() => {
    const root = rootRef.current
    if (!visible || !root || !listing) return
    const rows = [...root.querySelectorAll<HTMLElement>('.install-row')]
    const target = rows.find((row) => row.dataset.path === from.current) ?? rows[0]
    if (target) focusElement(target)
  }, [listing, visible])

  const back = (): void => {
    playBack()
    if (!listing?.path) onBack()
    else void open(listing.parent, listing.path)
  }

  useEffect(() => {
    if (!visible) return
    actionRef.current = (action) => {
      const root = rootRef.current
      if (action === 'back') return back()
      const focused = root?.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null
      if (!root || !focused) return
      if (action === 'up' || action === 'down') moveFocus(root, focused, action, false)
      else if (action === 'confirm') focused.click()
    }
    return () => {
      actionRef.current = null
    }
  })

  const path = listing?.path ?? null
  const free = formatSize(listing?.freeBytes)
  return (
    <div ref={rootRef} className={`install-page install-picker${visible ? '' : ' is-away'}`} inert={!visible}>
      <button className="install-picker-head" onClick={back} aria-label={t('Retour')}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="install-picker-path">{path ?? t('Choisis un disque')}</span>
        {free && <span className="install-row-free">{t('{taille} libres', { taille: free })}</span>}
      </button>
      <div className="install-folders">
        {path && (
          <button className="install-row install-row-pick" onClick={() => onPick(path)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 12.6l4.6 4.6L19 7.4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {t('Choisir ce dossier')}
          </button>
        )}
        {listing?.folders.map((folder) => (
          <button key={folder.path} className="install-row" data-path={folder.path} onClick={() => void open(folder.path)}>
            {path ? <FolderIcon /> : <DriveIcon />}
            <span className="install-row-name">{folder.name}</span>
            {folder.freeBytes !== null && (
              <span className="install-row-free">{t('{taille} libres', { taille: formatSize(folder.freeBytes) || t('0 Go') })}</span>
            )}
          </button>
        ))}
        {listing && listing.folders.length === 0 && <p className="install-folders-empty">{t('Pas de dossier ici')}</p>}
      </div>
      {children}
    </div>
  )
}

function FolderIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.4h7a2 2 0 0 1 2 2v7.6a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  )
}

function DriveIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 13.5h16v4.2a1.8 1.8 0 0 1-1.8 1.8H5.8a1.8 1.8 0 0 1-1.8-1.8zM4 13.5l2.3-7.7A1.8 1.8 0 0 1 8 4.5h8a1.8 1.8 0 0 1 1.7 1.3l2.3 7.7M16.5 16.5h.01" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
