// Menu en jeu : panneau sur le côté droit, ouvert par un appui long sur le bouton Xbox / PS.
// Par-dessus le hub, le même menu s'ouvre avec seulement la partie vocale, le volume et la sortie du son.
// « Partie vocale » ouvre sa page à la place du menu (party/PartyPanel.tsx) : amis, invitations, micro. Le hub
// l'ouvre directement dessus (tuile « Partie vocale » des étages du hub).
// Il s'affiche dans sa propre fenêtre transparente par-dessus le jeu (voir main/gameOverlay.ts).
// Navigation : haut/bas pour choisir, A (croix) pour valider, B (rond) ou le bouton Xbox / PS pour fermer.
// « Volume » : gauche / droite règlent le son de Windows (5 % par cran), A le coupe ou le remet.
// « Sortie du son » ouvre la liste des sorties (casque, enceintes…) à la place du menu : B y revient au menu.
// « Clip des 30 dernières secondes » (seulement en jeu, main/clips/) : la première fois, il ALLUME les clips (Gamer
// Room se met à filmer la partie) ; ensuite il enregistre les 30 dernières secondes, puis demande quoi en faire :
// le publier dans son carnet (un seul geste), le garder pour soi, ou l'effacer.
// Fermeture : le main donne le rythme (onOverlayClosing) : le panneau sort par la droite, puis la photo du jeu
// s'efface sur le vrai jeu reparti (hideOverlay dans main/gameOverlay.ts, « .game-overlay.closing » dans styles.css).
// Avec une animation de lancement choisie dans les Paramètres, le menu arrive et repart à sa façon (film/overlay.css).
// Apparence : celle de la DA choisie (theme/look.ts pose « da-… » sur <html>, theme/da-surfaces.css l'habille).
// DA d'origine et « Nouvelle DA » : panneau de verre flottant, boutons en pilules de verre, anneau blanc lumineux
// sur le bouton choisi. Couleurs : toujours la palette.
import { useEffect, useRef, useState, type ReactElement } from 'react'
import type { AudioDevice, AudioVolume, Game, OverlayAction, OverlayInfo, SocialState } from '@shared/types'
import { formatPercent, locale, t, tn } from '@shared/i18n'
import type { ClipSaved, ClipStatus } from '@shared/clips'
import { ICON_MUTED, ICON_SOUND } from './soundIcons'
import { VOLUME_STEP } from './AudioPicker'
import type { NavAction } from '../input/actions'
import { useGamepad } from '../input/useGamepad'
import { useKeyboard } from '../input/useKeyboard'
import ControlHints from './ControlHints'
import { DEFAULT_SCROLL_SETTINGS } from '@shared/scroll'
import { rich } from '../i18n/rich'
import { usePaintAck } from '../usePaintAck'
import PartyPanel from '../party/PartyPanel'
import { ICON_PARTY } from '../party/partyIcons'
import { useInviteChime } from '../party/chime'
import { useSocialState } from '../social/useSocialState'
import VirtualKeyboard, { virtualKeyboardAction } from './VirtualKeyboard'
import { closeVirtualKeyboard, keyboardTarget } from '../input/virtualKeyboard'
import '../film/overlay.css'

interface MenuItem {
  /** Envoyé au main, sauf 'party', 'volume', 'sound' et 'clip' (réglés ici, dans le menu). */
  action: OverlayAction | 'party' | 'volume' | 'sound' | 'clip'
  label: string
  icon: ReactElement
  danger?: boolean
}

// Icônes dessinées (traits arrondis, couleur du texte) : nettes à toutes les tailles, contrairement aux caractères
// spéciaux (▶ ⛶ ✕) qui changent d'allure selon la police
const svg = (path: ReactElement): ReactElement => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {path}
  </svg>
)
const ICON_PLAY = svg(<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />)
const ICON_FULLSCREEN = svg(<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />)
const ICON_QUIT = svg(<path d="M6 6l12 12M18 6L6 18" />)
const ICON_HEADPHONES = svg(<path d="M4 16v-4a8 8 0 0 1 16 0v4M4 15h3v5H4zM17 15h3v5h-3z" />)
const ICON_CHECK = svg(<path d="M5 12.5l4.5 4.5L19 7.5" />)
const ICON_CLIP = svg(
  <>
    <rect x="3" y="6.5" width="12.5" height="11" rx="2.5" />
    <path d="M15.5 10.5l5-3v9l-5-3z" />
  </>
)

