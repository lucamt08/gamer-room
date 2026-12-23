// Panneau « fenêtre dans Gamer Room » : la VRAIE fenêtre d'un autre programme (Steam, Epic…, une question
// pendant un lancement) est montrée au milieu de ce panneau. Affiché par le hub (App.tsx) ou par l'écran de
// chargement (CurtainApp.tsx) : toujours le même rendu, partout.
//
// Le panneau est une « vitrine de verre » : la fenêtre au milieu, dans un cadre ; ses boutons en grosses tuiles
// dessous. Par-dessus la fenêtre, le main pose un masque (main/panelMask.ts, components/PanelMask.tsx) : sa
// bande cache la barre de titre de la fenêtre et son cadre arrondit les coins.
//
// Le cadre du milieu (.launcher-slot) est une place vide : le main y pose la fenêtre de l'autre programme
// (voir main/launcherEmbed.ts). On lui envoie donc la position et la taille de ce cadre dès qu'elles changent.
// Gamer Room ne voit pas ce qui est tapé dans la fenêtre (mot de passe…) : c'est celle de l'autre programme.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { claimTrigger, morphIn, morphOut } from './morph'
import type { LauncherPanelState, PanelPadState } from '@shared/types'
import { t } from '@shared/i18n'
import { ControlKey } from './ControlHints'
import PadGlyph from './PadGlyph'

/**
 * L'état du panneau, envoyé par le processus principal. Fermé : il est retiré tout de suite, et se rétracte
 * dans le bouton qui l'a ouvert (morphOut), comme les autres fenêtres du hub.
 */
export function useLauncherPanel(): { state: LauncherPanelState; closing: boolean } | null {
  const [panel, setPanel] = useState<{ state: LauncherPanelState; closing: boolean } | null>(null)
  useEffect(() => window.api.onLauncherPanel((state) => setPanel(state.open ? { state, closing: false } : null)), [])
  return panel
}

/**
 * Place et taille d'un élément SANS les animations en cours : la vitrine naît du bouton en grandissant
 * (morphIn, une mise à l'échelle) ; getBoundingClientRect donnerait sa taille d'un instant, toute petite.
 */
function layoutRect(el: HTMLElement): { x: number; y: number; width: number; height: number } {
  let x = 0
  let y = 0
  for (let node: HTMLElement | null = el; node; node = node.offsetParent as HTMLElement | null) {
    x += node.offsetLeft
    y += node.offsetTop
  }
  return { x, y, width: el.offsetWidth, height: el.offsetHeight }
}

interface Props {
  state: LauncherPanelState
  /** En train de se fermer (fondu) */
  closing?: boolean
}

