// Radios en ligne du menu « Musique et vocal » : des dizaines de milliers de radios du monde entier, gratuites,
// sans compte et sans rien installer.
//
//  - La liste vient de Radio Browser (https://www.radio-browser.info) : un annuaire libre et gratuit, sans clé.
//  - Le son est joué par une petite fenêtre CACHÉE de Gamer Room (un lecteur <audio>, rien d'autre). Elle ne
//    dépend pas du hub : la radio continue quand on ferme le menu, pendant qu'on joue, et même si le hub est
//    recréé. Windows la voit comme un lecteur de musique : les touches ⏯ et « ce qui joue » (nowPlaying.ts)
//    marchent avec elle.
//  - Une seule musique à la fois : lancer une radio met YouTube Music en pause (ytMusic.ts), et inversement.

import { BrowserWindow } from 'electron'
import { playerCountry } from './appLanguage'
import { locale } from '@shared/i18n'
import type { RadioState, RadioStation } from '@shared/types'
import { IPC } from '@shared/ipc'
import { getJson } from './httpJson'
import { sendToHubAndMenu } from './toWindows'

/**
 * Serveurs de Radio Browser, essayés dans l'ordre. « all » choisit un serveur au hasard parmi ceux qui marchent
 * (c'est ce que l'annuaire conseille), « de1 » est le principal.
 */
const SERVERS = ['https://de1.api.radio-browser.info', 'https://all.api.radio-browser.info']

/** Ce que l'annuaire renvoie pour une radio (on ne garde que ces champs). */
interface RawStation {
  stationuuid: string
  name: string
  url_resolved: string
  favicon: string
  country: string
  countrycode?: string
  tags: string
  codec: string
  bitrate: number
  hls: number
}

/** Interroge l'annuaire (premier serveur qui répond). */
async function query(path: string): Promise<RawStation[]> {
  for (const server of SERVERS) {
    const result = await getJson(`${server}${path}`)
    if (Array.isArray(result)) return result as RawStation[]
  }
  return []
}

/** Le pays dans la langue du joueur (l'annuaire l'écrit en anglais). */
function countryName(raw: RawStation): string {
  const code = raw.countrycode ?? ''
  if (!/^[A-Z]{2}$/i.test(code)) return raw.country
  return new Intl.DisplayNames([locale()], { type: 'region' }).of(code.toUpperCase()) ?? raw.country
}

function toStation(raw: RawStation): RadioStation {
  return {
    id: raw.stationuuid,
    name: raw.name.trim(),
    url: raw.url_resolved,
    // Seulement les logos en https : l'interface n'affiche pas les images http (sécurité, index.html)
    logo: raw.favicon?.startsWith('https://') ? raw.favicon : null,
    country: countryName(raw),
    tags: raw.tags
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean)
      .slice(0, 3)
  }
}

/**
 * Cherche des radios. `kind` : 'top' (les plus écoutées du pays du joueur), 'tag' (un genre : pop, lofi…) ou 'name'.
 * Les radios « HLS » (flux découpés en morceaux, ex. RTL) sont écartées : le lecteur ne sait jouer que les flux
 * simples (MP3, AAC, OGG), comme la plupart des radios.
 */