const ITEM_PARTY: MenuItem = { action: 'party', get label() { return t('Partie vocale') }, icon: ICON_PARTY }
const ITEM_VOLUME: MenuItem = { action: 'volume', get label() { return t('Volume') }, icon: ICON_SOUND }
const ITEM_SOUND: MenuItem = { action: 'sound', get label() { return t('Sortie du son') }, icon: ICON_HEADPHONES }

/** Ce qu'on peut faire d'un clip qui vient d'être enregistré (dans cet ordre : publier est choisi d'avance). */
const clipChoices = (): string[] => [t('Publier dans mon carnet'), t('Garder sans publier'), t('Effacer ce clip')]
/** Combien de choix. */
const CLIP_CHOICES = 3

/** Ce qui se passe côté clips, en une ligne sous « Clip des 30 dernières secondes ». */
function clipSummary(status: ClipStatus, busy: boolean): string {
  if (busy) return t('Enregistrement…')
  if (status === 'off') return t('Clips éteints : valider pour les allumer')
  if (status === 'waiting') return t('Ça filme… encore quelques secondes')
  return t('Puis publie-le dans ton carnet')
}

const ITEMS: MenuItem[] = [
  { action: 'resume', get label() { return t('Reprendre le jeu') }, icon: ICON_PLAY },
  { action: 'clip', get label() { return t('Clip des 30 dernières secondes') }, icon: ICON_CLIP },
  { action: 'fullscreen', get label() { return t('Remettre en plein écran') }, icon: ICON_FULLSCREEN },
  ITEM_PARTY,
  ITEM_VOLUME,
  ITEM_SOUND,
  { action: 'quit', get label() { return t('Quitter le jeu') }, icon: ICON_QUIT, danger: true }
]

/** Menu par-dessus le hub : la partie vocale, le son, et de quoi le fermer. */
const ITEMS_OFF_GAME: MenuItem[] = [ITEM_PARTY, ITEM_VOLUME, ITEM_SOUND, { action: 'resume', get label() { return t('Fermer le menu') }, icon: ICON_CHECK }]

/** Ce qui se passe côté partie vocale, en une ligne sous « Partie vocale ». */
function partySummary(social: SocialState | null): string | null {
  if (!social) return null
  if (social.invite) return t("{fromName} t'invite", { fromName: social.invite.fromName })
  if (social.party) {
    const names = social.party.members.filter((m) => m.state === 'connected').map((m) => m.name)
    if (names.length > 0) return t('Avec {amis}', { amis: names.join(', ') }) + (social.party.muted ? ` · ${t('micro coupé')}` : '')
    return social.party.invited.length > 0 ? t('Invitation envoyée à {name}…', { name: social.party.invited[0].name }) : t('Connexion…')
  }
  if (social.requests.length > 0) return t('{name} veut devenir ton ami', { name: social.requests[0].name })
  if (social.friends.length === 0) return t('Ajoute tes amis')
  const online = social.friends.filter((f) => f.online).length
  return online === 0 ? t('Aucun ami en ligne') : tn(online, '{n} ami en ligne', '{n} amis en ligne')
}

/** Durée écoulée lisible : "42 min", "1 h 05". */
function formatDuration(ms: number): string {
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 60) return t('{minutes} min', { minutes })
  return t('{heures} h {minutes}', { heures: Math.floor(minutes / 60), minutes: String(minutes % 60).padStart(2, '0') })
}

