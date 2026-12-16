// Les jeux PlayStation du joueur, pour la Collection : une COPIE (« instantané ») gardée sur le PC,
// dans userData\psn-games.json. La Collection affiche toujours cette copie, même quand la connexion a expiré
// (psnAuth.ts : 10 jours) ; elle est mise à jour au démarrage de Gamer Room et avec « Actualiser ».
//
// D'où vient la plateforme d'un jeu (PS4 ou PS5) ? De son numéro chez Sony : CUSA… = jeu PS4, PPSA… = jeu PS5
// (très fiable). Sinon de la catégorie donnée par Sony (souvent « unknown »), sinon de ses trophées, sinon PS4.
// C'est la VERSION du jeu, pas la console : un jeu PS4 joué sur PS5 reste un jeu PS4.
// Seuls les jeux PS4 et PS5 sont lus (Sony ne donne pas d'heures de jeu pour la PS3 et la Vita).

import type { PsnGame, PsnSnapshot, PsnStatus, PsnTrophy, PsnTrophySummary, TrophyCounts } from '@shared/types'
import { collectionKey } from '@shared/collection'
import { readJson, writeJson } from '../jsonStore'
import { connectionExpiresAt, getAccessToken } from './psnAuth'
import { fetchMissingCovers } from './psnCovers'
import { coverPath, downloadCover } from '../covers'
import { rmSync } from 'node:fs'

const FILE = 'psn-games.json'
const API = 'https://m.np.playstation.com/api'

const EMPTY: PsnSnapshot = { updatedAt: null, onlineId: null, trophyLevel: null, earned: null, games: [] }

let refreshing = false
let lastError: string | null = null
/** Prévient l'interface (la Collection, les Paramètres) quand quelque chose change. */
let onChange: (status: PsnStatus) => void = () => {}

export function setPsnListener(listener: (status: PsnStatus) => void): void {
  onChange = listener
}

export function getSnapshot(): PsnSnapshot {
  return readJson<PsnSnapshot>(FILE, EMPTY)
}

function saveSnapshot(snapshot: PsnSnapshot): void {
  writeJson(FILE, snapshot)
}

export function getPsnStatus(): PsnStatus {
  const snapshot = getSnapshot()
  const expiresAt = connectionExpiresAt()
  return {
    connected: !!expiresAt,
    expiresAt,
    updatedAt: snapshot.updatedAt,
    onlineId: snapshot.onlineId,
    gameCount: snapshot.games.length,
    refreshing,
    error: lastError
  }
}

function notify(): void {
  onChange(getPsnStatus())
}

/** Efface la copie des jeux (bouton « Déconnecter » : on ne garde plus rien du compte). */
export function forgetSnapshot(): void {
  saveSnapshot(EMPTY)
  lastError = null
  notify()
}

/** Une demande à l'API de Sony avec le token d'accès. */
async function api<T>(url: string, token: string): Promise<T> {
  const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20_000) })
  if (!response.ok) throw new Error(`Réponse refusée par Sony (HTTP ${response.status}).`)
  return (await response.json()) as T
}

/** « PT12H34M5S » → 754 minutes. */
function minutesOf(duration: string | undefined): number {
  const match = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(duration ?? '')
  if (!match) return 0
  return Number(match[1] ?? 0) * 60 + Number(match[2] ?? 0) + Math.round(Number(match[3] ?? 0) / 60)
}

function counts(value: Partial<TrophyCounts> | undefined): TrophyCounts {
  return { platinum: value?.platinum ?? 0, gold: value?.gold ?? 0, silver: value?.silver ?? 0, bronze: value?.bronze ?? 0 }
}

// --- Réponses de Sony (seulement les champs utilisés) ---
interface RawPlayed {
  titleId: string
  name: string
  category?: string
  playCount?: number
  playDuration?: string
  firstPlayedDateTime?: string
  lastPlayedDateTime?: string
  imageUrl?: string
}
interface RawTrophyTitle {
  npCommunicationId: string
  npServiceName: string
  trophyTitleName: string
  trophyTitlePlatform?: string
  progress?: number
  earnedTrophies?: Partial<TrophyCounts>
  definedTrophies?: Partial<TrophyCounts>
}

function summaryOf(title: RawTrophyTitle): PsnTrophySummary {
  return {
    npCommunicationId: title.npCommunicationId,
    npServiceName: title.npServiceName,
    progress: title.progress ?? 0,
    earned: counts(title.earnedTrophies),
    defined: counts(title.definedTrophies)
  }
}