export async function searchRadios(kind: 'top' | 'tag' | 'name', text: string): Promise<RadioStation[]> {
  const params = new URLSearchParams({ hidebroken: 'true', order: 'clickcount', reverse: 'true', limit: '60' })
  if (kind === 'top') params.set('countrycode', playerCountry())
  else if (kind === 'tag') params.set('tag', text.toLowerCase())
  else params.set('name', text)
  const raw = await query(`/json/stations/search?${params.toString()}`)
  const seen = new Set<string>()
  return raw
    .filter((station) => station.hls !== 1 && /^https?:\/\//i.test(station.url_resolved ?? ''))
    .filter((station) => {
      // La même radio apparaît souvent plusieurs fois (plusieurs qualités) : on garde la première
      const key = station.name.trim().toLowerCase()
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .slice(0, 40)
    .map(toStation)
}

// ---------------------------------------------------------------------------------------------------------
//  Le lecteur (fenêtre cachée)
// ---------------------------------------------------------------------------------------------------------

let player: BrowserWindow | null = null
let state: RadioState = { station: null, playing: false }
/** Appelé quand une radio démarre (ytMusic.ts met alors YouTube Music en pause). */
let onRadioStart: (() => void) | null = null

export function setOnRadioStart(listener: () => void): void {
  onRadioStart = listener
}

function sendState(): void {
  sendToHubAndMenu(IPC.radioState, state) // (le lecteur du menu en jeu la montre aussi)
}

/** La page du lecteur : juste un <audio>. Il prévient (titre de la page) quand il joue ou s'arrête. */
const PLAYER_PAGE =
  'data:text/html;charset=utf-8,' +
  encodeURIComponent(`<!doctype html><title>idle</title><audio id="a"></audio><script>
    const a = document.getElementById('a');
    a.addEventListener('playing', () => { document.title = 'playing' });
    a.addEventListener('pause', () => { document.title = 'paused' });
    a.addEventListener('error', () => { document.title = 'error' });
  </script>`)

async function getPlayer(): Promise<BrowserWindow> {
  if (player && !player.isDestroyed()) return player
  const created = new BrowserWindow({
    show: false,
    skipTaskbar: true,
    title: 'Gamer Room · Radio', // pas-a-traduire
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      // Caché, il doit quand même jouer sans être ralenti, et sans attendre un clic
      backgroundThrottling: false,
      autoplayPolicy: 'no-user-gesture-required',
      partition: 'radio'
    }
  })
  player = created
  // La page dit où en est le son par son titre (voir PLAYER_PAGE)
  created.webContents.on('page-title-updated', (_event, title) => {
    if (title === 'playing') state = { ...state, playing: true }
    else if (title === 'paused') state = { ...state, playing: false }
    else if (title === 'error') {
      console.warn(`[radio] Flux illisible : ${state.station?.name}`)
      state = { station: state.station, playing: false, error: true }
    }
    sendState()
  })
  created.on('closed', () => {
    if (player === created) player = null
  })
  await created.loadURL(PLAYER_PAGE)
  return created
}

/** Joue une radio (remplace celle en cours). */
export async function playRadio(station: RadioStation): Promise<void> {
  if (!/^https?:\/\//i.test(station.url)) return
  onRadioStart?.()
  const window = await getPlayer()
  state = { station, playing: false }
  sendState()
  // Le nom de la radio s'affiche dans la petite fenêtre de Windows (au-dessus du volume) et dans « ce qui joue »
  const script = `(() => {
    const a = document.getElementById('a');
    a.src = ${JSON.stringify(station.url)};
    a.volume = ${radioVolume.toFixed(3)};
    a.play().catch(() => { document.title = 'error' });
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: ${JSON.stringify(station.name)}, artist: 'Radio' });
    }
  })()`
  await window.webContents.executeJavaScript(script).catch(() => {})
  console.log(`[radio] Lecture : ${station.name}`)
}

/** Arrête la radio (le flux est coupé : plus rien ne se télécharge). */
export async function stopRadio(): Promise<void> {
  if (player && !player.isDestroyed()) {
    await player.webContents
      .executeJavaScript(`(() => { const a = document.getElementById('a'); a.pause(); a.removeAttribute('src'); a.load() })()`)
      .catch(() => {})
  }
  state = { station: null, playing: false }
  sendState()
}

export function getRadioState(): RadioState {
  return state
}

/** Gamer Room se ferme : la fenêtre cachée part avec elle. */
export function closeRadioPlayer(): void {
  if (player && !player.isDestroyed()) player.destroy()
  player = null
}

/** Volume de la radio (0 à 1), réglé par musicVolume.ts (curseur Musique, baissé pendant une bande-annonce). */
let radioVolume = 1

export function setRadioVolume(level: number): void {
  const clamped = Math.max(0, Math.min(1, level))
  if (Math.abs(clamped - radioVolume) < 0.002 && player) return
  radioVolume = clamped
  if (player && !player.isDestroyed()) {
    void player.webContents.executeJavaScript(`document.getElementById('a').volume = ${clamped.toFixed(3)}`).catch(() => {})
  }
}
