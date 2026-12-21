// Petits outils communs du serveur des comptes : réponses, lecture des demandes, empreintes, hasard, et vérification
// de tout ce que l'appli envoie (rien n'est rangé dans la base sans être passé par ici).

/** En-têtes de toutes les réponses : du JSON, jamais gardé (ni par Cloudflare, ni par l'appli). */
const EN_TETES = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }

/** Taille maximale d'une demande (le coffre en fait la plus grosse partie). */
const CORPS_MAX = 32 * 1024

/** Une réponse en JSON. */
export function reponse(donnees, status = 200) {
  return new Response(JSON.stringify(donnees), { status, headers: EN_TETES })
}

/**
 * Un refus. Lancé n'importe où (throw), il devient une réponse d'erreur dans index.js :
 * { erreur: un mot court que l'appli reconnaît, message: une phrase pour le joueur, ...plus }.
 */
export class Refus extends Error {
  constructor(status, code, message, plus = {}) {
    super(message)
    this.status = status
    this.code = code
    this.plus = plus
  }
  enReponse() {
    return reponse({ erreur: this.code, message: this.message, ...this.plus }, this.status)
  }
}

/**
 * Lit le corps JSON d'une demande. Il DOIT être annoncé comme du JSON : un navigateur ne peut pas envoyer ça vers
 * ici depuis une autre page sans demander la permission d'abord (et ce serveur ne la donne jamais).
 */
export async function lireCorps(request) {
  if (!(request.headers.get('Content-Type') ?? '').toLowerCase().startsWith('application/json')) {
    throw new Refus(415, 'format', 'La demande doit être en JSON.')
  }
  const texte = await request.text()
  if (texte.length > CORPS_MAX) throw new Refus(413, 'trop-gros', 'La demande est trop grosse.')
  try {
    const corps = JSON.parse(texte)
    if (corps && typeof corps === 'object' && !Array.isArray(corps)) return corps
  } catch {
    // (traité juste en dessous)
  }
  throw new Refus(400, 'format', 'La demande est illisible.')
}

/** Des octets en texte « base64url » (lettres, chiffres, - et _). */
export function enTexte(octets) {
  let binaire = ''
  for (const octet of octets) binaire += String.fromCharCode(octet)
  return btoa(binaire).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** L'empreinte SHA-256 d'un texte, en base64url. Impossible de retrouver le texte à partir d'elle. */
export async function empreinte(texte) {
  const octets = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texte))
  return enTexte(new Uint8Array(octets))
}

/** Un texte tiré au hasard (jetons, tickets) : `octets` octets de hasard, en base64url. */
export function hasard(octets = 32) {
  return enTexte(crypto.getRandomValues(new Uint8Array(octets)))
}

/** Un code à 6 chiffres tiré au hasard, chaque code aussi probable que les autres. */
export function codeA6Chiffres() {
  const tirage = new Uint32Array(1)
  // 4 294 000 000 = le plus grand multiple d'un million sous 2³² : au-delà, on retire (sinon les petits codes
  // sortiraient un tout petit peu plus souvent)
  do crypto.getRandomValues(tirage)
  while (tirage[0] >= 4_294_000_000)
  return String(tirage[0] % 1_000_000).padStart(6, '0')
}

/** Compare deux textes en prenant toujours le même temps (sinon le temps de réponse trahirait le début du secret). */
export function egal(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false
  let difference = 0
  for (let i = 0; i < a.length; i++) difference |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return difference === 0
}

// --- Vérification de ce que l'appli envoie ---

/** Une adresse e-mail, rangée toujours de la même façon (sans espaces, en minuscules). */
export function lireEmail(valeur) {
  const email = typeof valeur === 'string' ? valeur.normalize('NFC').trim().toLowerCase() : ''
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Refus(400, 'email', 'Cette adresse e-mail ne semble pas valable.')
  }
  return email
}

/**
 * La « preuve » que l'appli tire du mot de passe (32 octets en base64url). Le mot de passe lui-même n'arrive jamais
 * ici : l'appli le passe d'abord dans un calcul lent (scrypt), sur le PC.
 */
export function lirePreuve(valeur, champ = 'preuve') {
  if (typeof valeur !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(valeur)) {
    throw new Refus(400, 'format', `Le champ « ${champ} » est mal formé.`)
  }
  return valeur
}

/** Le pseudo : de 2 à 24 caractères, sans caractère invisible, espaces en trop retirés. */
export function lirePseudo(valeur) {
  const pseudo = typeof valeur === 'string' ? valeur.normalize('NFC').replace(/\s+/g, ' ').trim() : ''
  if ([...pseudo].length < 2 || [...pseudo].length > 24 || /\p{C}/u.test(pseudo)) {
    throw new Refus(400, 'pseudo', 'Le pseudo doit faire de 2 à 24 caractères.')
  }
  return pseudo
}

/**
 * La photo de profil : seulement le recadrage d'une image de jeu ({ jeu, x, y }, x et y en %), jamais une image
 * envoyée (pas d'images à garder ni à surveiller ici). Renvoie le texte à ranger, ou null (pas de photo).
 */
export function lirePhoto(valeur) {
  if (valeur === undefined || valeur === null) return null
  const { jeu, x, y } = typeof valeur === 'object' ? valeur : {}
  const pourcent = (n) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 100
  if (typeof jeu !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(jeu) || !pourcent(x) || !pourcent(y)) {
    throw new Refus(400, 'photo', 'La photo de profil est mal formée.')
  }
  return JSON.stringify({ jeu, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 })
}

/** Le coffre fermé par l'appli : un texte (jusqu'à 24 Ko : clé des amis + liste d'amis) que le serveur garde sans pouvoir l'ouvrir. */
export function lireCoffre(valeur) {
  if (typeof valeur !== 'string' || valeur.length < 1 || valeur.length > 24_576 || !/^[\x20-\x7e]+$/.test(valeur)) {
    throw new Refus(400, 'format', 'Le coffre est mal formé.')
  }
  return valeur
}

/** Un code à 6 chiffres tapé par le joueur (espaces tolérés : « 123 456 »). */
export function lireCode(valeur) {
  const code = typeof valeur === 'string' ? valeur.replace(/\s/g, '') : ''
  if (!/^\d{6}$/.test(code)) throw new Refus(400, 'code-faux', 'Le code fait 6 chiffres.')
  return code
}

/** Ce que l'appli reçoit d'un compte (jamais son vérificateur ni son coffre). */
export function profil(compte) {
  return {
    email: compte.email,
    pseudo: compte.pseudo,
    photo: compte.photo ? JSON.parse(compte.photo) : null,
    creeLe: compte.cree_le
  }
}

/** Le vérificateur rangé dans la base pour une preuve : son empreinte (la base volée ne permet pas de se connecter). */
export function verificateur(preuve) {
  return empreinte(`gamer-room/verificateur/v1:${preuve}`)
}
