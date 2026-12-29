// Panneau de détails d'un jeu, ouvert par un clic sur sa boîte (ou la touche I / le bouton View de la manette).
//
// Le jeu glisse sur la GAUCHE de l'écran (jaquette + boutons Jouer, Modifier, Jaquette),
// et sur la DROITE on voit ses infos :
//  - pour tous les jeux : d'où il vient (Steam, Epic…), temps de jeu, dernière partie, taille ;
//  - la FICHE du jeu, au même format pour tous (voir main/gameInfo.ts) : description, développeur, genres,
//    modes de jeu, note Metacritic… venant de la page Steam du jeu, ou de Wikipédia s'il n'est pas sur Steam ;
//  - pour les jeux Steam : les SUCCÈS (trophées) débloqués ou non, avec leur rareté ;
//  - pour les jeux trouvés sur Steam (même un jeu Epic qui y existe) : la BANDE-ANNONCE en fond
//    (TrailerBackground.tsx), les AVIS des joueurs, les joueurs EN LIGNE, l'ÂGE (PEGI…) et les ACTUALITÉS
//    (« extras », demandés après la fiche, voir main/steamExtras.ts).
// Échap / bouton B (ou « ← Retour ») referme le panneau. Manette / flèches : on se déplace DANS la fiche
// (boutons à gauche, infos à droite, voir navRef plus bas) ; on ne change de jeu que depuis le carrousel.
import { forwardRef, useEffect, useLayoutEffect, useRef, useState, type MutableRefObject } from 'react'
import type { AgeRating, Game, GameExtras, GameInfo, GameSheet, SteamAchievement, SteamReviews } from '@shared/types'
import type { Download } from '@shared/downloads'
import { formatPercent, locale, t, tn } from '@shared/i18n'
import type { NavAction } from '../input/actions'
import { gameOrigin, originLabel } from '@shared/duplicates'
import { morphIn, morphOut } from './morph'
import { handOffToDetails, handOffToShelf, release } from './coverHandoff'
import ActionRow from './ActionRow'
import PlayButton, { PlayIcon } from './PlayButton'
import TrailerBackground from './TrailerBackground'
import TrailerVolume, { useTrailerVolume } from './TrailerVolume'
import TrailerTimeline, { seekVideo, togglePlay } from './TrailerTimeline'
import { useCarnet } from '../carnet/useCarnet'
import { Heart, Stars } from '../carnet/Stars'
import { carnetKey } from '@shared/carnet'
import { useLanguage } from '../i18n/language'

interface Props {
  game: Game
  /** Les autres exemplaires du même jeu (ex. aussi sur Epic Games), voir shared/duplicates.ts. */
  otherCopies: Game[]
  /** Ligne « 12 h de jeu · Joué hier · 48 Go », préparée par App.tsx. */
  stats: string[]
  /** Texte du bouton : « Jouer », « Installer » ou « Installation… 42 % » (préparé par App.tsx) */
  playLabel: string
  /** Son téléchargement, s'il est en cours. */
  download?: Download
  /** « Installer » vient d'être cliqué : la fenêtre du magasin arrive. */
  opening: boolean
  running: boolean
  /** false = le hub n'est plus à l'écran (jeu lancé, hub caché) : la bande-annonce se met en pause. */
  active: boolean
  /**
   * Rempli par la fiche : App.tsx lui passe les actions de la manette / du clavier (directions, A).
   * Renvoie false si la fiche n'utilise pas l'action (App.tsx la traite alors : B, Y, X, Start…).
   */
  navRef: MutableRefObject<((action: NavAction) => boolean) | null>
  onClose: () => void
  onPlay: () => void
  onEdit: () => void
  /** Le mot de son bouton : « Réglages » dans la DA principale (sa page s'appelle « Réglages du jeu »). */
  editLabel?: string
  onCover: () => void
}

/** Ce qu'on peut choisir à la manette dans la fiche. */
type PadFocus = 'play' | 'edit' | 'cover' | 'volume' | 'watch' | 'trailerSwitch' | 'info'

/** De combien gauche / droite changent le volume de la bande-annonce. */
const VOLUME_STEP = 5
/** « Voir l'extrait » : distance entre la barre de volume (centrée) et le bas de l'écran, en pixels. */
const WATCH_VOLUME_BOTTOM = 56
/** « Voir l'extrait » : de combien gauche / droite reculent / avancent dans la vidéo, en secondes. */
const SEEK_STEP = 5

/** "12 mars 2025" */
function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' })
}

/** "76,7 %" */
function rarityText(value: number): string {
  return formatPercent(value, 1)
}

/** Les succès débloqués d'abord (les plus récents en haut), puis les autres (les plus faciles en haut). */
function sortAchievements(list: SteamAchievement[]): SteamAchievement[] {
  return [...list].sort((a, b) => {
    if (a.unlockedAt && b.unlockedAt) return b.unlockedAt.localeCompare(a.unlockedAt)
    if (a.unlockedAt || b.unlockedAt) return a.unlockedAt ? -1 : 1
    return (b.globalPercent ?? -1) - (a.globalPercent ?? -1)
  })
}

