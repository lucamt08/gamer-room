// Bande-annonce du jeu en fond de sa fiche (GameDetails.tsx), comme sur une console : elle démarre AVEC le son
// juste après l'ouverture, apparaît en fondu sur un fond noir, et tourne en boucle. Le son monte doucement au
// départ (pas de bruit d'un coup). Le volume se règle avec la barre sous le jeu (TrailerVolume.tsx).
// Un jeu avec une bande-annonce a sa fiche en « mode cinéma » : fond noir opaque dès l'ouverture, ni lave du hub
// (ses reflets gênaient la vidéo) ni image de fond (elle se montrait 1 s avant d'être remplacée d'un coup).
// Si la vidéo ne peut pas être lue (onFailed), la fiche remet l'image de fond et la lave.
//
// Steam ne donne plus de simple fichier .mp4 : la vidéo arrive en petits morceaux (format HLS, fichier .m3u8).
// Chromium ne sait pas toujours lire ce format seul : on utilise alors hls.js, qui recolle les morceaux.
// hls.js n'est chargé qu'à la première bande-annonce (import() plus bas), pas au démarrage de l'appli.
// Démarrer avec le son est permis par « autoplayPolicy » (main/hub.ts) : Chromium l'interdit sinon sans clic.
//
// Qualité : la meilleure dès le départ (voir plus bas). Connexion LENTE : la vidéo met plus longtemps à
// apparaître (le fond reste noir en attendant), puis hls.js baisse la qualité pour ne pas couper ;
// la vitesse mesurée est retenue, et les fois suivantes il démarre directement à la qualité qui tient.
// PAS D'INTERNET (ou vidéo introuvable) : hls.js abandonne après quelques essais, la fiche remet l'image de
// fond, pas de barre de volume, rien ne plante. Coupure en cours de vidéo : pareil, en fondu.
//
// La vidéo s'arrête quand le hub n'est plus à l'écran : jeu lancé, hub caché (`active` = false).
// Elle n'est pas montrée si Windows demande moins d'animations (prefers-reduced-motion).
import { useEffect, useRef, useState } from 'react'
import type Hls from 'hls.js'
import type { GameTrailer } from '@shared/types'

interface Props {
  trailer: GameTrailer
  /** false = le hub n'est plus à l'écran (jeu lancé…) : la vidéo est mise en pause. */
  active: boolean
  /** Volume, de 0 (coupé) à 100 (barre de volume de la fiche). */
  volume: number
  /** Prévient la fiche quand la vidéo se met à jouer (ou s'arrête) : « mode cinéma » et barre de volume. */
  onPlayingChange: (playing: boolean) => void
  /** La vidéo ne peut pas être lue (pas d'Internet, vidéo introuvable, moins d'animations) : la fiche remet l'image. */
  onFailed: () => void
  /** Donne l'élément vidéo à la fiche (barre de lecture de « Voir l'extrait », TrailerTimeline.tsx). */
  onVideo: (video: HTMLVideoElement | null) => void
}

/** Attente avant de charger la vidéo : la fiche commence à apparaître d'abord (animation d'ouverture). */
const START_DELAY = 500
/** Durée de la montée du son au départ de la vidéo. */
const SOUND_RAMP = 900

const reducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// --- Qualité de la vidéo ---
// Steam donne chaque bande-annonce en 4 qualités (360p à 1080p), en morceaux de 3 s. Sans rien savoir de la
// connexion, hls.js commence prudemment en basse qualité et ne monte qu'au morceau suivant (≈ 3 s floues).
// On démarre donc directement à la meilleure qualité, et on retient la vitesse mesurée pour les fois suivantes.
// Connexion lente ou coupée : voir le commentaire en haut du fichier.

/** Vitesse supposée tant qu'on n'a rien mesuré (en bits par seconde) : 20 Mbit/s. */
const FAST_CONNECTION = 20_000_000
/** En dessous de cette vitesse mesurée (1080p ≈ 5,8 Mbit/s, avec de la marge), on ne force pas la 1080p. */
const FAST_CONNECTION_MIN = 8_000_000
/** Où la vitesse mesurée est gardée (stockage de l'interface, dans le dossier de Gamer Room). */
const SPEED_KEY = 'trailerBandwidth'

/** Vitesse mesurée lors d'une bande-annonce précédente, ou null. */
function rememberedSpeed(): number | null {
  const value = Number(window.localStorage.getItem(SPEED_KEY))
  return value > 0 ? value : null
}

function rememberSpeed(bitsPerSecond: number): void {
  if (bitsPerSecond > 0) window.localStorage.setItem(SPEED_KEY, String(Math.round(bitsPerSecond)))
}

