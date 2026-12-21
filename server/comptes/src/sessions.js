// Les connexions : un jeton par PC connecté. Le PC le garde (chiffré par Windows) et l'envoie à chaque demande
// (« Authorization: Bearer grc_… ») ; le serveur ne range que son empreinte (table « sessions »).
// Un jeton oublié 180 jours ne marche plus ; un compte a 10 PC connectés au plus (le plus ancien est déconnecté).

import { MINUTE } from './limites.js'
import { Refus, empreinte, hasard } from './outils.js'

const JOUR = 24 * 60 * MINUTE
const DUREE_MAX = 180 * JOUR
const SESSIONS_MAX = 10

/** Ouvre une connexion pour ce compte. Renvoie le jeton (seule fois où il passe : le serveur ne le revoit jamais). */
export async function ouvrirSession(db, compteId) {
  const jeton = `grc_${hasard(32)}`
  const maintenant = Date.now()
  await db.batch([
    db.prepare('INSERT INTO sessions (jeton, compte, cree_le, vu_le) VALUES (?1, ?2, ?3, ?3)').bind(await empreinte(jeton), compteId, maintenant),
    // Au-delà de 10 PC : les plus anciens sont déconnectés
    db
      .prepare(
        `DELETE FROM sessions WHERE compte = ?1 AND jeton NOT IN
           (SELECT jeton FROM sessions WHERE compte = ?1 ORDER BY vu_le DESC, rowid DESC LIMIT ?2)`
      )
      .bind(compteId, SESSIONS_MAX)
  ])
  return jeton
}

const deconnecte = () => new Refus(401, 'deconnecte', 'Reconnecte-toi à ton compte Gamer Room.')

/**
 * La connexion de cette demande : { jeton (son empreinte), compte (la ligne du compte) }. Pas de jeton, ou un jeton
 * inconnu ou trop vieux : refus (401), l'appli redemande le mot de passe.
 */
export async function sessionDe(c) {
  const [, jeton] = /^Bearer (grc_[A-Za-z0-9_-]{43})$/.exec(c.request.headers.get('Authorization') ?? '') ?? []
  if (!jeton) throw deconnecte()
  const cle = await empreinte(jeton)
  const ligne = await c.db
    .prepare('SELECT s.vu_le AS session_vue_le, c.* FROM sessions s JOIN comptes c ON c.id = s.compte WHERE s.jeton = ?1')
    .bind(cle)
    .first()
  if (!ligne) throw deconnecte()
  const maintenant = Date.now()
  if (ligne.session_vue_le < maintenant - DUREE_MAX) {
    await fermerSession(c.db, cle).run()
    throw deconnecte()
  }
  // Noté au plus une fois par jour (la version gratuite de D1 compte les écritures)
  if (ligne.session_vue_le < maintenant - JOUR) {
    c.ctx.waitUntil(c.db.prepare('UPDATE sessions SET vu_le = ?2 WHERE jeton = ?1').bind(cle, maintenant).run())
  }
  return { jeton: cle, compte: ligne }
}

/** Déconnecte un PC (par l'empreinte de son jeton). Renvoie la commande : « .run() » pour la lancer, ou dans un batch. */
export function fermerSession(db, cle) {
  return db.prepare('DELETE FROM sessions WHERE jeton = ?1').bind(cle)
}

/** Déconnecte tous les PC de ce compte, sauf celui-ci (empreinte `sauf`, ou aucun). Renvoie la commande (pour un batch). */
export function fermerLesAutres(db, compteId, sauf = '') {
  return db.prepare('DELETE FROM sessions WHERE compte = ?1 AND jeton <> ?2').bind(compteId, sauf)
}

/** Efface les connexions oubliées depuis trop longtemps (nettoyage de chaque nuit). */
export function fermerLesVieilles(db) {
  return db.prepare('DELETE FROM sessions WHERE vu_le < ?1').bind(Date.now() - DUREE_MAX)
}