/**
 * Les infos de la fiche, toujours dans le même ordre (que la fiche vienne de Steam ou de Wikipédia).
 * Une info absente n'est pas affichée.
 */
function sheetFacts(sheet: GameSheet | null): [string, string][] {
  if (!sheet) return []
  const facts: [string, string][] = []
  if (sheet.developers.length) facts.push([t('Développeur'), sheet.developers.join(', ')])
  if (sheet.publishers.length) facts.push([t('Éditeur'), sheet.publishers.join(', ')])
  if (sheet.releaseDate) facts.push([t('Sortie'), sheet.releaseDate])
  if (sheet.genres.length) facts.push([t('Genres'), sheet.genres.join(', ')])
  if (sheet.modes.length) facts.push([t('Modes de jeu'), sheet.modes.join(', ')])
  if (sheet.series) facts.push([t('Série'), sheet.series])
  if (sheet.platforms.length) facts.push([t('Plateformes'), sheet.platforms.join(', ')])
  if (sheet.controllerSupport) facts.push([t('Manette'), sheet.controllerSupport === 'full' ? t('Compatible') : t('Compatibilité partielle')])
  if (sheet.metacritic) facts.push(['Metacritic', `${sheet.metacritic} / 100`])
  if (sheet.recommendations) facts.push([t('Évaluations Steam'), sheet.recommendations.toLocaleString(locale())])
  return facts
}

/** « il y a 3 jours », « il y a 2 mois »… */
function timeAgo(iso: string): string {
  const days = Math.round((new Date(iso).getTime() - Date.now()) / 86_400_000)
  const format = new Intl.RelativeTimeFormat(locale(), { numeric: 'auto' })
  if (days > -30) return format.format(days, 'day')
  if (days > -365) return format.format(Math.round(days / 30), 'month')
  return format.format(Math.round(days / 365), 'year')
}

/** « Extrêmement positives · 96 % » (le texte vient de Steam, déjà dans la langue de l'appli). */
function reviewsText(reviews: SteamReviews): string {
  const label = reviews.label.charAt(0).toUpperCase() + reviews.label.slice(1)
  return `${label} · ${formatPercent(reviews.percentPositive)}`
}

/** Ton de la pastille des avis : positif (7 à 9), moyen (5 et 6), négatif (1 à 4). */
function reviewsTone(score: number): string {
  return score >= 7 ? 'good' : score >= 5 ? 'mixed' : 'bad'
}

/**
 * Pourquoi un jeu a son âge : Steam donne ces mots en anglais quelle que soit la langue demandée.
 * Ceux du PEGI (Europe) sont traduits ici ; un mot inconnu est montré tel quel.
 */
const RATING_REASONS: Record<string, string> = {
  get violence() { return t('Violence') },
  get 'bad language'() { return t('Langage grossier') },
  get fear() { return t('Peur') },
  get horror() { return t('Peur') },
  get sex() { return t('Sexe') },
  get 'sexual content'() { return t('Sexe') },
  get drugs() { return t('Drogue') },
  get discrimination() { return t('Discrimination') },
  get gambling() { return t("Jeux d'argent") },
  get 'in-game purchases'() { return t('Achats en jeu') },
  get 'in-game purchases (includes random items)'() { return t('Achats en jeu (dont objets aléatoires)') }
}

function ratingReasons(rating: AgeRating): string {
  return rating.descriptors.map((d) => RATING_REASONS[d.trim().toLowerCase()] ?? d.trim()).join(', ')
}

/** Une ligne de succès. */
function AchievementRow({ achievement }: { achievement: SteamAchievement }) {
  const unlocked = achievement.unlockedAt !== null
  const secret = achievement.hidden && !unlocked
  const rare = achievement.globalPercent !== null && achievement.globalPercent < 10
  return (
    <li className={`gd-ach${unlocked ? ' unlocked' : ''}`}>
      {achievement.iconUrl ? <img className="gd-ach-icon" src={achievement.iconUrl} alt="" loading="lazy" /> : <span className="gd-ach-icon" />}
      <div className="gd-ach-text">
        <div className="gd-ach-name">
          {secret ? t('Succès caché') : achievement.name}
          {rare && <span className="gd-ach-rare">{t('Rare')}</span>}
        </div>
        <div className="gd-ach-desc">{secret ? t('Continue de jouer pour le découvrir.') : achievement.description}</div>
      </div>
      <div className="gd-ach-side">
        {unlocked && (
          <div>{new Date(achievement.unlockedAt!).getTime() > 0 ? t('Débloqué le {date}', { date: formatDate(achievement.unlockedAt!) }) : t('Débloqué')}</div>
        )}
        {achievement.globalPercent !== null && <div className="hint">{t('{percent} des joueurs', { percent: rarityText(achievement.globalPercent) })}</div>}
      </div>
    </li>
  )
}

