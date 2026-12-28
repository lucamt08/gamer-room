// Panneau « fenêtre dans Gamer Room » : la VRAIE fenêtre d'un autre programme (Steam, Epic…, une question
// pendant un lancement) est montrée au milieu de ce panneau. Affiché par le hub (App.tsx) ou par l'écran de
// chargement (CurtainApp.tsx) : toujours le même rendu, partout.
//
// La fenêtre est au milieu, dans un cadre ; ses boutons en grosses tuiles dessous. Par-dessus la fenêtre, le main pose
// un masque (main/panelMask.ts, components/PanelMask.tsx) : sa bande cache la barre de titre de la fenêtre et son
// cadre arrondit les coins. Le panneau dessine EXACTEMENT le même cadre dessous.
//
// Il apparaît comme une « mise au point » (choix d'Isaac, docs/decisions/0063-…) : sur place, à sa taille finale, avec une
// photo de la fenêtre dedans, il passe de flou à net pendant que le hub se floute derrière (styles.css). Rien ne grandit,
// ne glisse ni ne recule. Un cadre ne change jamais de fenêtre : il s'efface, et un autre apparaît (LauncherPanelState.view).
//
// Installer un jeu : à la place de la fenêtre du magasin, la CARTE de Gamer Room (InstallCard.tsx). Le cadre de la
// fenêtre est déjà prêt derrière, invisible, au cas où le magasin demanderait autre chose. Pareil quand le programme montré
// ouvre la fenêtre « Choisir un dossier » de Windows : le dossier se choisit dans une carte de Gamer Room (FolderCard.tsx). Et
// une petite question (« Ta manette n'est pas compatible… OK ») est posée par Gamer Room, avec ses mots (QuestionCard.tsx).
//
// Au milieu du cadre (.launcher-slot), une place vide : le main y pose la fenêtre de l'autre programme
// (voir main/launcherEmbed.ts). On lui envoie donc la position et la taille de cette place dès qu'elles changent.
// Gamer Room ne voit pas ce qui est tapé dans la fenêtre (mot de passe…) : c'est celle de l'autre programme.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { breathe, claimTrigger } from './morph'
import type { Game, LauncherPanelState, PanelPadState } from '@shared/types'
import { t } from '@shared/i18n'
import ControlHints, { ControlKey } from './ControlHints'
import FolderCard from './FolderCard'
import InstallCard, { type PanelActionRef } from './InstallCard'
import PadGlyph from './PadGlyph'
import PanelHead from './PanelHead'
import PanelPhoto from './PanelPhoto'
import PanelWaiting from './PanelWaiting'
import QuestionCard from './QuestionCard'
import type { ShownPanel } from './useLauncherPanel'

/** Un clic à côté, moins de … ms après l'ouverture, ne ferme rien : c'est la fin d'un double-clic sur « Installer » */
const DOUBLE_CLICK_MS = 600

interface Props {
  panel: ShownPanel
  /** Les cartes de Gamer Room : les jeux (pour la jaquette), et de quoi leur passer les touches et la manette */
  games?: Game[]
  actionRef?: PanelActionRef
  /** Écran de chargement : ne pas répondre à une question annule le lancement */
  onCancelLaunch?: () => void
}