/** PS4 ou PS5 : voir le commentaire en haut du fichier. */
function platformOf(played: RawPlayed, trophyPlatform: string | undefined): 'ps4' | 'ps5' {
  const id = played.titleId.toUpperCase()
  if (id.startsWith('PPSA')) return 'ps5'
  if (id.startsWith('CUSA')) return 'ps4'
  if (played.category === 'ps5_native_game') return 'ps5'
  if (played.category === 'ps4_game') return 'ps4'
  const platforms = (trophyPlatform ?? '').toUpperCase()
  return platforms.includes('PS5') && !platforms.includes('PS4') ? 'ps5' : 'ps4'
}

/** Tous les jeux joués (PS4 et PS5), page par page. */
async function fetchPlayed(token: string): Promise<RawPlayed[]> {
  const all: RawPlayed[] = []
  for (let offset = 0; offset < 2000; offset += 200) {
    const page = await api<{ titles?: RawPlayed[]; totalItemCount?: number }>(
      `${API}/gamelist/v2/users/me/titles?categories=ps4_game,ps5_native_game&limit=200&offset=${offset}`,
      token
    )
    all.push(...(page.titles ?? []))
    if (!page.titles?.length || all.length >= (page.totalItemCount ?? 0)) break
  }
  return all
}

/**
 * Les trophées de chaque jeu joué, reliés par son numéro (Sony sait dire quelle liste de trophées va avec
 * quel numéro de jeu, 5 numéros par demande). Un jeu que Sony ne relie pas est cherché par son nom.
 */
async function trophiesByTitle(token: string, played: RawPlayed[], titles: RawTrophyTitle[]): Promise<Map<string, RawTrophyTitle>> {
  const result = new Map<string, RawTrophyTitle>()
  const byId = new Map(titles.map((t) => [t.npCommunicationId, t]))
  for (let i = 0; i < played.length; i += 5) {
    const ids = played.slice(i, i + 5).map((p) => p.titleId)
    try {
      const page = await api<{ titles?: { npTitleId: string; trophyTitles?: { npCommunicationId: string }[] }[] }>(
        `${API}/trophy/v1/users/me/titles/trophyTitles?npTitleIds=${ids.join(',')}`,
        token
      )
      for (const entry of page.titles ?? []) {
        const id = entry.trophyTitles?.[0]?.npCommunicationId
        const title = id ? byId.get(id) : undefined
        if (title) result.set(entry.npTitleId, title)
      }
    } catch {
      // (pas grave : on essaie par le nom juste après)
    }
  }
  const byName = new Map(titles.map((t) => [collectionKey(t.trophyTitleName), t]))
  for (const game of played) {
    if (!result.has(game.titleId)) {
      const title = byName.get(collectionKey(game.name))
      if (title) result.set(game.titleId, title)
    }
  }
  return result
}

/**
 * Met à jour la copie des jeux PlayStation. Sans connexion valable, ne fait rien (la copie reste affichée).
 * Les jaquettes manquantes sont cherchées ensuite, en arrière-plan.
 */
export async function refreshPsnGames(): Promise<PsnStatus> {
  if (refreshing) return getPsnStatus()
  refreshing = true
  lastError = null
  notify()
  try {
    const token = await getAccessToken()
    if (!token) {
      lastError = getSnapshot().updatedAt ? 'Connexion expirée : colle un nouveau code pour actualiser.' : null
      return getPsnStatus()
    }
    const [played, trophyList, summary, profile] = await Promise.all([
      fetchPlayed(token),
      api<{ trophyTitles?: RawTrophyTitle[] }>(`${API}/trophy/v1/users/me/trophyTitles?limit=800`, token).catch(() => null),
      api<{ trophyLevel?: number | string; earnedTrophies?: Partial<TrophyCounts> }>(
        `${API}/trophy/v1/users/me/trophySummary`,
        token
      ).catch(() => null),
      api<{ profile?: { onlineId?: string } }>(
        'https://us-prof.np.community.playstation.net/userProfile/v1/users/me/profile2?fields=onlineId',
        token
      ).catch(() => null)
    ])
    const trophies = await trophiesByTitle(token, played, trophyList?.trophyTitles ?? [])

    // On garde les jaquettes déjà trouvées
    const previous = new Map(getSnapshot().games.map((g) => [g.titleId, g]))
    const games: PsnGame[] = played.map((p) => {
      const trophy = trophies.get(p.titleId)
      const old = previous.get(p.titleId)
      return {
        titleId: p.titleId,
        name: p.name,
        platform: platformOf(p, trophy?.trophyTitlePlatform),
        playMinutes: minutesOf(p.playDuration),
        playCount: p.playCount ?? 0,
        firstPlayed: p.firstPlayedDateTime ?? null,
        lastPlayed: p.lastPlayedDateTime ?? null,
        coverFile: old?.coverFile ?? null,
        coverIsSquare: old?.coverIsSquare,
        trophies: trophy ? summaryOf(trophy) : null
      }
    })
    saveSnapshot({
      updatedAt: new Date().toISOString(),
      onlineId: profile?.profile?.onlineId ?? getSnapshot().onlineId,
      trophyLevel: summary?.trophyLevel !== undefined ? Number(summary.trophyLevel) : null,
      earned: summary ? counts(summary.earnedTrophies) : null,
      games
    })
    // Jaquettes manquantes : SteamGridDB, sinon l'icône du jeu chez Sony (son adresse n'est pas gardée : elle change)
    const icons = new Map(played.map((p) => [p.titleId, p.imageUrl ?? null]))
    void fetchMissingCovers(
      games.filter((g) => !g.coverFile),
      icons,
      (titleId, coverFile, square) => {
        setPsnCover(titleId, coverFile, square)
        notify()
      }
    )
  } catch (error) {
    lastError = (error as Error).message
    console.warn('[psn] Mise à jour impossible :', lastError)
  } finally {
    refreshing = false
    notify()
  }
  return getPsnStatus()
}

