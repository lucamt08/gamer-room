// Ce que Gamer Room demande à la page d'Apple Music pour le LECTEUR du menu en jeu : les familles de playlists (les
// siennes, et celles qu'Apple propose), tous les morceaux d'une playlist, et les gestes que le petit lecteur du hub n'a
// pas (jouer à partir d'un morceau, avancer dedans, sauter dans « Ensuite », aimer).
//
// Ici, rien que des TEXTES : du JavaScript que la page exécute elle-même (appleMusicWeb.ts, inPage), avec son outil à
// elle, MusicKit. Le reste est dans appleMusicLists.ts. Ce fichier n'importe pas Electron : on peut donc essayer ces
// textes, tels quels, sur la vraie page d'Apple, sans lancer Gamer Room.
//
// Chaque texte rend une réponse toute prête (types de shared/types.ts) : rien d'autre ne sort de la page.
// (pas-a-traduire: tout le fichier. Le joueur ne lit jamais ces textes-là.)
import type { MusicShelfId } from '@shared/types'

/** Un numéro d'Apple Music : lettres, chiffres, points, tirets (rien d'autre n'entre dans la page). */
export const APPLE_ID = /^[\w.-]{1,64}$/

/** Une pochette d'Apple : adresse modèle avec {w}, {h} (taille voulue). */
export const artwork = (size: number): string =>
  `(a) => (a && a.url ? a.url.replace('{w}', '${size}').replace('{h}', '${size}').replace('{f}', 'jpg') : null)`

/** Morceaux demandés d'un coup (Apple n'en donne jamais plus de 100). */
export const TRACKS_PER_PAGE = 100
/** Morceaux d'« Ensuite » donnés au lecteur. */
export const NEXT_COUNT = 12

/**
 * Le début de chaque texte : MusicKit, le pays du compte (le catalogue n'est pas le même partout), et de quoi demander
 * quelque chose à Apple. `ask` ne casse jamais : `null` quand Apple refuse, ou répond « rien à cette adresse ».
 */
const start = (locale: string): string => `
  const m = MusicKit.getInstance()
  const country = m.storefrontId || m.storefrontCountryCode || 'us'
  const ask = (path, params) => m.api.music(path.replace('{country}', country), { l: ${JSON.stringify(locale)}, ...params }).then((r) => r.data || null, () => null)
  // (jamais d'attente sans fin : la page répond toujours à Gamer Room)
  const within = (promise, ms) => Promise.race([promise, new Promise((_, fail) => setTimeout(() => fail(new Error('trop long')), ms))])
  const words = (html) => (html || '').replace(/<[^>]*>/g, '').trim()
  const card = (p) => {
    const a = p.attributes || {}
    const d = a.description || {}
    return {
      uri: String(p.id), name: words(a.name), image: (${artwork(300)})(a.artwork), count: a.trackCount || null,
      // (« Dis Siri, mets la playlist… » : une réclame, pas une description)
      about: words(typeof d === 'string' ? d : d.short || d.standard).replace(/^.*Siri.*$/s, '').slice(0, 220) || null
    }
  }
`
const inside = (locale: string, body: string): string => `(async () => {${start(locale)}${body}})()`

// ---------------------------------------------------------------------------------------------------------
//  Les familles de playlists
// ---------------------------------------------------------------------------------------------------------

/** « Ambiances » : les rubriques d'Apple (le même numéro dans tous les pays) : détente, concentration, motivation… */
const MOODS = ['1558256251', '1558257095', '1558257146', '1558256909', '1558257035', '1558256919', '1558256865', '1558257257']
/** « Pour jouer » : la rubrique « Jeux vidéo » d'Apple. */
const GAMES = '1558257191'

/**
 * Le texte qui lit chaque famille. Chacune est lue à part : si Apple en refuse une, les autres sont là quand même.
 * « Pour toi » et « Tes playlists » demandent un compte connecté.
 */