export default function GameOverlay() {
  const [info, setInfo] = useState<OverlayInfo | null>(null)
  const [selected, setSelected] = useState(0)
  /** « Quitter le jeu » a été choisi : on affiche la question « Es-tu sûr ? » (Oui / Non). */
  const [confirmQuit, setConfirmQuit] = useState(false)
  /** Réponse choisie dans la question : 0 = Oui, 1 = Non (Non par défaut, pour éviter les accidents). */
  const [answer, setAnswer] = useState(1)
  const [now, setNow] = useState(Date.now())
  /** Liste des sorties du son affichée à la place du menu (null = menu normal). */
  const [outputs, setOutputs] = useState<AudioDevice[] | null>(null)
  /** Sortie choisie dans cette liste (index). */
  const [outputIndex, setOutputIndex] = useState(0)
  /** Nom de la sortie du son utilisée en ce moment (affiché sous « Sortie du son »). */
  const [currentOutput, setCurrentOutput] = useState<string | null>(null)
  /** Volume de Windows (null : pas encore lu, ou aucune sortie). */
  const [volume, setVolume] = useState<AudioVolume | null>(null)
  /** La page « Partie vocale » est affichée à la place du menu. */
  const [partyOpen, setPartyOpen] = useState(false)
  /** La page « Partie vocale » nous donne ici sa fonction qui réagit à la manette et au clavier. */
  const partyAction = useRef<((action: NavAction, key?: string) => boolean | void) | null>(null)
  /** Amis et partie vocale (main/social/) ; notre bibliothèque sert aux jaquettes des jeux des amis. */
  const social = useSocialState()
  const [games, setGames] = useState<Game[]>([])
  /** Les clips : éteints, en train de filmer, ou prêts (shared/clips.ts). */
  const [clipStatus, setClipStatus] = useState<ClipStatus>('off')
  /** Un clip est en train d'être enregistré (le fichier s'écrit). */
  const [clipBusy, setClipBusy] = useState(false)
  /** Le clip qui vient d'être enregistré : on demande quoi en faire (à la place du menu). */
  const [savedClip, setSavedClip] = useState<ClipSaved | null>(null)
  /** Réponse choisie pour ce clip (index dans clipChoices). */
  const [clipAnswer, setClipAnswer] = useState(0)
  /** Petit message de la partie vocale (« Luca a rejoint la partie vocale »), quelques secondes. */
  const [notice, setNotice] = useState<string | null>(null)
  useInviteChime(social?.invite)
  useEffect(() => window.api.onSocialNotice(setNotice), [])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), 4500)
    return () => clearTimeout(timer)
  }, [notice])

  /** Hors jeu : pas de jeu à reprendre ni à quitter, le menu ne propose que le son. */
  const offGame = !!info && !info.game
  const items = offGame ? ITEMS_OFF_GAME : ITEMS

  /**
   * Le menu se ferme (il n'écoute plus la manette ni le clavier) : 'panel' = le panneau sort ; puis 'photo' =
   * la photo du jeu s'efface sur le vrai jeu, reparti dessous. C'est le main qui donne le rythme.
   */
  const [closing, setClosing] = useState<'panel' | 'photo' | null>(null)
  useEffect(() => window.api.onOverlayClosing(setClosing), [])

  /** Numéro de l'ouverture : le panneau est recréé à chaque fois, son animation d'arrivée rejoue. */
  const [openCount, setOpenCount] = useState(0)

  // Le main nous prévient à chaque ouverture : on repart du haut du menu
  useEffect(
    () =>
      window.api.onOverlayOpened((opened) => {
        const apply = (): void => {
          setInfo(opened)
          setClosing(null)
          setOpenCount((n) => n + 1)
          setSelected(0)
          setConfirmQuit(false)
          setOutputs(null)
          setClipStatus(opened.clips ?? 'off')
          setClipBusy(false)
          setSavedClip(null)
          setNow(Date.now())
          setNotice(null)
          closeVirtualKeyboard()
          setPartyOpen(opened.view === 'party')
        }
        void window.api.getGames().then(setGames).catch(() => {})
        // Nom de la sortie du son actuelle (elle a pu changer depuis la dernière ouverture)
        window.api
          .audioOutputs()
          .then((list) => setCurrentOutput(list.find((d) => d.isDefault)?.name ?? null))
          .catch(() => setCurrentOutput(null))
        // Le volume aussi (touches du clavier, autre programme…)
        window.api
          .audioVolume()
          .then(setVolume)
          .catch(() => setVolume(null))
        // La photo du jeu est décodée AVANT d'afficher le menu : sinon il apparaîtrait d'abord sans elle
        if (!opened.background) return apply()
        const image = new Image()
        image.src = opened.background
        image.decode().catch(() => {}).finally(apply)
      }),
    []
  )
  // Le main attend que le nouveau menu soit dessiné avant de rendre la fenêtre visible (voir gameOverlay.ts)
  usePaintAck(info?.paintId)
  // Horloge et durée de la partie, mises à jour chaque seconde
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  /** Ouvre la liste des sorties du son, avec celle utilisée en ce moment déjà choisie. */
  const openOutputs = async (): Promise<void> => {
    const list = await window.api.audioOutputs().catch(() => [] as AudioDevice[])
    setOutputIndex(Math.max(0, list.findIndex((d) => d.isDefault)))
    setOutputs(list)
  }

  /** Règle le volume (0 à 100) : affiché tout de suite, Windows suit. Monter le son le remet. */
  const changeLevel = (level: number): void => {
    if (!volume) return
    const clamped = Math.min(100, Math.max(0, level))
    setVolume({ level: clamped, muted: clamped > 0 ? false : volume.muted })
    void window.api.setAudioVolume(clamped)
  }

  const toggleMute = (): void => {
    if (!volume) return
    setVolume({ ...volume, muted: !volume.muted })
    void window.api.setAudioMuted(!volume.muted).then((state) => state && setVolume(state))
  }

  /** Fait sortir le son par cette sortie, puis revient au menu. */
  const pickOutput = (device: AudioDevice): void => {
    setOutputs(null)
    setCurrentOutput(device.name)
    void window.api.setAudioOutput(device.id)
  }

  /** « Clip des 30 dernières secondes » : allume les clips la première fois, sinon enregistre. */
  const makeClip = (): void => {
    if (clipBusy) return
    if (clipStatus === 'off') {
      void window.api.setClipsEnabled(true).then(setClipStatus)
      setNotice(t('Clips allumés : Gamer Room garde maintenant les 30 dernières secondes de tes parties.'))
      return
    }
    if (clipStatus === 'waiting') {
      void window.api.clipStatus().then(setClipStatus)
      setNotice(t('Pas encore assez d’images : reprends ta partie et reviens dans un instant.'))
      return
    }
    setClipBusy(true)
    void window.api
      .saveClip()
      .then((saved) => {
        if (!saved) return setNotice(t('Le clip n’a pas pu être enregistré.'))
        setClipAnswer(0)
        setSavedClip(saved)
      })
      .catch(() => setNotice(t('Le clip n’a pas pu être enregistré.')))
      .finally(() => setClipBusy(false))
  }

  /** Ce qu'on fait du clip enregistré : 0 = le publier, 1 = le garder pour soi, 2 = l'effacer. Puis retour au menu. */
  const answerClip = (choice: number): void => {
    const saved = savedClip
    setSavedClip(null)
    if (!saved) return
    if (choice === 0) {
      void window.api.publishClip(saved.clip.id, '')
      setNotice(t('Clip publié dans ton carnet.'))
    } else if (choice === 2) {
      void window.api.removeClip(saved.clip.id)
      setNotice(t('Clip effacé.'))
    } else {
      setNotice(t('Clip gardé : tu le retrouveras dans ton carnet, à publier quand tu veux.'))
    }
  }

  const choose = (item: MenuItem): void => {
    if (item.action === 'clip') {
      makeClip()
      return
    }
    if (item.action === 'party') {
      setPartyOpen(true)
      return
    }
    if (item.action === 'sound') {
      void openOutputs()
      return
    }
    if (item.action === 'volume') {
      toggleMute()
      return
    }
    if (item.action === 'quit') {
      setAnswer(1) // « Non » choisi d'avance
      setConfirmQuit(true) // on demande confirmation avant de quitter
      return
    }
    window.api.overlayAction(item.action)
  }

  /** Réponse à « Es-tu sûr de vouloir quitter ? ». Oui = le jeu est fermé comme avec sa croix. */
  const answerQuit = (yes: boolean): void => {
    setConfirmQuit(false)
    if (yes) window.api.overlayAction('quit')
  }

  const onAction = (action: NavAction, key?: string): boolean | void => {
    // Clavier virtuel ouvert (pseudo rempli à la manette) : c'est lui qui écoute
    if (keyboardTarget()) return virtualKeyboardAction(action, key)
    // Page « Partie vocale » : elle gère sa navigation (B revient au menu)
    if (partyOpen) return partyAction.current?.(action, key)
    if (action === 'letter') return false
    // Liste des sorties du son : haut/bas pour choisir, A pour valider, B pour revenir au menu
    if (outputs) {
      switch (action) {
        case 'up':
          setOutputIndex((i) => (i - 1 + outputs.length) % Math.max(1, outputs.length))
          break
        case 'down':
          setOutputIndex((i) => (i + 1) % Math.max(1, outputs.length))
          break
        case 'confirm':
          if (outputs[outputIndex]) pickOutput(outputs[outputIndex])
          else setOutputs(null)
          break
        case 'back':
          setOutputs(null)
          break
      }
      return
    }
    // Un clip vient d'être enregistré : haut/bas pour choisir quoi en faire, B le garde sans le publier
    if (savedClip) {
      switch (action) {
        case 'up':
          setClipAnswer((a) => (a - 1 + CLIP_CHOICES) % CLIP_CHOICES)
          break
        case 'down':
          setClipAnswer((a) => (a + 1) % CLIP_CHOICES)
          break
        case 'confirm':
          answerClip(clipAnswer)
          break
        case 'back':
          answerClip(1)
          break
      }
      return
    }
    // Question « Es-tu sûr ? » affichée : gauche/droite (ou haut/bas) pour choisir Oui ou Non
    if (confirmQuit) {
      switch (action) {
        case 'left':
        case 'right':
        case 'up':
        case 'down':
          setAnswer((a) => 1 - a)
          break
        case 'confirm':
          answerQuit(answer === 0)
          break
        case 'back':
          answerQuit(false)
          break
      }
      return
    }
    switch (action) {
      case 'up':
        setSelected((i) => (i - 1 + items.length) % items.length)
        setConfirmQuit(false)
        break
      case 'down':
        setSelected((i) => (i + 1) % items.length)
        setConfirmQuit(false)
        break
      case 'left':
      case 'right':
        // Sur « Volume » : gauche / droite baissent / montent le son
        if (items[selected]?.action === 'volume' && volume) {
          changeLevel(volume.level + (action === 'right' ? VOLUME_STEP : -VOLUME_STEP))
        }
        break
      case 'confirm':
        if (items[selected]) choose(items[selected])
        break
      case 'back':
        window.api.overlayAction('resume')
        break
    }
  }
  useKeyboard(onAction, !closing)
  useGamepad((action) => void onAction(action), !closing, {
    speed: DEFAULT_SCROLL_SETTINGS.gamepadSpeed,
    acceleration: DEFAULT_SCROLL_SETTINGS.gamepadAcceleration
  })

  const game = info?.game
  const coverUrl = game?.coverFile ? `cover://img/${encodeURIComponent(game.coverFile)}` : null
  const clock = new Date(now).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })

  return (
    <div className={`game-overlay${closing ? ' closing' : ''}${closing === 'photo' ? ' unfreezing' : ''}`}>
      {/* En fond : la dernière image du jeu (capturée juste avant l'ouverture), au cas où le jeu devient noir.
          À part, pour pouvoir s'effacer en fondu à la fermeture : on passe de l'image figée au jeu vivant. */}
      {info?.background && <div className="game-overlay-shot" style={{ backgroundImage: `url("${info.background}")` }} />}
      {/* Partie gauche : le jeu reste visible, assombri. Un clic dessus ferme le menu. */}
      <div key={`fond-${openCount}`} className="game-overlay-backdrop" onClick={() => window.api.overlayAction('resume')} />

      {/* Panneau en verre flottant : il floute la photo du jeu juste derrière lui (pas de lave ici : choix de Luca) */}
      <aside key={`panneau-${openCount}`} className={`game-overlay-panel${partyOpen ? ' with-party' : ''}`}>
        <div className="game-overlay-clock">{clock}</div>
        {notice && (
          <p key={notice} className="party-notice" role="status">
            {notice}
          </p>
        )}

        {partyOpen ? (
          <PartyPanel state={social} games={games} actionRef={partyAction} onExit={() => setPartyOpen(false)} />
        ) : (
          <>
        <div className="game-overlay-game">
          <div className="game-overlay-cover">
            {coverUrl ? <img src={coverUrl} alt="" /> : <span>{offGame ? 'G' : (game?.name.charAt(0) ?? '?')}</span>}
          </div>
          <div>
            <h2>{offGame ? 'Gamer Room' : (game?.name ?? t('Jeu en cours'))}</h2>
            {offGame && <p className="hint">{t('Partie vocale et son')}</p>}
            {info?.startedAt && <p className="hint">{t('En jeu depuis {duration}', { duration: formatDuration(now - info.startedAt) })}</p>}
          </div>
        </div>

        {savedClip ? (
          // Le clip vient d'être enregistré : son image, et quoi en faire (publier est choisi d'avance)
          <div className="game-overlay-confirm game-overlay-clip">
            <img className="game-overlay-clip-image" src={savedClip.clip.poster} alt="" />
            <p>{t('Clip enregistré · {seconds} s', { seconds: savedClip.seconds })}</p>
            <p>{t('Le publier dans ton carnet ? Tes amis le verront dans leur fil.')}</p>
            <nav className="game-overlay-menu">
              {clipChoices().map((label, index) => (
                <button
                  key={index}
                  className={`game-overlay-item${index === clipAnswer ? ' selected' : ''}${index === 2 ? ' danger' : ''}`}
                  onMouseEnter={() => setClipAnswer(index)}
                  onClick={() => answerClip(index)}
                >
                  <span className="game-overlay-label">{label}</span>
                </button>
              ))}
            </nav>
          </div>
        ) : confirmQuit ? (
          // Confirmation : quitter depuis ici ferme la fenêtre du jeu (comme sa croix). Le jeu peut alors
          // ne pas sauvegarder : mieux vaut passer par son propre menu « Quitter ».
          <div className="game-overlay-confirm">
            <p>
              {rich('Il est conseillé de quitter le jeu <b>depuis le jeu lui-même</b> (pour être sûr que ta partie est sauvegardée).', {
                b: (children) => <strong>{children}</strong>
              })}
            </p>
            <p>{game ? t('Es-tu sûr de vouloir quitter {jeu} ?', { jeu: game.name }) : t('Es-tu sûr de vouloir quitter le jeu ?')}</p>
            <div className="game-overlay-confirm-buttons">
              <button
                className={`game-overlay-item danger${answer === 0 ? ' selected' : ''}`}
                onMouseEnter={() => setAnswer(0)}
                onClick={() => answerQuit(true)}
              >
                {t('Oui')}
              </button>
              <button
                className={`game-overlay-item${answer === 1 ? ' selected' : ''}`}
                onMouseEnter={() => setAnswer(1)}
                onClick={() => answerQuit(false)}
              >
                {t('Non')}
              </button>
            </div>
          </div>
        ) : outputs ? (
          // Liste des sorties du son (casque, enceintes, écran…) : la coche montre celle utilisée en ce moment
          <nav className="game-overlay-menu">
            <p className="game-overlay-title">{t('Où faire sortir le son ?')}</p>
            {outputs.length === 0 && <p className="hint">{t('Aucune sortie du son trouvée.')}</p>}
            {outputs.map((device, index) => (
              <button
                key={device.id}
                className={`game-overlay-item${index === outputIndex ? ' selected' : ''}${device.isDefault ? ' current' : ''}`}
                onMouseEnter={() => setOutputIndex(index)}
                onClick={() => pickOutput(device)}
              >
                <span className="game-overlay-icon">{device.isDefault ? ICON_CHECK : ICON_SOUND}</span>
                {device.name}
              </button>
            ))}
          </nav>
        ) : (
          <nav className="game-overlay-menu">
            {items.map((item, index) =>
              item.action === 'volume' ? (
                // Volume : une jauge dans la pilule (pas un bouton : une jauge ne peut pas être dans un bouton)
                <div
                  key={item.action}
                  className={`game-overlay-item game-overlay-volume${index === selected ? ' selected' : ''}${volume?.muted ? ' muted' : ''}`}
                  onMouseEnter={() => setSelected(index)}
                >
                  <button
                    className="game-overlay-icon"
                    onClick={toggleMute}
                    aria-label={volume?.muted ? t('Remettre le son') : t('Couper le son')}
                  >
                    {volume?.muted ? ICON_MUTED : ICON_SOUND}
                  </button>
                  {/* Le mot « Volume » : caché, sauf dans les versions sans bulles de la DA principale (da-classic.css) */}
                  <span className="game-overlay-volume-label">{item.label}</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={VOLUME_STEP}
                    value={volume?.level ?? 0}
                    disabled={!volume}
                    aria-label={t('Volume')}
                    onChange={(e) => changeLevel(Number(e.target.value))}
                  />
                  <span className="game-overlay-volume-value">
                    {!volume ? '—' : volume.muted ? t('Coupé') : formatPercent(volume.level)}
                  </span>
                </div>
              ) : (
                <button
                  key={item.action}
                  className={`game-overlay-item${index === selected ? ' selected' : ''}${item.danger ? ' danger' : ''}`}
                  onMouseEnter={() => setSelected(index)}
                  onClick={() => choose(item)}
                >
                  <span className={`game-overlay-icon${item.action === 'party' && (social?.invite || social?.party) ? ' live' : ''}`}>
                    {item.icon}
                  </span>
                  {item.action === 'party' && partySummary(social) ? (
                    <span className="game-overlay-label">
                      {item.label}
                      <small>{partySummary(social)}</small>
                    </span>
                  ) : item.action === 'clip' ? (
                    <span className="game-overlay-label">
                      {item.label}
                      <small>{clipSummary(clipStatus, clipBusy)}</small>
                    </span>
                  ) : item.action === 'sound' && currentOutput ? (
                    <span className="game-overlay-label">
                      {item.label}
                      <small>{currentOutput}</small>
                    </span>
                  ) : (
                    // (toujours dans une balise : la version « Rail d'icônes » ne montre le nom que du choix sélectionné)
                    <span className="game-overlay-label">{item.label}</span>
                  )}
                </button>
              )
            )}
          </nav>
        )}

        <ControlHints
          placement="inline"
          className="game-overlay-help"
          hints={[
            { pad: 'face-down', keys: [t('Entrée'), 'clic'], label: t('Valider') },
            !outputs && items[selected]?.action === 'volume' && { pad: 'dpad-h', keys: ['← →'], label: t('Volume') },
            { pad: 'face-right', keys: [t('Échap')], label: savedClip ? t('Garder sans publier') : outputs ? t('Retour') : t('Fermer') },
            // (maintenir le bouton central de la manette referme aussi le menu)
            { pad: 'guide', label: t('Maintenir : fermer') }
          ]}
        />
          </>
        )}
      </aside>
      {/* Clavier virtuel de la manette (pseudo de « Mon profil ») */}
      <VirtualKeyboard />
    </div>
  )
}
