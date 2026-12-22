// Le CONTENU du carnet, commun à la page en plein écran (pages/CarnetPage.tsx) et à la fenêtre des DA de test
// (CarnetPanel.tsx). Qui est affiché : useCarnetBook.ts.
//  - à gauche, le RAIL : Fil, Profil, À jouer, Activité (LB / RB), et « Noter un jeu » ;
//  - au milieu, l'écran du rail ; par-dessus, les écrans posés (fiche d'un jeu, carnet d'un ami, clip). Les écrans
//    du dessous restent là, cachés : en revenant (B), on retrouve l'élément d'où l'on était parti ;
//  - au-dessus de tout, les CALQUES (« Ton avis », « Noter un jeu », « Conseiller »…) et le petit message.
//
// Tout est dessiné pour un écran de 1080 lignes, puis agrandi ou réduit d'un bloc (`zoom`) à la place qu'on a : la
// page couvre l'écran, la fenêtre un peu moins. La taille est mesurée par ResizeObserver, jamais par
// getBoundingClientRect : la page du hub est rétrécie (transform) quand une fenêtre ou le bandeau s'ouvre.
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import type { CarnetBook } from './useCarnetBook'
import type { CarnetView } from './carnetView'
import { freshCount } from './feed'
import { Icon, type IconName } from './carnetIcons'
import Face from './Face'
import FeedView from './FeedView'
import ProfileView from './ProfileView'
import PileView from './PileView'
import ActivityView from './ActivityView'
import GameView from './GameView'
import ClipScreen from './ClipScreen'
import ComposeSheet from './ComposeSheet'
import PickerSheet from './PickerSheet'
import RecoSheet from './RecoSheet'
import { MoreMenu, PiocheSheet, StatusMenu } from './SmallSheets'
import { PublicSheet } from './PublicBits'
import { t } from '@shared/i18n'

interface Props {
  book: CarnetBook
  /** « Aller au jeu » : le carrousel se place sur ce jeu. */
  onGoToGame: (gameId: string) => void
  /** La hauteur pour laquelle tout est dessiné (en px), et la largeur la plus petite avant de réduire. */
  designHeight?: number
  minWidth?: number
}

const VIEWS: { id: CarnetView; label: string; icon: IconName | null }[] = [
  { id: 'feed', get label() { return t('Fil') }, icon: 'feed' },
  { id: 'profile', get label() { return t('Profil') }, icon: null },
  { id: 'pile', get label() { return t('À jouer') }, icon: 'pile' },
  { id: 'activity', get label() { return t('Activité') }, icon: 'bell' }
]