/**
 * Photo de l'image de la bande-annonce affichée en ce moment (ou null). Prise juste avant la fermeture : la copie
 * de la fiche qui joue l'animation de fermeture (morph.ts) aurait sinon une vidéo VIDE, et l'image disparaîtrait
 * d'un coup.
 */
function grabTrailerFrame(overlay: HTMLElement): string | null {
  const video = overlay.querySelector<HTMLVideoElement>('video.gd-trailer.playing')
  if (!video || video.readyState < 2 || !video.videoWidth) return null
  try {
    const scale = Math.min(1, 1280 / video.videoWidth)
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(video.videoWidth * scale)
    canvas.height = Math.round(video.videoHeight * scale)
    canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.85)
  } catch {
    return null // (vidéo d'un autre site lue sans hls.js : Chromium interdit de la photographier)
  }
}

/** Durée du fondu de fermeture en « mode cinéma » (la vidéo et son fond noir s'estompent doucement). */
const CINEMA_CLOSE = 460

/**
 * Fermeture de la fiche : tout s'estompe (joué sur la copie de la fiche), et la jaquette redevient la boîte de
 * l'étagère en y retournant (coverHandoff.ts). Sans boîte où retourner (autre jeu au centre, mur de jaquettes,
 * lancement…), la jaquette s'estompe sur place.
 */
function closeFlight(ghost: HTMLElement, trailerFrame: string | null, gameId: string): Promise<void> {
  // Mode cinéma (bande-annonce en fond, lave cachée) : la dernière image de la vidéo et le fond noir s'estompent
  // ENSEMBLE, doucement. Sinon le noir disparaissait d'un coup.
  const cinema = ghost.classList.contains('cinema')
  const video = ghost.querySelector<HTMLElement>('video.gd-trailer')
  if (video && cinema && trailerFrame) {
    const frame = document.createElement('img')
    frame.src = trailerFrame
    frame.className = video.className
    video.replaceWith(frame)
  } else video?.remove()
  if (cinema) {
    const slow = { duration: CINEMA_CLOSE, easing: 'ease-in-out', fill: 'forwards' } as const
    ghost.animate([{}, { backgroundColor: 'rgba(0, 0, 0, 0)' }], slow)
    for (const el of Array.from(ghost.querySelectorAll<HTMLElement>('.gd-trailer, .gd-trailer-shade'))) {
      el.animate([{}, { opacity: 0 }], slow)
    }
  }
  const quick = cinema
    ? '.gd-bg, .gd-back, .gd-unwatch, .gd-timeline, .gd-left > :not(.gd-cover), .gd-right'
    : '.gd-bg, .gd-trailer, .gd-trailer-shade, .gd-back, .gd-left > :not(.gd-cover), .gd-right'
  for (const el of Array.from(ghost.querySelectorAll<HTMLElement>(quick))) {
    // (il part de l'opacité qu'il a : l'image de fond est très pâle, et repartir de 1 faisait un éclair de couleur)
    const away = el.classList.contains('gd-bg') ? { opacity: 0 } : { opacity: 0, filter: 'blur(6px)' }
    el.animate([{}, away], { duration: 180, fill: 'forwards' })
  }
  // La jaquette retourne sur sa boîte ; sinon elle redescend un peu en s'effaçant (le chemin inverse de son arrivée)
  const cover = ghost.querySelector<HTMLElement>('.gd-cover')
  const launching = document.documentElement.classList.contains('launching')
  if (!handOffToShelf(cover, gameId, launching)) {
    cover?.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(3vh) scale(0.96)' }], {
      duration: 260,
      easing: 'cubic-bezier(0.5, 0, 0.75, 0)',
      fill: 'forwards'
    })
  }
  const duration = Math.max(260, cinema ? CINEMA_CLOSE : 0)
  return new Promise((resolve) => window.setTimeout(resolve, duration))
}

