// Le fond du hub quand il montre le JEU CHOISI (Paramètres → Apparence → « Derrière le carrousel », shared/carousel.ts) :
//  - « Image animée » : sa grande image, puis son image animée SteamGridDB par-dessus dès qu'elle est chargée ; si
//    cette « image animée » est en fait un extrait de vidéo (caméra qui bouge, plans qui changent), l'image fixe
//    reste (animationCheck.ts, choix d'Isaac) ;
//  - « Bande-annonce » : sa grande image, puis après 3 s sa bande-annonce Steam, sans le son ;
//  - « Image du jeu » : sa grande image, fixe ;
//  - « Jaquette floutée » : sa jaquette, agrandie et floue (marche pour tous les jeux).
// (« Fond animé » : pas d'image, c'est la lave, aux couleurs du jeu : lava/LavaBackground.tsx. Lui ne se met PAS en
// retrait pendant le défilement : il reste tel quel, seules ses couleurs glissent vers celles du nouveau jeu, choix
// d'Isaac.) Un jeu sans grande image : sa jaquette floutée.
//
// SANS CLIGNOTEMENT quand on fait défiler les jeux : l'image se met en retrait (elle s'assombrit) pendant qu'on défile,
// et l'image du nouveau jeu n'arrive qu'une fois arrêté (SETTLE_MS sans bouger). Chaque nouvelle image s'empile
// au-dessus de l'ancienne en fondu ; celles d'en dessous ne sont retirées qu'une fois cachées (et ce qu'elles
// chargeaient est arrêté : image animée, bande-annonce). Repris de la maquette (maquettes/carrousel-fond).
//
// Sous le fond, la lave reste là, en pause (lavaLink.covered) : au lancement d'un jeu, le fond s'efface et la lave
// prend la suite comme d'habitude (elle s'embrase aux couleurs du jeu puis finit au noir, voir LavaBackground.tsx).
// Au retour au hub, l'image revient en fondu par-dessus la lave qui se calme.
// Les cartes de l'étagère prennent la lumière de l'image (backdropLight.ts), comme elles prennent celle de la lave.
import { useEffect, useRef, useState } from 'react'
import type Hls from 'hls.js'
import type { Game } from '@shared/types'
import type { HubBackdrop as BackdropMode } from '@shared/carousel'
import { coverUrl, loadArt } from '../home/useShowcase'
import { lightFromImage, setLavaCovered, setLightBrightness } from './backdropLight'
import { isCalmAnimation } from './animationCheck'
import './hubBackdrop.css'

/** Temps sans changer de jeu avant de montrer son image (ms). */
const SETTLE_MS = 450
/** Durée du fondu d'une nouvelle image (comme dans hubBackdrop.css). */
const FADE_MS = 800
/** Temps sur le même jeu avant sa bande-annonce (ms). */
const TRAILER_DELAY_MS = 3000
/** La bande-annonce commence ici (s) : on saute les écrans de classification et le noir du début. */
const TRAILER_START_S = 6
/** Images animées regardées au plus pour un jeu (chacune une seule fois) : au-delà, l'image fixe reste. */
const MAX_CHECKS = 3
/** Lumière des cartes quand le fond est en retrait (il s'assombrit, elles aussi). */
const DIM_LIGHT = 0.4

interface Props {
  mode: BackdropMode
  /** Le jeu choisi sur l'étagère. */
  game: Game | undefined
  /** Le hub est « au repos » (pas de lancement, cartes à leur place) : sinon le fond s'efface et la lave prend la suite. */
  shown: boolean
  /** Le hub est à l'écran (sinon la bande-annonce est mise en pause). */
  active: boolean
  /** Le fond recouvre entièrement la lave (elle peut se mettre en pause) ? */
  onCoveringChange: (covering: boolean) => void
}

/** Ce qu'il faut arrêter quand une couche est retirée (téléchargement de l'image animée, bande-annonce). */
const cleanups = new WeakMap<Element, (() => void)[]>()

function dropLayer(layer: Element): void {
  for (const stop of cleanups.get(layer) ?? []) stop()
  layer.remove()
}

const reducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * La jaquette floutée, dessinée UNE fois dans un petit canvas (aux proportions de l'écran), puis agrandie : un flou CSS
 * sur tout l'écran serait recalculé à chaque image du fondu. null si l'image ne se lit pas.
 */
async function blurredCover(url: string): Promise<HTMLCanvasElement | null> {
  const img = new Image()
  img.src = url
  try {
    await img.decode()
  } catch {
    return null
  }
  const canvas = document.createElement('canvas')
  canvas.width = 480
  canvas.height = Math.max(1, Math.round((480 * window.innerHeight) / Math.max(1, window.innerWidth)))
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  // (« cover », agrandie un peu : les bords flous ne laissent pas voir de bord net)
  const scale = Math.max(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight) * 1.2
  const w = img.naturalWidth * scale
  const h = img.naturalHeight * scale
  ctx.filter = 'blur(16px) saturate(1.2)'
  ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h)
  canvas.className = 'hub-backdrop-base'
  return canvas
}