const SHELVES: Record<MusicShelfId, string> = {
  // Ce qu'Apple a préparé pour le joueur (ses mix…) : les mêmes que sur sa page d'accueil
  forYou: `
    const r = await ask('/v1/me/recommendations', { limit: 10 })
    const lists = ((r && r.data) || []).flatMap((one) => (one.relationships && one.relationships.contents && one.relationships.contents.data) || [])
    return lists.filter((p) => p.type === 'playlists').map(card).slice(0, 24)`,
  // Sa bibliothèque, en entier (Apple la donne par paquets de 100)
  mine: `
    const all = []
    for (let offset = 0; offset < 500; offset += 100) {
      const r = await ask('/v1/me/library/playlists', { limit: 100, offset })
      all.push(...((r && r.data) || []))
      if (!r || !r.next) break
    }
    return all.map(card)`,
  // Les playlists les plus écoutées en ce moment
  now: `
    const r = await ask('/v1/catalog/{country}/charts', { types: 'playlists', limit: 14 })
    const chart = r && r.results && r.results.playlists && r.results.playlists[0]
    return ((chart && chart.data) || []).map(card)`,
  // Les classements : celui du pays d'abord, puis le monde, puis quelques villes
  tops: `
    const r = await ask('/v1/catalog/{country}/charts', { types: 'playlists', with: 'dailyGlobalTopCharts,cityCharts', limit: 6 })
    const of = (name) => (r && r.results && r.results[name] && r.results[name][0] && r.results[name][0].data) || []
    const [world, here] = of('dailyGlobalTopCharts')
    return [here, world, ...of('cityCharts').slice(0, 4)].filter(Boolean).map(card)`,
  // Une ou deux playlists d'Apple par ambiance : on les cherche par le nom de la rubrique, dans la langue du pays
  moods: `
    const r = await ask('/v1/catalog/{country}/apple-curators', { ids: '${MOODS.join(',')}' })
    const found = await Promise.all(((r && r.data) || []).map(async (mood) => {
      const term = mood.attributes.shortName || mood.attributes.name
      const s = await ask('/v1/catalog/{country}/search', { term, types: 'playlists', limit: 8 })
      const lists = (s && s.results && s.results.playlists && s.results.playlists.data) || []
      return lists.filter((p) => (p.attributes.curatorName || '').startsWith('Apple Music'))
    }))
    // (une par ambiance, puis une deuxième : on fait deux fois le tour)
    const all = []
    for (const turn of [0, 1]) for (const lists of found) if (lists[turn] && !all.some((p) => p.id === lists[turn].id)) all.push(lists[turn])
    return all.slice(0, 14).map(card)`,
  // (les plus générales sont à la fin de la rubrique ; Apple y laisse parfois des essais, « DO NOT USE »)
  games: `
    const r = await ask('/v1/catalog/{country}/apple-curators/${GAMES}/playlists', { limit: 25 })
    return ((r && r.data) || []).filter((p) => !/do not use/i.test(p.attributes.name)).reverse().slice(0, 12).map(card)`
}
export const SHELF_IDS = Object.keys(SHELVES) as MusicShelfId[]
export const shelfText = (id: MusicShelfId, locale: string): string =>
  inside(locale, `const read = async () => {${SHELVES[id]}}\n return (await read()).filter((p) => p.name)`)

// ---------------------------------------------------------------------------------------------------------
//  Les morceaux
// ---------------------------------------------------------------------------------------------------------

/** Où sont les morceaux : playlist de la bibliothèque (p.…), playlist d'Apple (pl.…), album (que des chiffres). */
function tracksPath(uri: string): string {
  if (uri.startsWith('p.')) return `/v1/me/library/playlists/${uri}/tracks`
  return `/v1/catalog/{country}/${/^\d+$/.test(uri) ? 'albums' : 'playlists'}/${uri}/tracks`
}

/** Une centaine de morceaux, à partir de `offset`. (Playlist vide : Apple répond « rien à cette adresse ».) */
export const tracksText = (uri: string, offset: number, locale: string): string =>
  inside(
    locale,
    `
    const r = await m.api.music('${tracksPath(uri)}'.replace('{country}', country), { l: ${JSON.stringify(locale)}, limit: ${TRACKS_PER_PAGE}, offset: ${offset} })
      .catch((error) => { if (/404|not.?found/i.test(String(error))) return null; throw error })
    const page = (r && r.data) || {}
    const tracks = (page.data || []).map((s) => {
      const a = s.attributes || {}
      return {
        id: String(s.id), title: a.name || '', artist: a.artistName || '',
        image: (${artwork(120)})(a.artwork), durationMs: a.durationInMillis || 0
      }
    })
    return { tracks, next: page.next && tracks.length ? ${offset} + tracks.length : null }`
  )

