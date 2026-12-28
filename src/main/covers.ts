// Cache local des jaquettes : les images sont téléchargées une seule fois dans
// userData/covers, puis affichées par l'interface via l'adresse spéciale
// "cover://img/<nom-du-fichier>".
//
// Pourquoi une adresse spéciale ? Pour des raisons de sécurité, l'interface
// n'a pas le droit de lire directement des fichiers du disque (file://).
// Le protocole "cover://" ne donne accès QU'AU dossier des jaquettes.
//
// Une seule exception : "cover://sgdb/…" relaie une image de SteamGridDB que l'interface doit pouvoir LIRE, et pas
// seulement montrer : le site de SteamGridDB ne le permet pas directement (pas d'en-tête CORS). Deux sortes, rien d'autre :
//  - hero/<image>.webp : une image animée, à REGARDER (est-ce un extrait de vidéo ? components/animationCheck.ts) ;
//  - logo/<image>.png : le logo d'un jeu, dont on découpe les lettres (animation « Le titre », film/letters.ts).
// Et "cover://jeu/…" : la photo du jeu figé, sous le menu en jeu ou sous le rideau (gamePhoto.ts ; elle n'est jamais sur le disque).

import { net, protocol } from 'electron'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { Readable } from 'node:stream'
import { basename, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { ensureDir, userDataPath } from './jsonStore'
import { clipFilePath } from './clips/clipStore'
import { serveGamePhoto } from './gamePhoto'
import { t } from '@shared/i18n'

export const COVER_SCHEME = 'cover'

export function coversDir(): string {
  return ensureDir(userDataPath('covers'))
}

/** Chemin complet d'une jaquette en cache. `basename` empêche de sortir du dossier. */
export function coverPath(fileName: string): string {
  return join(coversDir(), basename(fileName))
}

/** À appeler AVANT que l'appli soit prête (app.whenReady). */
export function registerCoverSchemeAsPrivileged(): void {
  protocol.registerSchemesAsPrivileged([
    // corsEnabled : l'étagère 3D (WebGL) a besoin d'images « autorisées » pour en faire des textures
    // stream : les vidéos des clips (cover://clip/…) se lisent par morceaux
    { scheme: COVER_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }
  ])
}

/** À appeler APRÈS app.whenReady : sert les fichiers du dossier covers. */
export function handleCoverProtocol(): void {
  protocol.handle(COVER_SCHEME, async (request) => {
    const address = new URL(request.url)
    if (address.host === 'sgdb') return relaySgdb(address.pathname, request.signal)
    if (address.host === 'clip') return serveClip(address.pathname, request)
    if (address.host === 'jeu') return serveGamePhoto(address.pathname)
    const fileName = decodeURIComponent(address.pathname)
    const file = await net.fetch(pathToFileURL(coverPath(fileName)).toString())
    // On autorise l'interface à utiliser l'image comme texture WebGL (voir ShelfScene.ts).
    // Sans risque : ce protocole ne sert que les jaquettes, et seulement à notre propre interface.
    const headers = new Headers(file.headers)
    headers.set('Access-Control-Allow-Origin', '*')
    return new Response(file.body, { status: file.status, headers })
  })
}

/**
 * Sert un fichier de clip (cover://clip/<numéro>.webm ou .jpg), seulement depuis le dossier des clips.
 * Une vidéo se lit par MORCEAUX : le lecteur demande « les octets de tant à tant » (en-tête Range), et on ne lui
 * envoie que ça. Sans ça, impossible de sauter au milieu de la vidéo (or un clip commence au milieu de son fichier).
 */
async function serveClip(path: string, request: Request): Promise<Response> {
  const name = decodeURIComponent(path).replace(/^\//, '')
  if (!/^[0-9a-z]{12}\.(webm|jpg)$/.test(name)) return new Response(null, { status: 404 })
  const file = clipFilePath(name)
  const info = await stat(file).catch(() => null)
  if (!info || !info.isFile()) return new Response(null, { status: 404 })
  const type = name.endsWith('.jpg') ? 'image/jpeg' : 'video/webm'
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '')
  let start = 0
  let end = info.size - 1
  if (range && (range[1] || range[2])) {
    if (range[1]) {
      start = Number(range[1])
      if (range[2]) end = Math.min(end, Number(range[2]))
    } else {
      // (« les N derniers octets »)
      start = Math.max(0, info.size - Number(range[2]))
    }
    if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${info.size}` } })
  }
  const partial = !!range && (!!range[1] || !!range[2])
  const body = info.size === 0 ? null : (Readable.toWeb(createReadStream(file, { start, end })) as unknown as ReadableStream)
  return new Response(body, {
    status: partial ? 206 : 200,
    headers: {
      'Content-Type': type,
      'Content-Length': String(info.size === 0 ? 0 : end - start + 1),
      'Accept-Ranges': 'bytes',
      'Access-Control-Allow-Origin': '*',
      ...(partial ? { 'Content-Range': `bytes ${start}-${end}/${info.size}` } : {})
    }
  })
}

/** Relaie une image de SteamGridDB (cover://sgdb/hero/<image>.webp, cover://sgdb/logo/<image>.png), avec la permission de la lire. */
async function relaySgdb(path: string, signal: AbortSignal): Promise<Response> {
  if (!/^\/(hero|logo)\/[0-9a-f]{32}\.(webp|png|gif)$/.test(path)) return new Response(null, { status: 404 })
  const image = await net.fetch(`https://cdn2.steamgriddb.com${path}`, { signal })
  const headers = new Headers(image.headers)
  headers.set('Access-Control-Allow-Origin', '*')
  return new Response(image.body, { status: image.status, headers })
}

/** Télécharge une image et l'enregistre dans le cache. Renvoie le nom du fichier. */
export async function downloadCover(url: string, gameId: string): Promise<string> {
  const response = await net.fetch(url)
  if (!response.ok) throw new Error(t('Téléchargement de la jaquette impossible (HTTP {status})', { status: response.status }))
  const extension = (url.split('?')[0].match(/\.(png|jpe?g|webp)$/i)?.[1] ?? 'png').toLowerCase()
  // On ajoute l'heure au nom pour que l'interface recharge bien l'image si on change de jaquette
  const fileName = `${gameId}-${Date.now()}.${extension}`
  const { writeFile } = await import('node:fs/promises')
  await writeFile(coverPath(fileName), Buffer.from(await response.arrayBuffer()))
  return fileName
}