/** Fait apparaître `el` en fondu (le navigateur doit d'abord voir son opacité 0, sinon pas de fondu). */
function fadeIn(el: HTMLElement): void {
  void el.offsetWidth
  el.classList.add('is-on')
}

export default function HubBackdrop({ mode, game, shown, active, onCoveringChange }: Props) {
  const layersRef = useRef<HTMLDivElement>(null)
  const commitId = useRef(0)
  const gameRef = useRef(game)
  gameRef.current = game
  const activeRef = useRef(active && shown)
  activeRef.current = active && shown
  const coveringChanged = useRef(onCoveringChange)
  coveringChanged.current = onCoveringChange
  /** Le fond se met en retrait : on fait défiler les jeux, la nouvelle image attend. */
  const [dim, setDim] = useState(false)
  /** Une image est entièrement affichée (son fondu est fini). */
  const [ready, setReady] = useState(false)
  const gameId = game?.id
  const cover = game ? coverUrl(game) : null
  // Nouveau jeu (ou autre fond choisi) : retrait, puis, une fois arrêté, l'image du jeu en fondu
  useEffect(() => {
    const layers = layersRef.current
    if (!layers) return
    // Fond animé (ou pas de jeu) : pas d'image, et pas de retrait : le fond reste tel quel pendant qu'on défile
    if (mode === 'motion' || !gameId) {
      commitId.current++
      for (const layer of Array.from(layers.children)) dropLayer(layer)
      setReady(false)
      setDim(false)
      return
    }
    // (rien d'affiché encore, au démarrage : l'image tout de suite)
    const first = layers.childElementCount === 0
    if (!first) setDim(true)
    const timer = window.setTimeout(() => void commit(gameId, mode), first ? 0 : SETTLE_MS)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId, cover, mode])

  /** Montre l'image du jeu (une nouvelle couche au-dessus des autres). */
  async function commit(id: string, wanted: BackdropMode): Promise<void> {
    const layers = layersRef.current
    if (!layers) return
    const run = ++commitId.current
    const current = gameRef.current
    const coverSrc = current && current.id === id ? coverUrl(current) : null
    const hero = wanted === 'blurred' ? null : (await loadArt(id)).hero
    if (run !== commitId.current) return
    // (pas de grande image pour ce jeu : sa jaquette floutée)
    const blurred = !hero
    const src = hero ?? coverSrc
    const layer = document.createElement('div')
    layer.className = `hub-backdrop-layer${blurred ? ' is-blurred' : ''}`
    cleanups.set(layer, [])
    if (src && blurred) {
      const canvas = await blurredCover(src)
      if (run !== commitId.current) return
      if (canvas) layer.appendChild(canvas)
    } else if (src) {
      const img = new Image()
      img.className = 'hub-backdrop-base'
      img.alt = ''
      img.src = src
      try {
        await img.decode()
      } catch {
        // image illisible : on montre quand même la couche (le fond reste sombre)
      }
      if (run !== commitId.current) return
      layer.appendChild(img)
    }
    layers.appendChild(layer)
    fadeIn(layer)
    setDim(false)
    void lightFromImage(src, coverSrc, blurred)
    // Les couches d'en dessous partent quand la nouvelle est entièrement là
    window.setTimeout(() => {
      if (!layer.isConnected) return
      let previous = layer.previousElementSibling
      while (previous) {
        const before = previous.previousElementSibling
        dropLayer(previous)
        previous = before
      }
      if (run === commitId.current) setReady(true)
    }, FADE_MS + 50)
    if (reducedMotion() || blurred) return // (réglage de Windows « animations réduites » : l'image reste fixe)
    if (wanted === 'animated') void loadAnimation(layer, id, run)
    if (wanted === 'trailer') {
      const timer = window.setTimeout(() => void playTrailer(layer, id, run), TRAILER_DELAY_MS)
      cleanups.get(layer)?.push(() => window.clearTimeout(timer))
    }
  }

  /**
   * Image animée SteamGridDB : téléchargée par-dessus l'image fixe, elle apparaît en fondu une fois chargée. Une image
   * pas encore regardée l'est d'abord (une fois pour toutes) : un extrait de vidéo n'est jamais montré, on essaie la
   * suivante (MAX_CHECKS au plus), sinon l'image fixe reste.
   */
  async function loadAnimation(layer: HTMLDivElement, id: string, run: number): Promise<void> {
    const candidates = await window.api.animatedHero(id).catch(() => [])
    // (couche retirée, ou autre jeu : on arrête de regarder)
    const looking = new AbortController()
    cleanups.get(layer)?.push(() => looking.abort())
    let url: string | null = null
    for (const candidate of candidates.slice(0, MAX_CHECKS)) {
      if (run !== commitId.current || !layer.isConnected) return
      let calm = candidate.calm
      if (calm === undefined) {
        const verdict = await isCalmAnimation(candidate.url, looking.signal)
        if (verdict === null) return // (on ne sait pas : l'image fixe reste, on regardera une autre fois)
        calm = verdict
        void window.api.animatedHeroChecked(candidate.url, verdict)
      }
      if (calm) {
        url = candidate.url
        break
      }
    }
    if (!url || run !== commitId.current || !layer.isConnected) return
    const anim = new Image()
    anim.className = 'hub-backdrop-motion'
    anim.alt = ''
    // (couche retirée : on arrête le téléchargement, souvent plusieurs Mo)
    cleanups.get(layer)?.push(() => {
      anim.onload = anim.onerror = null
      anim.removeAttribute('src')
    })
    anim.onload = () => {
      if (run !== commitId.current || !layer.isConnected) return
      layer.appendChild(anim)
      fadeIn(anim)
    }
    anim.src = url
  }

  /** Bande-annonce Steam (vidéo HLS, sans le son), en fondu par-dessus l'image dès qu'elle joue vraiment. */
  async function playTrailer(layer: HTMLDivElement, id: string, run: number): Promise<void> {
    const info = await window.api.gameInfo(id).catch(() => null)
    const url = info?.sheet?.trailers[0]?.hlsUrl
    if (!url || run !== commitId.current || !layer.isConnected) return
    const video = document.createElement('video')
    video.className = 'hub-backdrop-motion'
    video.muted = true
    video.loop = true
    video.playsInline = true
    layer.appendChild(video)
    let hls: Hls | null = null
    cleanups.get(layer)?.push(() => {
      hls?.destroy()
      hls = null
      video.pause()
      video.removeAttribute('src')
      video.load()
    })
    video.addEventListener(
      'playing',
      () => {
        if (run === commitId.current) fadeIn(video)
      },
      { once: true }
    )
    const play = (): void => {
      if (activeRef.current) video.play().catch(() => {})
    }
    const { default: HlsPlayer } = await import('hls.js')
    if (run !== commitId.current || !layer.isConnected) return
    if (!HlsPlayer.isSupported()) {
      video.src = url
      video.currentTime = TRAILER_START_S
      play()
      return
    }
    hls = new HlsPlayer({
      enableWorker: false, // (pas de « worker » en blob:, que la politique de sécurité de l'interface refuse)
      capLevelToPlayerSize: true, // jamais plus grand que l'écran
      startPosition: TRAILER_START_S
    })
    const player = hls
    // (la meilleure qualité dès la première image : c'est un fond plein écran ; hls.js baisse si Internet ne suit pas)
    player.on(HlsPlayer.Events.MANIFEST_PARSED, (_event, data) => {
      player.startLevel = data.levels.length - 1
      play()
    })
    // Erreur grave (vidéo introuvable, pas d'Internet) : on abandonne, l'image reste
    player.on(HlsPlayer.Events.ERROR, (_event, data) => {
      if (!data.fatal) return
      player.destroy()
      if (hls === player) hls = null
    })
    player.loadSource(url)
    player.attachMedia(video)
  }

  // Bande-annonce en pause quand le hub n'est pas à l'écran, ou pendant un lancement
  useEffect(() => {
    for (const video of Array.from(layersRef.current?.querySelectorAll('video') ?? [])) {
      if (active && shown) video.play().catch(() => {})
      else video.pause()
    }
  }, [active, shown])

  // La lumière des cartes suit le retrait du fond
  useEffect(() => setLightBrightness(dim ? DIM_LIGHT : 1), [dim])

  // Le fond recouvre-t-il la lave ? Seulement une fois son fondu d'apparition fini ; dès qu'il commence à s'effacer
  // (lancement d'un jeu), la lave repart, en même temps.
  const covering = mode !== 'motion' && shown && ready
  useEffect(() => {
    if (!covering) {
      setLavaCovered(false)
      coveringChanged.current(false)
      return
    }
    const timer = window.setTimeout(() => {
      setLavaCovered(true)
      coveringChanged.current(true)
    }, FADE_MS)
    return () => window.clearTimeout(timer)
  }, [covering])

  // Départ (autre fond choisi, autre DA) : tout s'arrête, la lave reprend
  useEffect(
    () => () => {
      commitId.current++
      for (const layer of Array.from(layersRef.current?.children ?? [])) dropLayer(layer)
      setLavaCovered(false)
    },
    []
  )

  return (
    <div
      className={`hub-backdrop${mode === 'motion' ? ' is-motion' : ''}${shown ? '' : ' is-hidden'}${dim ? ' is-dim' : ''}`}
      aria-hidden="true"
    >
      <div ref={layersRef} className="hub-backdrop-layers" />
      {/* Voiles pour lire ce qui est posé dessus (barre du haut, infos du jeu), selon la place du carrousel */}
      <div className="hub-backdrop-scrim hub-backdrop-scrim-top" />
      <div className="hub-backdrop-scrim hub-backdrop-scrim-side" />
      <div className="hub-backdrop-scrim hub-backdrop-scrim-bottom" />
      {/* Le retrait : un voile de la couleur du fond de la palette, pendant qu'on fait défiler les jeux */}
      <div className="hub-backdrop-dim" />
    </div>
  )
}