export default function LauncherPanel({ state, closing = false }: Props) {
  const slotRef = useRef<HTMLDivElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)

  // Hub : tant que la fenêtre n'est pas prête (elle se prépare derrière le hub), la vitrine est INVISIBLE
  // (mais à sa place : le main y pose la fenêtre). Le bouton cliqué (« Installer »…) est retenu tout de suite
  // et montre qu'on attend ; quand c'est prêt, la vitrine en naît, comme les Paramètres, et s'y rétracte à la
  // fermeture. La fenêtre apparaît dans la vitrine juste après (main/launcherEmbed.ts, revealWindow).
  const triggerRef = useRef<HTMLElement | null | undefined>(undefined)
  useLayoutEffect(() => {
    if (triggerRef.current === undefined) triggerRef.current = claimTrigger()
    const trigger = triggerRef.current
    if (!state.ready) trigger?.classList.add('panel-trigger-waiting')
    return () => trigger?.classList.remove('panel-trigger-waiting')
  }, [state.ready])
  useLayoutEffect(() => {
    if (!state.ready) return
    const root = rootRef.current!
    const card = cardRef.current!
    morphIn(card, false, triggerRef.current ?? null)
    return () => morphOut(root, card)
  }, [state.ready])
  // La manette dans le panneau (aide + boutons de la fenêtre), envoyée par main/panelGamepad.ts
  const [pad, setPad] = useState<PanelPadState | null>(null)
  useEffect(() => window.api.onLauncherPanelPad(setPad), [])

  // Taille du cadre : celle de la fenêtre (pixels réels → pixels CSS), sans dépasser l'écran
  const ratio = window.devicePixelRatio || 1
  const width = state.width ? state.width / ratio : 960
  const height = state.height ? state.height / ratio : 600

  // Envoie la place du cadre au main (à l'ouverture, quand la fenêtre change de taille, quand le cadre bouge)
  useEffect(() => {
    const slot = slotRef.current
    if (!slot || closing) return
    const send = (): void => void window.api.setLauncherPanelSlot(layoutRect(slot))
    send()
    const observer = new ResizeObserver(send)
    observer.observe(slot)
    window.addEventListener('resize', send)
    // (Le cadre change de taille en douceur, transition CSS : sa place finale est renvoyée à la fin)
    const settled = setTimeout(send, 450)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', send)
      clearTimeout(settled)
    }
  }, [state.phase, width, height, closing])

  // Tant que la fenêtre n'est pas montrée (elle se prépare derrière le hub), le cadre affiche l'attente
  const waiting = !state.shown
  const snapshot = state.snapshot

  // Place au-dessus de la fenêtre pour la bande du masque (main/panelMask.ts) ; pendant l'attente, la même
  // place à peu près, où le panneau écrit lui-même le titre
  const frameTop = state.frameTop ? state.frameTop / ratio : WAITING_HEADER_CSS

  return (
    <div
      ref={rootRef}
      className={`launcher-panel${closing ? ' closing' : ''}${state.ready ? '' : ' pending'}`}
      // Clic à côté de la vitrine = Échap : on revient au hub (pas pour une question à laquelle il faut répondre)
      onMouseDown={(e) => e.target === e.currentTarget && state.canClose && void window.api.closeLauncherPanel()}
    >
      <div ref={cardRef} className="launcher-card glass">
        {/* Le cadre autour de la fenêtre : de la même couleur que le masque posé sur elle (--panel-bezel) */}
        <div className="launcher-well" style={{ paddingTop: frameTop }}>
          {waiting && (
            // (Même place que la bande du masque, qui la remplacera : par-dessus la barre de titre de la fenêtre)
            <header className="launcher-well-head" style={{ height: frameTop + state.titleBar / ratio }}>
              <StoreIcon />
              <span>{state.title}</span>
              {state.canClose && (
                <button className="panel-mask-close" onClick={() => window.api.closeLauncherPanel()}>
                  <ControlKey pad="face-right" keyName={t('Échap')} /> {t('Fermer')}
                </button>
              )}
            </header>
          )}
          <div
            ref={slotRef}
            className={`launcher-slot${snapshot ? ' with-photo' : ''}`}
            style={{ width: `min(${width}px, 94vw)`, height: `min(${height}px, calc(100vh - ${SLOT_MARGIN_CSS}px))` }}
          >
            {/* La photo de la fenêtre, pile à sa place : la vitrine naît du bouton et s'y rétracte avec Steam
                dedans, et la vraie fenêtre se pose dessus sans que ça se voie (main/launcherEmbed.ts, snapshotOf) */}
            {snapshot && (
              <img
                className="launcher-slot-photo"
                src={snapshot.url}
                alt=""
                draggable={false}
                style={{
                  left: snapshot.x / ratio,
                  top: snapshot.y / ratio,
                  width: snapshot.width / ratio,
                  height: snapshot.height / ratio
                }}
              />
            )}
            {/* Visible seulement tant que la fenêtre n'est pas posée par-dessus */}
            {waiting && !closing && !snapshot && (
              <div className="launcher-slot-waiting">
                <span className="launcher-waiting-icon">
                  <StoreIcon />
                </span>
                {/* Le launcher s'est fermé pour se mettre à jour : on attend sa nouvelle fenêtre (launcherEmbed.ts) */}
                <p className="hint">
                  {state.restarting ? t('{store} redémarre (une mise à jour, sûrement)…', { store: state.store }) : t('Ouverture de {store}…', { store: state.store })}
                </p>
              </div>
            )}
          </div>
        </div>

        <PadFooter pad={closing ? null : pad} state={state} />
      </div>
    </div>
  )
}