export default function TrailerBackground({ trailer, active, volume, onPlayingChange, onFailed, onVideo }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)
  /** true dès que la vidéo joue vraiment (avant : la vidéo est invisible, le fond reste noir). */
  const [playing, setPlaying] = useState(false)
  /** Montée du son au départ : de 0 à 1, multiplié par le volume choisi. */
  const [ramp, setRamp] = useState(0)

  // La fiche suit : fond opaque (sans lave) tant que la vidéo joue, retour à la lave sinon
  useEffect(() => {
    onPlayingChange(playing)
  }, [playing, onPlayingChange])
  useEffect(() => () => onPlayingChange(false), [onPlayingChange])

  // (gardé dans une référence : la fiche donne une nouvelle fonction à chaque affichage)
  const failedRef = useRef(onFailed)
  failedRef.current = onFailed

  // La fiche reçoit la vidéo (pour la barre de lecture), et la perd quand la bande-annonce disparaît
  useEffect(() => {
    onVideo(videoRef.current)
    return () => onVideo(null)
  }, [onVideo])

  // Charge la vidéo (une nouvelle à chaque changement de jeu)
  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    if (reducedMotion()) return failedRef.current() // (pas de vidéo : l'image de fond à la place)
    setPlaying(false)
    let hls: Hls | null = null
    let cancelled = false

    const timer = window.setTimeout(async () => {
      // hls.js d'abord (même si Chromium sait lire le HLS seul) : c'est lui qui nous laisse choisir la qualité
      const { default: HlsPlayer } = await import('hls.js')
      if (cancelled) return
      if (!HlsPlayer.isSupported()) {
        if (video.canPlayType('application/vnd.apple.mpegurl')) video.src = trailer.hlsUrl
        else failedRef.current()
        return
      }
      const knownSpeed = rememberedSpeed()
      hls = new HlsPlayer({
        enableWorker: false, // (pas de « worker » en blob:, que la politique de sécurité de l'interface refuse)
        capLevelToPlayerSize: true, // jamais plus grand que l'écran
        // Vitesse de connexion supposée avant de mesurer : celle retenue la dernière fois, sinon « rapide »
        abrEwmaDefaultEstimate: knownSpeed ?? FAST_CONNECTION
      })
      const player = hls
      // Meilleure qualité dès la première image, sauf si on SAIT que la connexion est lente (mesurée avant) :
      // hls.js choisit alors la qualité qui tient. Ensuite, il baisse tout seul si la connexion ne suit plus.
      player.on(HlsPlayer.Events.MANIFEST_PARSED, (_event, data) => {
        if (knownSpeed === null || knownSpeed >= FAST_CONNECTION_MIN) player.startLevel = data.levels.length - 1
      })
      // Vitesse mesurée gardée pour la prochaine bande-annonce (même après un redémarrage)
      player.on(HlsPlayer.Events.FRAG_LOADED, () => rememberSpeed(player.bandwidthEstimate))
      player.loadSource(trailer.hlsUrl)
      player.attachMedia(video)
      // Erreur grave (vidéo introuvable, pas d'Internet) : on abandonne, la fiche remet l'image de fond
      hls.on(HlsPlayer.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          hls?.destroy()
          hls = null
          setPlaying(false)
          failedRef.current()
        }
      })
    }, START_DELAY)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
      hls?.destroy()
      video.removeAttribute('src')
      video.load()
    }
  }, [trailer.hlsUrl])

  // Le son monte doucement quand la vidéo démarre
  useEffect(() => {
    if (!playing) return setRamp(0)
    const start = performance.now()
    let frame = 0
    const step = (now: number): void => {
      // (Math.max : l'heure donnée par requestAnimationFrame est celle du DÉBUT de l'image, parfois un peu AVANT
      // `start` → progression négative → volume négatif → erreur qui effaçait toute l'interface, écran noir)
      const progress = Math.max(0, Math.min(1, (now - start) / SOUND_RAMP))
      setRamp(progress)
      if (progress < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [playing])

  // Volume posé directement sur la vidéo (0 = coupé)
  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    // (toujours entre 0 et 1 : Chromium refuse tout autre volume avec une erreur)
    video.volume = Math.max(0, Math.min(1, (volume / 100) * ramp))
    video.muted = volume === 0
  }, [volume, ramp])

  // Pause quand le hub n'est plus à l'écran, reprise quand il revient
  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    if (active) video.play().catch(() => undefined)
    else video.pause()
  }, [active])

  return (
    <>
      <video
        ref={videoRef}
        className={`gd-trailer${playing ? ' playing' : ''}`}
        loop
        playsInline
        autoPlay={active}
        onPlaying={() => setPlaying(true)}
        onError={() => setPlaying(false)}
        aria-hidden="true"
      />
      {/* Ombre à gauche et en bas, par-dessus la vidéo : les textes de la fiche restent lisibles */}
      <div className={`gd-trailer-shade${playing ? ' playing' : ''}`} aria-hidden="true" />
    </>
  )
}