export default function CarnetSheets({ book, onGoToGame, designHeight = 1080, minWidth = 1700 }: Props) {
  const frame = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  useLayoutEffect(() => {
    const element = frame.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      if (width > 0 && height > 0) setSize({ w: width, h: height })
    })
    observer.observe(element)
    // (la 1re mesure tout de suite : offsetWidth ne compte pas le rétrécissement de la page)
    if (element.offsetWidth > 0) setSize({ w: element.offsetWidth, h: element.offsetHeight })
    return () => observer.disconnect()
  }, [])
  const zoom = size ? Math.min(size.h / designHeight, size.w / minWidth) : 1
  const stageStyle: CSSProperties | undefined = size ? { zoom, width: size.w / zoom, height: size.h / zoom } : undefined

  const { state, screens, modals } = book
  const pileCount = state ? state.mine.filter((e) => e.status === 'wishlist').length : 0
  const counts: Partial<Record<CarnetView, number>> = state ? { feed: freshCount(state) - book.freshActivity, activity: book.freshActivity } : {}

  return (
    <div className="ck-frame" ref={frame}>
      <div className="ck-stage" ref={book.stageRef} style={stageStyle}>
        {!state ? (
          <p className="ck-wait">{t('Ouverture du carnet…')}</p>
        ) : (
          <>
            <nav className="ck-rail" aria-label={t('Carnet')} data-nav-zone>
              {VIEWS.map((view) => {
                const on = book.view === view.id && screens.length === 0
                const count = counts[view.id] ?? 0
                return (
                  <button
                    key={view.id}
                    type="button"
                    className={`ck-rail-item${book.view === view.id ? ' is-on' : ''}`}
                    aria-current={on ? 'page' : undefined}
                    data-rail={view.id}
                    onClick={() => (book.view === view.id && screens.length === 0 ? undefined : book.setView(view.id))}
                  >
                    {view.icon ? <Icon name={view.icon} /> : <Face person={book.me} />}
                    {view.label}
                    {count > 0 && view.id !== book.view && <span className="ck-rail-count">{count}</span>}
                    {view.id === 'pile' && pileCount > 0 && count === 0 && <span className="ck-rail-n">{pileCount}</span>}
                  </button>
                )
              })}
              <span className="ck-rail-gap" />
              <button type="button" className="ck-btn-main" onClick={() => book.openModal({ kind: 'picker', purpose: 'rate' })}>
                <Icon name="pen" />
                {t('Noter un jeu')}
              </button>
            </nav>

            <main className="ck-main">
              {/* L'écran du rail reste là, caché, sous les écrans posés par-dessus */}
              <div className="ck-view" hidden={screens.length > 0} key={book.view}>
                {book.view === 'feed' && <FeedView book={book} />}
                {book.view === 'profile' && <ProfileView book={book} id="me" />}
                {book.view === 'pile' && <PileView book={book} />}
                {book.view === 'activity' && <ActivityView book={book} />}
              </div>
              {screens.map((screen, index) => (
                <div className={`ck-view ck-screen ck-screen-${screen.kind}`} hidden={index < screens.length - 1} key={screen.n}>
                  <button type="button" className="ck-back" onClick={() => book.back()}>
                    <Icon name="back" />
                    {t('Retour')}
                  </button>
                  {screen.kind === 'game' && <GameView book={book} game={screen.game} />}
                  {screen.kind === 'friend' && <ProfileView book={book} id={screen.id} />}
                  {screen.kind === 'clip' &&
                    (book.clip && index === screens.length - 1 ? (
                      <ClipScreen key={`${screen.owner}-${screen.id}`} book={book} clip={book.clip} />
                    ) : (
                      <p className="ck-hint ck-gone">{t("Ce clip n'existe plus.")}</p>
                    ))}
                </div>
              ))}
            </main>

            {modals.map((modal, index) => (
              <div
                key={modal.n}
                className={`ck-layer${index === modals.length - 1 ? ' is-top' : ''}${modal.leaving ? ' is-leaving' : ''}${index > 0 ? ' is-over' : ''}`}
                // (un clic à côté du calque le referme)
                onPointerDown={(event) => event.target === event.currentTarget && index === modals.length - 1 && book.closeModal()}
              >
                <div className={`ck-modal${index === modals.length - 1 ? ' is-top' : ''}`}>
                  {modal.kind === 'compose' && <ComposeSheet book={book} game={modal.game} />}
                  {modal.kind === 'picker' && <PickerSheet book={book} purpose={modal.purpose} />}
                  {modal.kind === 'reco' && <RecoSheet book={book} game={modal.game} />}
                  {modal.kind === 'status' && <StatusMenu book={book} game={modal.game} />}
                  {modal.kind === 'more' && <MoreMenu book={book} />}
                  {modal.kind === 'pioche' && <PiocheSheet book={book} gameKey={modal.key} onGoToGame={onGoToGame} />}
                  {modal.kind === 'public' && <PublicSheet book={book} />}
                </div>
              </div>
            ))}

            {book.toast && (
              <p key={book.toast.id} className="ck-toast" role="status">
                {book.toast.text.split('{}').map((part, index, parts) => (
                  <span key={index}>
                    {part}
                    {index < parts.length - 1 && <strong>{book.toast!.strong}</strong>}
                  </span>
                ))}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  )
}
