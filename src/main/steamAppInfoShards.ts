// Lit UN fichier du nouveau cache d'infos de Steam : appcache\appinfo\appinfo_00.vdf à appinfo_ff.vdf.
//
// Avant, Steam rangeait les infos de tous les jeux dans un seul gros fichier (appcache\appinfo.vdf). Depuis fin 2026,
// il les répartit dans 256 petits fichiers : il n'en réécrit plus qu'un quand un jeu change. Un jeu est dans un seul
// de ces fichiers, mais rien ne dit lequel d'avance : on les lit tous (voir steamAppInfo.ts), ils sont tout petits.
//
// Format d'un fichier (nombres de 4 octets) :
//   en-tête (44 octets) : magic, univers, numéro du fichier, nombre de fichiers (256), nombre de jeux,
//     taille de l'index, nombre de textes, taille des textes, taille des données, 2 sommes de contrôle ;
//   index : une fiche par jeu (80 octets) : numéro du jeu, place et taille de ses données… ;
//   textes : la table des clés (« common », « name »…), chacune terminée par un octet 0 ;
//   données : pour chaque jeu, une empreinte SHA-1 (20 octets) puis du VDF binaire (voir steamVdf.ts), dont les clés
//     sont des numéros dans la table des textes, comme dans l'ancien fichier version 29.
// (Format vérifié le 22/12/2026 sur 256 fichiers et 495 fiches : tailles et empreintes toutes justes.)

import { VdfReader, type Kv } from './steamVdf'

const MAGIC_V30 = 0x0756442a
const HEADER_SIZE = 44
const HASH_SIZE = 20

/** Nom d'un de ces fichiers : appinfo_00.vdf, appinfo_a7.vdf… */
export const SHARD_NAME = /^appinfo_[0-9a-f]+\.vdf$/i

/**
 * Les jeux d'un fichier : numéro du jeu → ses infos. Lance une erreur si le fichier n'est pas au format attendu, ou
 * s'il est incomplet (Steam est peut-être en train de l'écrire). Un jeu illisible n'empêche pas de lire les autres.
 */
export function parseShard(buf: Buffer): Map<number, Kv> {
  if (buf.length < HEADER_SIZE) throw new Error('fichier trop court')
  const magic = buf.readUInt32LE(0)
  if (magic !== MAGIC_V30) throw new Error(`format inconnu (${magic.toString(16)})`)
  const count = buf.readUInt32LE(16)
  const indexSize = buf.readUInt32LE(20)
  const stringsSize = buf.readUInt32LE(28)
  const dataSize = buf.readUInt32LE(32)

  const stringsAt = HEADER_SIZE + indexSize
  const dataAt = stringsAt + stringsSize
  if (dataAt + dataSize !== buf.length) throw new Error('fichier incomplet')

  const apps = new Map<number, Kv>()
  if (count === 0) return apps // (beaucoup de fichiers sont vides : aucun jeu n'y est rangé)
  const strings = buf.toString('utf8', stringsAt, dataAt).split('\0')
  const entrySize = indexSize / count
  for (let i = 0; i < count; i++) {
    const entry = HEADER_SIZE + i * entrySize
    const appId = buf.readUInt32LE(entry)
    const start = dataAt + buf.readUInt32LE(entry + 4)
    const size = buf.readUInt32LE(entry + 8)
    try {
      apps.set(appId, new VdfReader(buf.subarray(start + HASH_SIZE, start + size), strings).block())
    } catch {
      // un jeu illisible n'empêche pas de lire les autres
    }
  }
  return apps
}