// ---------------------------------------------------------------------------------------------------------
//  Les gestes
// ---------------------------------------------------------------------------------------------------------

/**
 * Joue une playlist (ou un album) à partir d'un morceau. `mix` : dans le désordre (true), dans l'ordre (false), ou comme
 * le joueur l'avait réglé (null).
 */
export function playListText(uri: string, from: number, mix: boolean | null): string {
  const what = /^\d+$/.test(uri) ? 'album' : 'playlist'
  return inside(
    'fr-FR',
    `
    const mixed = ${mix === null ? 'm.shuffleMode === 1' : String(mix)}
    // (la file se range d'abord dans l'ordre : c'est comme ça que le numéro du morceau est le bon)
    m.shuffleMode = 0
    try {
      await within(m.setQueue({ ${what}: '${uri}', startWith: ${from} }), 8000)
    } catch (error) {
      // (certaines versions de MusicKit veulent les titres un par un)
      const songs = []
      for (let offset = 0; offset <= ${from} + 100; offset += 100) {
        const r = await within(ask('${tracksPath(uri)}', { limit: 100, offset }), 6000)
        songs.push(...((r && r.data) || []).map((s) => s.id))
        if (!r || !r.next) break
      }
      if (songs.length <= ${from}) throw error
      await within(m.setQueue({ songs, startWith: ${from} }), 8000)
    }
    if (mixed) {
      // (en mélangeant, MusicKit met le morceau choisi en tête, mais resterait à l'ancien numéro : un autre partirait)
      const first = m.queue.items[${from}]
      m.shuffleMode = 1
      const at = first ? m.queue.items.findIndex((one) => one.id === first.id) : 0
      m.changeToMediaAtIndex(Math.max(0, at)).then(() => m.isPlaying || m.play()).catch(() => undefined)
      return true
    }
    // (la lecture démarre ; on n'attend pas qu'elle soit lancée pour répondre)
    m.play().catch(() => undefined)
    return true`
  )
}

/** Va droit au morceau qui est `steps` places plus loin dans la file. */
export const hopText = (steps: number): string =>
  inside('fr-FR', `await within(m.changeToMediaAtIndex(Math.max(0, m.queue.position) + ${steps}), 6000); if (!m.isPlaying) m.play().catch(() => undefined); return true`)

/** Avance (ou recule) dans le morceau. */
export const seekText = (seconds: number): string => inside('fr-FR', `await within(m.seekToTime(${seconds.toFixed(2)}), 4000); return true`)

/** Le cœur d'un morceau : la bibliothèque et le catalogue n'ont pas la même adresse. */
const ratingPath = (id: string): string => `/v1/me/ratings/${id.startsWith('i.') ? 'library-songs' : 'songs'}/${id}`

/** Ce morceau est-il aimé ? null : Apple ne le dit pas (pas d'abonnement, refus…) : le cœur n'est alors pas montré. */
export const likedText = (id: string): string =>
  inside(
    'fr-FR',
    `
    const r = await m.api.music('${ratingPath(id)}').catch((error) => (/404|not.?found/i.test(String(error)) ? { none: true } : null))
    if (!r) return null
    if (r.none) return false
    const one = r.data && r.data.data && r.data.data[0]
    if (one) return one.attributes.value === 1
    return r.data && /404/.test(JSON.stringify(r.data.errors || '')) ? false : null`
  )

export const likeText = (id: string, on: boolean): string =>
  inside(
    'fr-FR',
    `
    const how = ${on ? `{ method: 'PUT', body: JSON.stringify({ type: 'rating', attributes: { value: 1 } }) }` : `{ method: 'DELETE' }`}
    await within(m.api.music('${ratingPath(id)}', {}, { fetchOptions: how }), 6000)
    return true`
  )
