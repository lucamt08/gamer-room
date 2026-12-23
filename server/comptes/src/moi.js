// Son propre compte, une fois connecté :
//   GET    /moi  connecté                               → { compte, coffre }
//   PUT    /moi  connecté { pseudo?, photo?, coffre? }  → { compte }
//   DELETE /moi  connecté { preuve }                    → le compte et tout ce qu'il gardait sont effacés
// Effacer le compte demande aussi le mot de passe (exigerMotDePasse). Changer le coffre, non : l'appli le renvoie
// toute seule à chaque nouvel ami (sans redemander le mot de passe), et il reste fermé par une clé que seuls les PC
// du joueur ont. Un jeton volé voudrait dire un PC déjà piraté, qui a de toute façon la clé des amis en clair.

import { exigerMotDePasse } from './connexion.js'
import { compteEfface, prevenir } from './mails.js'
import { lireCoffre, lireCorps, lirePhoto, lirePseudo, profil, reponse } from './outils.js'
import { sessionDe } from './sessions.js'

export async function lireMoi(c) {
  const { compte } = await sessionDe(c)
  return reponse({ compte: profil(compte), coffre: compte.coffre })
}

export async function changerMoi(c) {
  const { compte } = await sessionDe(c)
  const corps = await lireCorps(c.request)
  const nouveau = { pseudo: compte.pseudo, photo: compte.photo, coffre: compte.coffre }
  if ('pseudo' in corps) nouveau.pseudo = lirePseudo(corps.pseudo)
  if ('photo' in corps) nouveau.photo = lirePhoto(corps.photo)
  if ('coffre' in corps) nouveau.coffre = lireCoffre(corps.coffre)
  await c.db
    .prepare('UPDATE comptes SET pseudo = ?2, photo = ?3, coffre = ?4, modifie_le = ?5 WHERE id = ?1')
    .bind(compte.id, nouveau.pseudo, nouveau.photo, nouveau.coffre, Date.now())
    .run()
  return reponse({ compte: profil({ ...compte, ...nouveau }) })
}

export async function effacerMoi(c) {
  const { compte } = await sessionDe(c)
  const corps = await lireCorps(c.request)
  await exigerMotDePasse(c, compte, corps.preuve)
  // Tout d'un coup (si une partie échoue, rien n'est effacé) : ses PC connectés, ses codes en cours, le compte
  await c.db.batch([
    c.db.prepare('DELETE FROM sessions WHERE compte = ?1').bind(compte.id),
    c.db.prepare('DELETE FROM codes WHERE email = ?1').bind(compte.email),
    c.db.prepare('DELETE FROM limites WHERE cle = ?1').bind(`echecs:${compte.email}`),
    c.db.prepare('DELETE FROM comptes WHERE id = ?1').bind(compte.id)
  ])
  prevenir(c, compte.email, compteEfface(c.langue))
  return reponse({ ok: true })
}
