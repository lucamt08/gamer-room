// Nos CLIPS, rangés sur ce PC : userData/clips/<numéro>.webm (la vidéo) et <numéro>.jpg (son image), et à côté
// userData/clips.json (la liste : quel jeu, quand, quel passage du fichier jouer). Voir shared/clips.ts.
// L'interface les lit par l'adresse spéciale « cover://clip/<fichier> » (covers.ts), comme les jaquettes.

import { existsSync, unlinkSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import type { Clip, ClipView } from '@shared/clips'
import { ensureDir, readJson, userDataPath, writeJson } from '../jsonStore'

const FILE = 'clips.json'
/** Au plus tant de clips gardés : au-delà, les plus anciens PAS publiés sont effacés (une vidéo pèse 20 à 40 Mo). */
const MAX_CLIPS = 40

/** Ce qu'on garde d'un clip : sa ligne, et sa VIGNETTE (petit JPEG en « data: ») pour la publication chez les amis. */
interface StoredClip extends Clip {
  thumb: string
}

let data: StoredClip[] | null = null

export function clipsDir(): string {
  return ensureDir(userDataPath('clips'))
}

/** Chemin complet d'un fichier de clip. `basename` empêche de sortir du dossier. */
export function clipFilePath(fileName: string): string {
  return join(clipsDir(), basename(fileName))
}

function load(): StoredClip[] {
  if (!data) {
    const read = readJson<{ clips?: StoredClip[] }>(FILE, {})
    data = Array.isArray(read.clips) ? read.clips.filter((c) => c && /^[0-9a-z]{12}$/.test(c.id ?? '') && typeof c.at === 'number') : []
  }
  return data
}

function save(): void {
  writeJson(FILE, { clips: load() })
}

/** Les clips, les plus récents d'abord. */
export function listClips(): StoredClip[] {
  return [...load()].sort((a, b) => b.at - a.at)
}

export function getClip(id: string): StoredClip | undefined {
  return load().find((c) => c.id === id)
}

export function clipView(clip: Clip, postId: string | null): ClipView {
  const { id, key, name, steamAppId, at, start, end } = clip
  return { id, key, name, steamAppId, at, start, end, video: `cover://clip/${clip.id}.webm`, poster: `cover://clip/${clip.id}.jpg`, postId }
}

/** Range un nouveau clip : sa vidéo, son image et sa vignette (JPEG en « data: ») et sa ligne dans la liste. */
export function addClip(clip: Clip, video: Uint8Array, posterDataUrl: string, thumbDataUrl: string): void {
  writeFileSync(clipFilePath(`${clip.id}.webm`), video)
  const jpeg = /^data:image\/jpeg;base64,(.+)$/.exec(posterDataUrl)?.[1]
  if (jpeg) writeFileSync(clipFilePath(`${clip.id}.jpg`), Buffer.from(jpeg, 'base64'))
  const thumb = typeof thumbDataUrl === 'string' && thumbDataUrl.startsWith('data:image/jpeg;base64,') ? thumbDataUrl : ''
  data = [...load().filter((c) => c.id !== clip.id), { ...clip, thumb }]
  save()
}

/** Efface un clip (ses fichiers et sa ligne). */
export function removeClip(id: string): void {
  if (!getClip(id)) return
  for (const extension of ['webm', 'jpg']) {
    const path = clipFilePath(`${id}.${extension}`)
    try {
      if (existsSync(path)) unlinkSync(path)
    } catch (error) {
      console.warn('[clips] Fichier impossible à effacer', error)
    }
  }
  data = load().filter((c) => c.id !== id)
  save()
}

/** Trop de clips : les plus anciens qui ne sont pas publiés (`keep` : les numéros publiés) sont effacés. */
export function pruneClips(keep: Set<string>): void {
  const extra = listClips()
    .filter((clip) => !keep.has(clip.id))
    .slice(MAX_CLIPS)
  for (const clip of extra) removeClip(clip.id)
}