/** Place laissée au-dessus du cadre pendant l'attente (pixels CSS), à peu près celle de la bande du masque */
const WAITING_HEADER_CSS = 50
/**
 * Hauteur de l'écran gardée pour le reste du panneau (pixels CSS) : bande du haut, gros boutons, aide, marges.
 * La même que SLOT_HEADER_CSS dans main/launcherEmbed.ts.
 */
const SLOT_MARGIN_CSS = 300


/** L'icône « magasin » quand on n'a pas celle du programme */
function StoreIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 7h16l-1.2 11.2a2 2 0 0 1-2 1.8H7.2a2 2 0 0 1-2-1.8L4 7z" />
      <path d="M9 7V5.5a3 3 0 0 1 6 0V7" />
    </svg>
  )
}

/** L'enveloppe de « Mes mails » */
function MailIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="M4 8l8 6 8-6" />
    </svg>
  )
}

/** Un dessin pour un bouton de la fenêtre, d'après son nom (sinon une flèche) */
function TileIcon({ name }: { name: string }) {
  const n = name.toLowerCase()
  const path = /install|télécharg|download|mettre à jour|update/.test(n)
    ? 'M12 4v12M6 10l6 6 6-6M5 20h14'
    : /annuler|cancel|non\b|no\b|refuser|quitter|fermer|close/.test(n)
      ? 'M6 6l12 12M18 6L6 18'
      : /oui|yes|ok\b|accepter|accept|continuer|confirmer|j.accepte/.test(n)
        ? 'M5 12.5l4.5 4.5L19 7.5'
        : /jouer|play|lancer/.test(n)
          ? 'M8 5l11 7-11 7z'
          : 'M5 12h14M13 6l6 6-6 6'
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={path} />
    </svg>
  )
}

/**
 * Sous la fenêtre : ses boutons en grosses tuiles de verre (lus dans la fenêtre, voir main/panelGamepad.ts :
 * la croix en choisit un, A appuie, ou un clic), « Mes mails », « Ouvrir à part », puis l'aide de la manette.
 * Quand Gamer Room pose une question (« Où sont tes mails ? », `pad.choice`), les tuiles sont ses réponses. Sans manette,
 * le rappel que c'est la vraie fenêtre du programme. La rangée de tuiles a une hauteur fixe : la fenêtre ne
 * bouge pas quand des boutons apparaissent.
 */