export default function LauncherPanel({ panel, games, actionRef, onCancelLaunch }: Props) {
  const { state, closing, leaving, waiting } = panel
  const openedAt = useRef(performance.now())

  // Tant que la fenêtre n'est pas prête (elle se prépare derrière le hub), le panneau ne se voit pas : le bouton
  // cliqué (« Installer »…) montre qu'on attend, il « respire ». Si ça dure, un message prend la suite (PanelWaiting.tsx).
  const seen = state.ready || waiting
  const triggerRef = useRef<HTMLElement | null | undefined>(undefined)
  useLayoutEffect(() => {
    if (triggerRef.current === undefined) triggerRef.current = claimTrigger()
    if (triggerRef.current && !seen) return breathe(triggerRef.current)
  }, [seen])

  const visible = seen && !closing
  // La carte « Installer ». Partie, elle s'efface telle qu'elle était
  const lastCard = useRef<LauncherPanelState | null>(null)
  if (state.card) lastCard.current = state
  const withCard = lastCard.current
  // Le choix d'un dossier : pareil. (Chaque demande a sa propre carte : elle repart de la liste des disques)
  const folderAsks = useRef({ count: 0, open: false, state })
  const asks = folderAsks.current
  if (state.folder) {
    if (!asks.open) asks.count++
    asks.state = state
  }
  asks.open = state.folder
  // Une question du programme : pareil
  const lastQuestion = useRef<LauncherPanelState | null>(null)
  if (state.question) lastQuestion.current = state
  const withQuestion = lastQuestion.current
  const ourCard = !!state.card || !!state.question || state.folder
  // (Écran de chargement : un seul jeu, celui qui se lance)
  const gameOf = (from: LauncherPanelState): Game | undefined => (onCancelLaunch ? games?.[0] : games?.find((game) => game.id === from.game?.id))
  return (
    <div
      className={`launcher-panel${visible ? ' visible' : ''}${closing ? ' closing' : ''}`}
      // Clic à côté de la fenêtre = Échap : on revient au hub (pas quand ça annulerait le lancement : un clic à côté est vite arrivé).
      // Seulement si on VOIT une fenêtre : pendant l'attente, un 2e clic sur « Installer » (il tombe ici) annulait tout.
      onMouseDown={(e) => {
        if (e.target !== e.currentTarget || closing || !state.canClose || state.quits || (state.question && onCancelLaunch)) return
        const early = performance.now() - openedAt.current < DOUBLE_CLICK_MS
        if (state.folder) void window.api.answerFolder(null) // (on revient à la fenêtre du programme)
        else if (state.framed || ((state.card || state.question) && !early)) void window.api.closeLauncherPanel()
      }}
    >
      {/* Sous les cadres : celui qui apparaît le recouvre */}
      <PanelWaiting state={state} visible={visible && !state.framed && !ourCard} />
      {withCard && (
        <InstallCard
          state={withCard}
          card={withCard.card!}
          game={gameOf(withCard)}
          visible={visible && !!state.card}
          actionRef={actionRef}
        />
      )}
      {asks.count > 0 && <FolderCard key={`folder-${asks.count}`} game={gameOf(asks.state)} visible={visible && state.folder} actionRef={actionRef} />}
      {withQuestion && (
        <QuestionCard
          question={withQuestion.question!}
          game={gameOf(withQuestion)}
          visible={visible && !!state.question}
          actionRef={actionRef}
          onBack={onCancelLaunch ?? (() => void window.api.closeLauncherPanel())}
        />
      )}
      {visible && ourCard && (
        <ControlHints
          hints={[
            { pad: 'dpad', keys: ['↑↓←→'], label: t('Choisir') },
            { pad: 'face-down', keys: [t('Entrée')], label: t('Valider') },
            { pad: 'face-right', keys: [t('Échap')], label: state.question ? t('Annuler') : t('Retour') }
          ]}
        />
      )}
      {leaving && <PanelCard key={leaving.view} state={leaving} out />}
      <PanelCard key={state.view} state={state} out={closing} />
    </div>
  )
}

/** Taille et cadre d'une fenêtre qu'on ne connaît pas encore (rien ne se voit : seule sa place compte) */
const UNKNOWN = { width: 960, height: 600, frame: { left: 10, top: 50, right: 10, bottom: 10, header: 50 } }

/**
 * Une fenêtre dans son cadre, avec ses boutons et la légende dessous. `out` : elle s'efface, telle qu'elle est (plus
 * rien ne change dedans, le main n'y pose plus de fenêtre).
 */
function PanelCard({ state, out }: { state: LauncherPanelState; out: boolean }) {
  const cardRef = useRef<HTMLDivElement>(null)
  const slotRef = useRef<HTMLDivElement>(null)

  // La manette dans le panneau (aide + boutons de la fenêtre), envoyée par main/panelGamepad.ts
  const [pad, setPad] = useState<PanelPadState | null>(null)
  useEffect(() => {
    if (out) return
    // (null : plus de fenêtre à piloter. La légende reste : elle s'effacera avec le cadre. Seulement plus de question)
    return window.api.onLauncherPanelPad((next) =>
      setPad((last) => next ?? (last?.choice ? { ...last, choice: null, buttons: [] } : last))
    )
  }, [out])

  // Les tailles viennent du main en pixels de l'écran → pixels CSS
  const ratio = window.devicePixelRatio || 1
  const known = state.frame && state.width ? { width: state.width, height: state.height, frame: state.frame } : UNKNOWN
  const width = known.width / ratio
  const height = known.height / ratio
  const { left, top, right, bottom, header } = known.frame
  const { hole, snapshot } = state

  // Envoie la place de la fenêtre au main (à l'ouverture, quand elle change de taille, quand le cadre bouge)
  useLayoutEffect(() => {
    if (out) return
    const card = cardRef.current!
    const slot = slotRef.current!
    const send = (): void => {
      alignToPixels(card, slot, ratio)
      const place = slot.getBoundingClientRect()
      void window.api.setLauncherPanelSlot({ x: place.x, y: place.y, width: place.width, height: place.height })
    }
    send()
    const observer = new ResizeObserver(send)
    observer.observe(card)
    window.addEventListener('resize', send)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', send)
    }
  }, [out, ratio, width, height, left, top, right, bottom])

  // Le main attend que ce cadre soit VRAIMENT à l'écran (sa photo dessinée, sa mise au point finie : net) pour poser la
  // vraie fenêtre dessus, ou pour l'enlever (main/paintAck.ts)
  const { paintId } = state
  useEffect(() => {
    if (paintId === undefined || out) return
    let stopped = false
    const fades = cardRef.current!.getAnimations().map((fade) => fade.finished)
    void Promise.allSettled(fades).then(() =>
      requestAnimationFrame(() => requestAnimationFrame(() => stopped || void window.api.painted(paintId)))
    )
    return () => {
      stopped = true
    }
  }, [paintId, out])

  return (
    <div ref={cardRef} className={`launcher-card glass${state.framed && !out ? ' visible' : ''}`}>
      {/* Le cadre : même couleur (--panel-bezel), mêmes bords et même bande que le masque posé sur la fenêtre */}
      <div className="launcher-well" style={{ padding: `${top / ratio}px ${right / ratio}px ${bottom / ratio}px ${left / ratio}px` }}>
        {/* L'ombre que Windows met sous la vraie fenêtre, tant qu'elle n'est pas devant (sinon elle arrivait d'un coup) */}
        {state.shadow && <div className="launcher-shadow" style={{ top: top / ratio }} />}
        <PanelHead title={state.title} icon={state.icon} canClose={state.canClose} quits={state.quits} height={header / ratio} />
        <div ref={slotRef} className="launcher-slot" style={{ width, height }}>
          {/* Sous la vraie fenêtre, là où le masque la laisse voir : sa photo (sinon le fond sombre d'un cadre vide) */}
          {snapshot ? (
            <PanelPhoto photo={snapshot} ratio={ratio} />
          ) : (
            hole && (
              <div
                className="launcher-hole"
                style={{ left: hole.x / ratio, top: hole.y / ratio, width: hole.width / ratio, height: hole.height / ratio }}
              />
            )
          )}
        </div>
      </div>

      <PadFooter pad={pad ?? (state.padConnected ? firstPad(state) : null)} state={state} />
    </div>
  )
}