const GameDetails = forwardRef<HTMLDivElement, Props>(function GameDetails(
  { game, otherCopies, stats, playLabel, download, opening, running, active, navRef, onClose, onPlay, onEdit, editLabel = t('Modifier'), onCover },
  ref
) {
  const [info, setInfo] = useState<GameInfo | null>(null)
  const [extras, setExtras] = useState<GameExtras | null>(null)
  /** La bande-annonce joue vraiment (la barre de volume apparaît). */
  const [trailerPlaying, setTrailerPlaying] = useState(false)
  /** La bande-annonce n'a pas pu être lue (pas d'Internet…) : on remet l'image de fond à la place. */
  const [trailerFailed, setTrailerFailed] = useState(false)
  /** « Voir l'extrait » : les infos sont cachées pour regarder la bande-annonce. */
  const [watching, setWatching] = useState(false)
  /** La vidéo de la bande-annonce (pour la barre de lecture et la manette pendant l'extrait). */
  const [trailerVideo, setTrailerVideo] = useState<HTMLVideoElement | null>(null)
  /** Volume des bandes-annonces (retenu dans les paramètres, voir TrailerVolume.tsx). */
  const trailerVolume = useTrailerVolume()
  // La bande-annonce fait du son : la musique (Spotify, radio…) s'efface devant elle, en douceur, et revient
  // quand elle s'arrête ou qu'on quitte la fiche (main/musicVolume.ts)
  const trailerAudible = trailerPlaying && trailerVolume.volume > 0
  useEffect(() => {
    void window.api.setTrailerAudible(trailerAudible)
  }, [trailerAudible])
  useEffect(() => () => void window.api.setTrailerAudible(false), [])
  const [loading, setLoading] = useState(false)
  /** Ce qui est choisi à la manette / au clavier (null = rien tant qu'on n'a pas touché aux directions). */
  const [padFocus, setPadFocus] = useState<PadFocus | null>(null)
  /** Dernier choix dans la colonne de gauche (pour y revenir depuis les infos). */
  const lastLeftFocus = useRef<PadFocus>('play')
  /** Le panneau des infos, à droite (aussi donné à App.tsx par `ref`). */
  const rightRef = useRef<HTMLDivElement | null>(null)
  const setRightRef = (el: HTMLDivElement | null): void => {
    rightRef.current = el
    if (typeof ref === 'function') ref(el)
    else if (ref) ref.current = el
  }
  const isSteam = gameOrigin(game) === 'steam'
  const coverUrl = game.coverFile ? `cover://img/${encodeURIComponent(game.coverFile)}` : null

  // Fiche du jeu + succès (relus à chaque changement de jeu ou de langue, ou quand il est renommé)
  const lang = useLanguage()
  useEffect(() => {
    setInfo(null)
    let cancelled = false
    setLoading(true)
    window.api
      .gameInfo(game.id)
      .then((result) => !cancelled && setInfo(result))
      .catch(() => !cancelled && setInfo({ sheet: null, achievements: null }))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [game.id, game.name, lang])

  // Avis, joueurs en ligne, âge, actualités : demandés à part, ils arrivent un peu après la fiche
  useEffect(() => {
    setExtras(null)
    let cancelled = false
    window.api
      .gameExtras(game.id)
      .then((result) => !cancelled && setExtras(result))
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [game.id, game.name, lang])

  // Ce qu'on pense de ce jeu, et nos amis, d'après le carnet de jeux
  const carnet = useCarnet()
  const key = carnetKey(game.name)
  const myEntry = carnet?.mine.find((entry) => entry.key === key)
  const friendRatings = (carnet?.friends ?? [])
    .map((friend) => friend.entries.find((entry) => entry.key === key)?.rating ?? 0)
    .filter((rating) => rating > 0)

  const sheet = info?.sheet ?? null
  const achievements = info?.achievements ?? null
  const unlockedCount = achievements?.filter((a) => a.unlockedAt).length ?? 0
  const facts = sheetFacts(sheet)
  // Infos du PC, quand la fiche ne les donne pas : éditeur lu dans le .exe, dossier d'un jeu local
  if (game.publisher && !facts.some(([label]) => label === t('Éditeur'))) facts.push([t('Éditeur'), game.publisher])
  if (gameOrigin(game) === 'pc' && game.installed !== false) {
    const exe = game.realExePath ?? game.exePath
    facts.push([t('Dossier'), game.gameFolder ?? exe.slice(0, exe.lastIndexOf('\\'))])
  }
  const store = sheet // l'image de fond et les captures n'existent que pour les fiches Steam
  // (une fiche gardée en cache par une ancienne version de l'appli n'a pas de liste de bandes-annonces)
  const trailer = sheet?.trailers?.[0] ?? null
  /**
   * « Mode cinéma » : le jeu a une bande-annonce. Fond noir opaque dès l'ouverture (la lave du hub et l'image de
   * fond ne se voient pas), la vidéo y apparaît en fondu. Annulé si la vidéo ne peut pas être lue, ou si le
   * joueur a coupé les bandes-annonces (interrupteur « Bande-annonce » de la fiche, retenu dans les paramètres).
   */
  const hasTrailer = trailer !== null && !trailerFailed
  const cinema = hasTrailer && trailerVolume.enabled === true
  // (autre bande-annonce : on lui redonne sa chance)
  useEffect(() => setTrailerFailed(false), [trailer?.hlsUrl])
  const reviews = extras?.reviews ?? null
  const ageRating = extras?.ageRating ?? null
  const playersNow = extras?.playersNow ?? null
  const news = extras?.news ?? []

  // Ouverture : pas de bulle (morphIn « plain »). La boîte de l'étagère devient la jaquette de la fiche
  // (coverHandoff.ts) et le reste apparaît en cascade (styles.css) ; sans boîte (autre jeu au centre, mur…), la
  // jaquette monte à sa place (gd-cover-in). Fermeture : le même chemin à l'envers, sur la copie de la fiche.
  const overlayRef = useRef<HTMLDivElement>(null)
  const gameIdRef = useRef(game.id)
  gameIdRef.current = game.id
  useLayoutEffect(() => {
    const overlay = overlayRef.current!
    morphIn(overlay, true)
    const cover = overlay.querySelector<HTMLElement>('.gd-cover')
    if (cover) handOffToDetails(cover, gameIdRef.current)
    return () => {
      // (animations réduites : morph.ts ne joue pas de fermeture, la boîte revient tout de suite)
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) release()
      // (photo prise AVANT la copie de la fiche par morphOut : la copie aurait une vidéo vide)
      const trailerFrame = grabTrailerFrame(overlay)
      const gameId = gameIdRef.current
      morphOut(overlay, overlay, (ghost) => closeFlight(ghost, trailerFrame, gameId))
    }
  }, [])
  // Défilement des captures d'écran avec les flèches : une capture et demie à chaque fois
  const shotsRef = useRef<HTMLDivElement>(null)
  const scrollShots = (direction: number): void => {
    const strip = shotsRef.current
    if (strip) strip.scrollBy({ left: direction * strip.clientWidth * 0.7, behavior: 'smooth' })
  }

  // --- Manette / flèches du clavier (appelé par App.tsx, voir navRef) ---
  // Gauche : Jouer, puis Modifier · Jaquette côte à côte, puis la barre de volume (si une bande-annonce joue).
  // Droite : les infos, que haut / bas font défiler. Les directions ne changent JAMAIS de jeu ici :
  // on change de jeu seulement depuis le carrousel.
  // « Voir l'extrait » (bouton en haut des infos) : tout s'efface sauf la vidéo et la barre de volume.
  // Une barre de lecture apparaît (TrailerTimeline.tsx). B / la flèche ramènent la fiche ; gauche / droite
  // reculent / avancent de 5 s ; haut / bas règlent le volume ; A met en pause.
  // Interrupteur « Bande-annonce » (à droite de « Voir l'extrait ») : coupe / remet la vidéo, retenu dans les
  // paramètres. Il est là pour tout jeu qui a une bande-annonce, même coupée (pour pouvoir la remettre).
  const volumeShown = cinema && trailerPlaying
  // (la bande-annonce s'arrête alors que la barre de volume ou « Voir l'extrait » était choisi : on se replace)
  useEffect(() => {
    if (padFocus === 'volume' && !volumeShown) setPadFocus('edit')
    if (padFocus === 'watch' && !volumeShown) setPadFocus(hasTrailer ? 'trailerSwitch' : 'info')
    if (padFocus === 'trailerSwitch' && !hasTrailer) setPadFocus('info')
  }, [padFocus, volumeShown, hasTrailer])
  // (plus de vidéo : on ne reste pas devant un écran vide)
  useEffect(() => {
    if (!volumeShown) setWatching(false)
  }, [volumeShown])
  if (padFocus && padFocus !== 'info' && padFocus !== 'watch' && padFocus !== 'trailerSwitch') {
    lastLeftFocus.current = padFocus
  }

  /**
   * Lance « Voir l'extrait ». La barre de volume glisse alors de sa place (sous le jeu) jusqu'au centre du bas de
   * l'écran : on mesure ici, AVANT qu'elle bouge, le chemin à faire (variables --volume-dx / --volume-dy de
   * styles.css). Le CSS seul ne peut pas savoir où est le centre par rapport à elle.
   */
  const startWatching = (): void => {
    const overlay = overlayRef.current
    const volume = overlay?.querySelector<HTMLElement>('.gd-volume')
    if (overlay && volume) {
      const rect = volume.getBoundingClientRect()
      const targetY = window.innerHeight - WATCH_VOLUME_BOTTOM - rect.height / 2
      overlay.style.setProperty('--volume-dx', `${window.innerWidth / 2 - (rect.left + rect.width / 2)}px`)
      overlay.style.setProperty('--volume-dy', `${targetY - (rect.top + rect.height / 2)}px`)
    }
    setWatching(true)
  }
  /** Retour aux infos : la vidéo repart si on l'avait mise en pause (elle reste en fond, elle ne doit pas figer). */
  const stopWatching = (): void => {
    setWatching(false)
    if (trailerVideo?.paused) trailerVideo.play().catch(() => undefined)
  }

  const scrollInfo = (direction: number): void => {
    rightRef.current?.scrollBy({ top: direction * 200, behavior: 'smooth' })
  }
  navRef.current = (action: NavAction): boolean => {
    // Pendant l'extrait, comme un lecteur vidéo : gauche / droite reculent / avancent, haut / bas règlent le
    // volume, A met en pause, B revient aux infos
    if (watching) {
      if (action === 'back') stopWatching()
      else if (action === 'confirm') togglePlay(trailerVideo)
      else if (action === 'left' || action === 'right') seekVideo(trailerVideo, action === 'left' ? -SEEK_STEP : SEEK_STEP)
      else if (action === 'up' || action === 'down')
        trailerVolume.setVolume(trailerVolume.volume + (action === 'down' ? -VOLUME_STEP : VOLUME_STEP))
      else return false
      return true
    }
    if (action === 'back') return false // (B ferme la fiche : App.tsx)
    const isDirection = action === 'up' || action === 'down' || action === 'left' || action === 'right'
    // Premier appui sur une direction : on montre seulement où on est (sur « Jouer »)
    if (isDirection && padFocus === null) {
      setPadFocus('play')
      return true
    }
    const focus = padFocus ?? 'play'
    switch (action) {
      case 'up':
        // (infos tout en haut : on remonte sur « Voir l'extrait », ou sur l'interrupteur s'il est seul)
        if (focus === 'info' && hasTrailer && (rightRef.current?.scrollTop ?? 0) <= 0)
          setPadFocus(volumeShown ? 'watch' : 'trailerSwitch')
        else if (focus === 'info') scrollInfo(-1)
        else if (focus === 'volume') setPadFocus('edit')
        else if (focus === 'edit' || focus === 'cover') setPadFocus('play')
        return true
      case 'down':
        if (focus === 'info') scrollInfo(1)
        else if (focus === 'watch' || focus === 'trailerSwitch') setPadFocus('info')
        else if (focus === 'play') setPadFocus('edit')
        else if ((focus === 'edit' || focus === 'cover') && volumeShown) setPadFocus('volume')
        return true
      case 'left':
        if (focus === 'trailerSwitch' && volumeShown) setPadFocus('watch')
        else if (focus === 'info' || focus === 'watch' || focus === 'trailerSwitch') setPadFocus(lastLeftFocus.current)
        else if (focus === 'cover') setPadFocus('edit')
        else if (focus === 'volume') trailerVolume.setVolume(trailerVolume.volume - VOLUME_STEP)
        return true
      case 'right':
        if (focus === 'edit') setPadFocus('cover')
        else if (focus === 'volume') trailerVolume.setVolume(trailerVolume.volume + VOLUME_STEP)
        else if (focus === 'watch') setPadFocus('trailerSwitch')
        else if (focus === 'play' || focus === 'cover')
          setPadFocus(volumeShown ? 'watch' : hasTrailer ? 'trailerSwitch' : 'info')
        return true
      case 'confirm':
        if (focus === 'play') onPlay()
        else if (focus === 'edit') onEdit()
        else if (focus === 'cover') onCover()
        else if (focus === 'volume') trailerVolume.toggleMute()
        else if (focus === 'watch') startWatching()
        else if (focus === 'trailerSwitch') trailerVolume.setEnabled(!trailerVolume.enabled)
        return true
      default:
        return false
    }
  }
  const focusClass = (target: PadFocus): string => (padFocus === target ? ' gd-pad-focus' : '')

  return (
    <div className={`gd-overlay${cinema ? ' cinema' : ''}${watching ? ' watching' : ''}`} ref={overlayRef}>
      {/* Fond : l'image de la page Steam, ou la jaquette floutée. PAS pour un jeu avec une bande-annonce : le fond
          reste noir jusqu'à ce que la vidéo apparaisse en fondu (sinon l'image se montrait 1 s puis la vidéo la
          remplaçait d'un coup). L'image revient seulement si la vidéo ne peut pas être lue. */}
      {!cinema && (store?.background || coverUrl) && (
        <div
          className={`gd-bg${store?.background ? '' : ' blurred'}`}
          style={{ backgroundImage: `url("${store?.background ?? coverUrl}")` }}
        />
      )}
      {/* Par-dessus : la bande-annonce, qui apparaît en fondu quand elle démarre */}
      {cinema && trailer && (
        <TrailerBackground
          key={trailer.hlsUrl}
          trailer={trailer}
          active={active}
          volume={trailerVolume.volume}
          onPlayingChange={setTrailerPlaying}
          onFailed={() => setTrailerFailed(true)}
          onVideo={setTrailerVideo}
        />
      )}
      {/* Barre de lecture : seulement pendant « Voir l'extrait », en bas, au-dessus de la barre de volume */}
      {cinema && <TrailerTimeline video={trailerVideo} visible={watching} />}

      <button className="btn btn-ghost gd-back" onClick={onClose}>
        {t('← Retour')}
      </button>
      {/* Pendant l'extrait : à la place de « Retour », on revient aux infos (B aussi) */}
      {cinema && (
        <button
          className="btn btn-ghost gd-unwatch"
          onClick={stopWatching}
          tabIndex={watching ? 0 : -1}
          aria-label={t('Retour aux infos')}
          title={t('Retour aux infos')}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M19 12H5m6-6.5L4.5 12l6.5 6.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      )}

      {/* À gauche : le jeu */}
      <div className="gd-left" key={game.id}>
        <div className="gd-cover">
          {coverUrl ? <img src={coverUrl} alt="" /> : <span>{game.name.charAt(0)}</span>}
        </div>
        {/* Jouer, et dessous Modifier et Jaquette : un seul trait pour les trois (ActionRow.tsx) */}
        <ActionRow className="gd-actions" active={padFocus === null || padFocus === 'play' ? 0 : padFocus === 'edit' ? 1 : padFocus === 'cover' ? 2 : null}>
          <PlayButton
            className={focusClass('play').trim()}
            label={playLabel}
            install={game.installed === false}
            download={game.installed === false ? download : undefined}
            opening={opening}
            onClick={onPlay}
            disabled={running}
          />
          <div className="gd-left-actions">
            <button className={`btn action-word${focusClass('edit')}`} onClick={onEdit}>
              {editLabel}
            </button>
            <button className={`btn action-word${focusClass('cover')}`} onClick={onCover}>
              {t('Jaquette')}
            </button>
          </div>
        </ActionRow>
        {/* Volume de la bande-annonce, sous le jeu. Sa place est gardée dès l'ouverture (sinon la jaquette
            remonterait quand la vidéo démarre) ; il apparaît en fondu quand elle joue. */}
        {cinema && <TrailerVolume control={trailerVolume} visible={trailerPlaying} padFocus={padFocus === 'volume'} />}
      </div>

      {/* À droite : les infos (on peut les faire défiler) */}
      <div className={`gd-right${focusClass('info')}`} ref={setRightRef} key={`info-${game.id}`}>
        <h2 className="gd-title">{game.name}</h2>
        <div className="details-origin">
          <span className={`origin-tag origin-${gameOrigin(game)}`}>{originLabel(game)}</span>
          {otherCopies.length > 0 && (
            <span className="hint">
              {t('Aussi : {magasins}', {
                magasins: otherCopies
                  .map((c) => (c.installed === false ? t('{magasin} (pas installé)', { magasin: originLabel(c) }) : originLabel(c)))
                  .join(', ')
              })}
            </span>
          )}
        </div>
        <p className="gd-stats">
          {stats.map((text, index) => (
            <span key={index}>{text}</span>
          ))}
        </p>

        {/* « Voir l'extrait » : cache les infos pour regarder la bande-annonce en grand. Sa place est gardée dès
            l'ouverture (sinon les infos sauteraient quand la vidéo démarre) ; il apparaît quand elle joue. */}
        {/* À côté : l'interrupteur « Bande-annonce » (coupe / remet la vidéo pour toutes les fiches, retenu dans
            les paramètres). Visible pour tout jeu qui a une bande-annonce, même coupée. */}
        {hasTrailer && trailerVolume.enabled !== null && (
          <ActionRow
            className="gd-trailer-row"
            active={padFocus === 'watch' ? 0 : padFocus === 'trailerSwitch' ? (cinema ? 1 : 0) : null}
          >
            {cinema && (
              <button
                className={`gd-watch action-word${trailerPlaying ? ' visible' : ''}${focusClass('watch')}`}
                onClick={startWatching}
                tabIndex={trailerPlaying ? 0 : -1}
                aria-hidden={!trailerPlaying}
              >
                <span className="gd-watch-icon" aria-hidden="true">
                  <PlayIcon />
                </span>
                {t("Voir l'extrait")}
              </button>
            )}
            <button
              className={`gd-switch action-word${trailerVolume.enabled ? ' on' : ''}${focusClass('trailerSwitch')}`}
              role="switch"
              aria-checked={trailerVolume.enabled === true}
              onClick={() => trailerVolume.setEnabled(!trailerVolume.enabled)}
              title={trailerVolume.enabled ? t('Ne plus afficher les bandes-annonces') : t('Afficher les bandes-annonces')}
            >
              <span className="gd-switch-track" aria-hidden="true">
                <span className="gd-switch-knob" />
              </span>
              {t('Bande-annonce')}
            </button>
          </ActionRow>
        )}

        {/* Avis des joueurs, joueurs en ligne, âge : de la page Steam du jeu (aussi pour un jeu Epic qui y est) ;
            notre note et celle de nos amis : le carnet de jeux (carnet/) */}
        {(reviews || playersNow !== null || ageRating || myEntry || friendRatings.length > 0) && (
          <div className="gd-badges">
            {myEntry?.rating ? (
              <span className="gd-badge gd-carnet">
                <Stars rating={myEntry.rating} size={14} />
                {myEntry.liked && <Heart filled size={14} />}
                <span className="gd-badge-sub">{t('ta note')}</span>
              </span>
            ) : null}
            {friendRatings.length > 0 && (
              <span className="gd-badge gd-carnet">
                <Stars rating={Math.round(friendRatings.reduce((sum, r) => sum + r, 0) / friendRatings.length)} size={14} />
                <span className="gd-badge-sub">
                  {friendRatings.length > 1 ? tn(friendRatings.length, '{n} ami', '{n} amis') : t('un ami')}
                </span>
              </span>
            )}
            {ageRating && (
              <span className="gd-age" title={ratingReasons(ageRating) || undefined}>
                {ageRating.imageUrl ? (
                  <img src={ageRating.imageUrl} alt={`${ageRating.agency} ${ageRating.rating.toUpperCase()}`} />
                ) : (
                  <span className="gd-badge">
                    {ageRating.agency} {ageRating.rating.toUpperCase()}
                  </span>
                )}
                {ageRating.descriptors.length > 0 && <span className="gd-age-why">{ratingReasons(ageRating)}</span>}
              </span>
            )}
            {reviews && (
              <span className={`gd-badge gd-reviews ${reviewsTone(reviews.score)}`}>
                {reviewsText(reviews)}
                <span className="gd-badge-sub">{tn(reviews.count, 'de {n} avis', 'de {n} avis¦plusieurs')}</span>
              </span>
            )}
            {playersNow !== null && playersNow > 0 && (
              <span className="gd-badge gd-players">
                <span className="gd-live-dot" aria-hidden="true" />
                {extras?.fromSteamCopy
                  ? tn(playersNow, '{n} joueur en ce moment sur Steam', '{n} joueurs en ce moment sur Steam')
                  : tn(playersNow, '{n} joueur en ce moment', '{n} joueurs en ce moment')}
              </span>
            )}
          </div>
        )}

        {loading && <p className="hint">{t('Chargement de la fiche du jeu…')}</p>}
        {!loading && !sheet && (
          <p className="hint">
            {t("Pas de fiche trouvée pour ce jeu (jeu peu connu, nom différent, ou pas d'Internet). Astuce : vérifie que son nom est exact dans « {bouton} ».", { bouton: editLabel })}
          </p>
        )}

        {sheet?.shortDescription && <p className="gd-desc">{sheet.shortDescription}</p>}
        {sheet && (
          <p className="gd-source">
            {sheet.source === 'steam'
              ? t('Source : page Steam du jeu')
              : sheet.source === 'gog'
                ? t('Source : page GOG du jeu')
                : t('Source : Wikipédia et Wikidata (licence CC BY-SA)')}
          </p>
        )}

        {facts.length > 0 && (
          <dl className="gd-facts">
            {facts.map(([label, value], index) => (
              <div key={index}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )}

        {store && store.screenshots.length > 0 && (
          <div className="gd-shots-wrap">
            <div className="gd-shots" ref={shotsRef}>
              {store.screenshots.map((url) => (
                <img key={url} src={url} alt="" loading="lazy" />
              ))}
            </div>
            <button className="gd-shots-arrow prev" aria-label={t('Précédent')} onClick={() => scrollShots(-1)}>
              ‹
            </button>
            <button className="gd-shots-arrow next" aria-label={t('Suivant')} onClick={() => scrollShots(1)}>
              ›
            </button>
          </div>
        )}

        {/* Dernières actualités (annonces de l'éditeur : dans SA langue, souvent l'anglais) */}
        {news.length > 0 && (
          <section className="gd-section gd-news">
            <h3>{t('Actualités')}</h3>
            <ul>
              {news.map((item) => (
                <li key={item.url}>
                  <a href={item.url} target="_blank" rel="noreferrer">
                    <span className="gd-news-title">{item.title}</span>
                    <span className="gd-news-date">{timeAgo(item.date)}</span>
                    {item.excerpt && <span className="gd-news-text">{item.excerpt}</span>}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        {isSteam && !loading && (
          <section className="gd-section">
            <h3>
              <svg className="gd-trophy" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M7 4h10v5a5 5 0 0 1-10 0V4Zm0 2H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v4m-3.5 2h7"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              {t('Succès')}
              {achievements && (
                <span className="gd-ach-count">
                  {unlockedCount} / {achievements.length}
                </span>
              )}
            </h3>
            {achievements ? (
              <>
                <div className="gd-progress">
                  <div style={{ width: `${(unlockedCount / achievements.length) * 100}%` }} />
                </div>
                <ul className="gd-ach-list">
                  {sortAchievements(achievements).map((a) => (
                    <AchievementRow key={a.id} achievement={a} />
                  ))}
                </ul>
              </>
            ) : (
              <p className="hint">
                {t('Pas de succès pour ce jeu, ou Steam ne les a pas encore enregistrés sur ce PC (lance le jeu une fois depuis Steam).')}
              </p>
            )}
          </section>
        )}
      </div>
    </div>
  )
})

export default GameDetails