function PadFooter({ pad, state }: { pad: PanelPadState | null; state: LauncherPanelState }) {
  const choosing = !!pad && pad.connected && pad.mode === 'buttons'
  const buttons = pad?.buttons ?? []
  /** Question de Gamer Room en cours (son titre) : les tuiles sont ses réponses, rien d'autre à côté */
  const asking = pad?.choice ?? null
  return (
    // (classes pour la DA principale, theme/da-classic.css : seule la légende y reste, sauf pour une question)
    <footer className={`launcher-pad${asking ? ' asking' : ''}`}>
      <div className="launcher-pad-buttons">
        {buttons.map((name, index) => (
          <button
            key={`${index}-${name}`}
            className={`launcher-tile launcher-tile-window${choosing && index === pad!.selected ? ' selected' : ''}`}
            onClick={() => window.api.pressLauncherPanelButton(index)}
          >
            {asking ? <MailIcon /> : <TileIcon name={name} />}
            <span>{name}</span>
            {choosing && index === pad!.selected && <PadGlyph name="face-down" size={16} />}
          </button>
        ))}
        {/* « Mes mails » : un code reçu par mail pendant une connexion se lit ici, sans quitter Gamer Room
            (main/panelMail.ts). La boîte mail s'ouvre dans le navigateur du joueur, montrée dans ce panneau. */}
        {!asking && state.shown && (
          <button
            className="launcher-tile launcher-tile-mail"
            onClick={() => window.api.openLauncherPanelMail()}
            title={t('Lire un code reçu par mail, sans quitter Gamer Room')}
          >
            <MailIcon />
            <span>{t('Mes mails')}</span>
          </button>
        )}
        {!asking && state.canDetach && state.phase === 'embedded' && (
          <button
            className="launcher-tile launcher-tile-detach"
            onClick={() => window.api.closeLauncherPanel(true)}
            title={t('Afficher la fenêtre normalement, en dehors de Gamer Room')}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="4" y="4" width="16" height="16" rx="3" />
              <path d="M14 4h6v6M20 4l-8 8" />
            </svg>
            <span>{t('Ouvrir à part')}</span>
          </button>
        )}
      </div>
      {asking ? (
        // Question de Gamer Room : la manette choisit une réponse (ou un clic sur une tuile)
        <p className="launcher-pad-help">
          <span className="active">{asking}</span>
          {pad?.connected ? (
            <>
              <span>
                <PadGlyph name="dpad" size={18} /> {t('Choisir')}
                <PadGlyph name="face-down" size={18} /> {t('Valider')}
              </span>
              <span>
                <PadGlyph name="face-right" size={18} /> {t('Annuler')}
              </span>
            </>
          ) : (
            <span>{t('Clique sur ta messagerie')}</span>
          )}
          <span>{t('Ça se change dans Paramètres → Général. Gamer Room ne lit jamais tes mails.')}</span>
        </p>
      ) : pad?.connected && pad.keyboard ? (
        // Clavier virtuel ouvert (main/panelKeyboard.ts) : la manette écrit, elle ne vise plus ; il a sa propre aide
        <p className="launcher-pad-help">
          <span className="active">
            <PadGlyph name="face-right" size={18} /> {t('Fermer le clavier pour viser à nouveau')}
          </span>
        </p>
      ) : pad?.connected ? (
        <p className="launcher-pad-help">
          {/* (icônes de la manette, le bouton à presser allumé : PadGlyph.tsx) */}
          <span className={pad.mode === 'mouse' ? 'active' : ''}>
            {/* A ne clique qu'après avoir visé (voir main/panelGamepad.ts) */}
            <PadGlyph name="stick-left" size={18} /> {pad.aimed ? t('Curseur') : t('Viser d’abord')}
            <PadGlyph name="face-down" size={18} /> {t('Cliquer')}
          </span>
          <span className={choosing ? 'active' : ''}>
            <PadGlyph name="dpad" size={18} /> {pad.buttons.length > 0 ? t('Choisir un bouton') : t('Aller aux boutons')}
          </span>
          <span>
            <PadGlyph name="face-left" size={18} /> {t('Clic droit')}
            <PadGlyph name="stick-right" size={18} /> {t('Défiler')}
          </span>
          <span>
            {/* Écrire dans la fenêtre (identifiant, code…) : cliquer dans la zone de texte, puis ce bouton */}
            <PadGlyph name="face-up" size={18} /> {t('Clavier')}
          </span>
          <span>
            {/* Un code reçu par mail : la boîte mail s'ouvre dans le panneau, B ramène ici */}
            <PadGlyph name="menu" size={18} /> {t('Mes mails')}
          </span>
          <span>
            <PadGlyph name="face-right" size={18} /> {state.summoned ? t('Revenir à {magasin}', { magasin: state.store }) : pad.canClose ? t('Fermer') : t('Annuler')}
          </span>
        </p>
      ) : (
        <p className="launcher-pad-help">
          {state.summoned ? (
            // (Fenêtre d'un autre programme, appelée par le launcher : main/summonedWindows.ts)
            <>
              {t('{magasin} a ouvert cette fenêtre pour toi. Gamer Room ne voit pas ce que tu y tapes, et la remettra à sa place sans la fermer.', {
                magasin: state.store
              })}{' '}
              <ControlKey pad="face-right" keyName={t('Échap')} /> {t('Revenir à {magasin}', { magasin: state.store })}
            </>
          ) : (
            <>
              {t("C'est la vraie fenêtre de {store} : ce que tu y tapes (identifiant, mot de passe) va directement à {store}, Gamer Room ne le voit pas. À la manette, un clavier s'ouvre pour y écrire.", { store: state.store })}
            </>
          )}
        </p>
      )}
    </footer>
  )
}