/** Une jaquette trouvée pour un jeu : écrite dans la copie. */
export function setPsnCover(titleId: string, coverFile: string, square: boolean): void {
  const snapshot = getSnapshot()
  const game = snapshot.games.find((g) => g.titleId === titleId)
  if (!game) return
  game.coverFile = coverFile
  game.coverIsSquare = square
  saveSnapshot(snapshot)
}

/**
 * Jaquette choisie à la main dans la Collection (SteamGridDB) : téléchargée, puis écrite dans la copie à la place de
 * l'ancienne (dont le fichier est effacé). Prévient l'interface, qui relit la copie.
 */
export async function choosePsnCover(titleId: string, url: string): Promise<void> {
  const game = getSnapshot().games.find((g) => g.titleId === titleId)
  if (!game) throw new Error('Jeu introuvable.')
  const fileName = await downloadCover(url, `psn-${titleId.replace(/[^A-Za-z0-9_]/g, '')}`)
  if (game.coverFile) rmSync(coverPath(game.coverFile), { force: true })
  setPsnCover(titleId, fileName, false)
  notify()
}

/** Détail des trophées d'un jeu (fiche de la Collection), gardé en mémoire le temps de la session. */
const trophyCache = new Map<string, PsnTrophy[]>()

export async function getPsnTrophies(npCommunicationId: string, npServiceName: string): Promise<PsnTrophy[] | null> {
  if (!/^[A-Z0-9_]+$/i.test(npCommunicationId) || !/^trophy2?$/.test(npServiceName)) return null
  const cached = trophyCache.get(npCommunicationId)
  if (cached) return cached
  const token = await getAccessToken().catch(() => null)
  if (!token) return null
  type Raw = {
    trophyId: number
    trophyName?: string
    trophyDetail?: string
    trophyType?: PsnTrophy['type']
    trophyHidden?: boolean
    trophyEarnedRate?: string
    earned?: boolean
    earnedDateTime?: string
  }
  const path = `npCommunicationIds/${npCommunicationId}/trophyGroups/all/trophies?npServiceName=${npServiceName}`
  try {
    const [all, mine] = await Promise.all([
      api<{ trophies?: Raw[] }>(`${API}/trophy/v1/${path}`, token),
      api<{ trophies?: Raw[] }>(`${API}/trophy/v1/users/me/${path}`, token)
    ])
    const earned = new Map((mine.trophies ?? []).map((t) => [t.trophyId, t]))
    const list: PsnTrophy[] = (all.trophies ?? []).map((t) => {
      const own = earned.get(t.trophyId)
      const rate = Number(own?.trophyEarnedRate ?? t.trophyEarnedRate)
      return {
        name: t.trophyName ?? '',
        detail: t.trophyDetail ?? '',
        type: t.trophyType ?? 'bronze',
        rarity: Number.isFinite(rate) ? rate : null,
        earned: !!own?.earned,
        earnedAt: own?.earnedDateTime ?? null,
        hidden: !!t.trophyHidden
      }
    })
    trophyCache.set(npCommunicationId, list)
    return list
  } catch {
    return null
  }
}
