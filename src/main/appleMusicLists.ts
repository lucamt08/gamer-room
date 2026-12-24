// Le LECTEUR du menu en jeu et Apple Music : les familles de playlists (celles du joueur, et celles qu'Apple propose),
// tous les morceaux d'une playlist, et jouer à partir de n'importe lequel. Tout se passe dans la page d'Apple Music, que
// Gamer Room pilote déjà (appleMusicWeb.ts) ; ce qu'on lui demande, mot pour mot, est dans appleMusicPage.ts.
//
// Les familles sont lues quelques secondes après la connexion, puis gardées en mémoire (jamais sur le disque) : en jeu,
// le lecteur s'ouvre déjà rempli. Une famille qu'Apple refuse n'est simplement pas montrée.
import type { MusicPlayResult, MusicShelf, MusicTracksPage } from '@shared/types'
import { locale, t } from '@shared/i18n'
import { getAppleWebStatus, inPage, onAppleWebStatus, refreshAppleWebSoon, setAppleWebLiked } from './appleMusicWeb'
import { APPLE_ID, hopText, likeText, playListText, seekText, SHELF_IDS, shelfText, tracksText } from './appleMusicPage'

/** Les familles gardées sont relues au bout de ce temps, sans faire attendre (nouvelle playlist, classement du jour…) */
const FRESH_MS = 10 * 60_000
/** On laisse la page d'Apple finir de s'installer avant de lui demander les familles */
const FIRST_READ_MS = 3_000
const SHELF_TIMEOUT_MS = 12_000

let shelves: { list: MusicShelf[]; at: number } | null = null
let reading: Promise<MusicShelf[]> | null = null

onAppleWebStatus((state) => {
  // (un autre compte, peut-être : on ne garde rien de l'ancien)
  shelves = null
  reading = null
  if (state === 'connected') setTimeout(() => getAppleWebStatus().state === 'connected' && void readShelves(), FIRST_READ_MS)
})

async function readShelf(id: MusicShelf['id']): Promise<MusicShelf> {
  try {
    return { id, playlists: (await inPage<MusicShelf['playlists']>(shelfText(id, locale()), SHELF_TIMEOUT_MS)) ?? [] }
  } catch (error) {
    console.warn(`[apple-web] Famille « ${id} » illisible :`, (error as Error).message)
    return { id, playlists: [] }
  }
}

function readShelves(): Promise<MusicShelf[]> {
  if (reading) return reading
  const mine = Promise.all(SHELF_IDS.map(readShelf)).then((all) => {
    const list = all.filter((shelf) => shelf.playlists.length > 0)
    // (déconnecté entre-temps : ces listes ne sont plus à personne)
    if (reading !== mine) return list
    reading = null
    if (list.length > 0) {
      console.log(`[apple-web] Playlists du lecteur : ${list.map((shelf) => `${shelf.id} ${shelf.playlists.length}`).join(', ')}`)
      shelves = { list, at: Date.now() }
    }
    return list
  })
  reading = mine
  return mine
}

/** Les familles de playlists, dans l'ordre du lecteur. Vide : Apple Music n'est pas connecté, ou ne répond pas. */
export async function getAppleWebShelves(): Promise<MusicShelf[]> {
  if (getAppleWebStatus().state !== 'connected') return []
  if (!shelves) return readShelves()
  if (Date.now() - shelves.at > FRESH_MS) void readShelves()
  return shelves.list
}

/** Une centaine de morceaux d'une playlist ou d'un album, à partir de `offset`. */
export async function getAppleWebTracks(uri: string, offset: number): Promise<MusicTracksPage | { error: string }> {
  if (!APPLE_ID.test(uri)) return { error: t('Playlist inconnue.') }
  try {
    const page = await inPage<MusicTracksPage>(tracksText(uri, offset, locale()), 12_000)
    return page ?? { error: t("Apple Music n'est pas encore prêt.") }
  } catch (error) {
    console.warn('[apple-web] Morceaux illisibles :', (error as Error).message)
    return { error: t("Apple Music n'a pas répondu. Réessaie dans un instant.") }
  }
}

/** Fait un geste dans la page. `problem` : ce qu'on dit au joueur s'il ne passe pas. */
async function act(text: string, problem: string, timeoutMs = 8_000): Promise<MusicPlayResult> {
  try {
    const done = await inPage<boolean>(text, timeoutMs)
    refreshAppleWebSoon()
    return done ? { ok: true } : { ok: false, message: problem }
  } catch (error) {
    console.warn('[apple-web] Geste refusé :', (error as Error).message)
    return { ok: false, message: problem }
  }
}

/** Joue une playlist ou un album à partir d'un morceau (`mix` : mélangé, dans l'ordre, ou comme c'était réglé). */
export function playAppleWebFrom(uri: string, from: number, mix: boolean | null): Promise<MusicPlayResult> {
  if (!APPLE_ID.test(uri)) return Promise.resolve({ ok: false, message: t('Playlist inconnue.') })
  return act(playListText(uri, from, mix), t("Apple Music n'a pas lancé la playlist."), 20_000)
}

/** Va droit à un morceau d'« Ensuite » (`steps` : combien de places plus loin). */
export function hopAppleWeb(steps: number): Promise<MusicPlayResult> {
  return act(hopText(steps), t("Apple Music n'a pas lancé cette musique."))
}

export function seekAppleWeb(ms: number): Promise<MusicPlayResult> {
  return act(seekText(ms / 1000), t('Apple Music ne répond pas. Ouvre sa fenêtre pour vérifier.'))
}

/** Le cœur : le joueur aime ce morceau (Apple s'en sert pour ses mix), ou ne l'aime plus. */
export async function likeAppleWeb(id: string, on: boolean): Promise<MusicPlayResult> {
  if (!APPLE_ID.test(id)) return { ok: false, message: t('Musique inconnue.') }
  const result = await act(likeText(id, on), t("Apple Music n'a pas gardé ton cœur."))
  if (result.ok) setAppleWebLiked(id, on)
  return result
}