/**
 * Cale la fenêtre sur les pixels de l'écran : au milieu de l'écran, elle tombe souvent ENTRE deux pixels. La vraie
 * fenêtre de l'autre programme, elle, est toujours sur un pixel entier : sans ça, il y aurait un décalage entre les deux.
 */
function alignToPixels(card: HTMLElement, slot: HTMLElement, ratio: number): void {
  card.style.left = card.style.top = '0px'
  const place = slot.getBoundingClientRect()
  card.style.left = `${Math.round(place.left * ratio) / ratio - place.left}px`
  card.style.top = `${Math.round(place.top * ratio) / ratio - place.top}px`
}

/** La légende de la manette avant le premier message du main : la même que celle qui va arriver (elle ne clignote pas) */
function firstPad(state: LauncherPanelState): PanelPadState {
  return {
    connected: true,
    mode: 'mouse',
    aimed: false,
    buttons: [],
    selected: 0,
    canClose: state.canClose || state.summoned,
    list: false,
    keyboard: false,
    choice: null
  }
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

/** L'aide de la manette dans la fenêtre d'un autre programme : viser, cliquer, écrire, partir */
function PadHelp({ pad, state }: { pad: PanelPadState; state: LauncherPanelState }) {
  return (
    <p className="launcher-pad-help">
      {/* (icônes de la manette, le bouton à presser allumé : PadGlyph.tsx) */}
      <span className={pad.mode === 'mouse' ? 'active' : ''}>
        {/* A ne clique qu'après avoir visé (voir main/panelGamepad.ts) */}
        <PadGlyph name="stick-left" size={18} /> {pad.aimed ? t('Curseur') : t('Viser d’abord')}
        <PadGlyph name="face-down" size={18} /> {t('Cliquer')}
      </span>
      <span className={pad.mode === 'buttons' ? 'active' : ''}>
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
        <PadGlyph name="face-right" size={18} />{' '}
        {state.summoned ? t('Revenir à {magasin}', { magasin: state.store }) : state.quits ? t('Annuler le lancement') : pad.canClose ? t('Fermer') : t('Annuler')}
      </span>
    </p>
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
        {!asking && state.phase === 'embedded' && (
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
      ) : pad?.connected && pad.list ? (
        // Une liste ouverte dans la fenêtre (« Langue ▾ ») : la croix y choisit, B ne referme qu'elle.
        // (L'aide habituelle, invisible, garde sa place dessous : plus courte, celle-ci faisait bouger la fenêtre sous sa liste)
        <div className="launcher-pad-list">
          <PadHelp pad={pad} state={state} />
          <p className="launcher-pad-help">
            <span className="active">
              <PadGlyph name="dpad" size={18} /> {t('Choisir')}
              <PadGlyph name="face-down" size={18} /> {t('Valider')}
            </span>
            <span>
              <PadGlyph name="stick-left" size={18} /> {t('Curseur')}
            </span>
            <span>
              <PadGlyph name="face-right" size={18} /> {t('Fermer la liste')}
            </span>
          </p>
        </div>
      ) : pad?.connected ? (
        <PadHelp pad={pad} state={state} />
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
