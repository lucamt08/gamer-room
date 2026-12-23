// Se connecter, se déconnecter, changer de mot de passe :
//   POST /connexion     { email, preuve }                             → { jeton, compte, coffre }
//   POST /deconnexion   connecté                                      → ce PC n'est plus connecté
//   POST /mot-de-passe  connecté { preuve, nouvellePreuve, coffre }   → les autres PC sont déconnectés
// 10 mots de passe faux par quart d'heure au plus pour une adresse (ensuite : attendre, ou « Mot de passe oublié »).

import { MINUTE, atteinte, compter, oublier } from './limites.js'
import { motDePasseChange, prevenir } from './mails.js'
import { Refus, egal, lireCoffre, lireCorps, lireEmail, lirePreuve, profil, reponse, verificateur } from './outils.js'
import { fermerLesAutres, fermerSession, ouvrirSession, sessionDe } from './sessions.js'

const ECHECS_MAX = 10
const FENETRE_ECHECS = 15 * MINUTE

const tropDEssais = () =>
  new Refus(429, 'trop-d-essais', 'Trop de mots de passe faux : attends un quart d’heure, ou utilise « Mot de passe oublié ».')

export async function connexion(c) {
  const corps = await lireCorps(c.request)
  const email = lireEmail(corps.email)
  const preuve = lirePreuve(corps.preuve)
  const echecs = `echecs:${email}`
  if (await atteinte(c.db, echecs, ECHECS_MAX, FENETRE_ECHECS)) throw tropDEssais()
  const compte = await c.db.prepare('SELECT * FROM comptes WHERE email = ?1').bind(email).first()
  const attendu = await verificateur(preuve)
  if (!compte || !egal(compte.verificateur, attendu)) {
    await compter(c.db, echecs, ECHECS_MAX, FENETRE_ECHECS)
    // La même phrase pour une adresse sans compte et pour un mot de passe faux
    throw new Refus(401, 'identifiants', 'E-mail ou mot de passe incorrect.')
  }
  await oublier(c.db, echecs)
  const jeton = await ouvrirSession(c.db, compte.id)
  return reponse({ jeton, compte: profil(compte), coffre: compte.coffre })
}

export async function deconnexion(c) {
  const { jeton } = await sessionDe(c)
  await fermerSession(c.db, jeton).run()
  return reponse({ ok: true })
}

/**
 * Pour changer de mot de passe ou effacer le compte, le jeton ne suffit pas : il faut aussi le mot de passe (sa
 * preuve). Faux : 403 (pas 401, qui veut dire « déconnecté »), et compté avec les autres mots de passe faux.
 */
export async function exigerMotDePasse(c, compte, preuve) {
  const echecs = `echecs:${compte.email}`
  if (await atteinte(c.db, echecs, ECHECS_MAX, FENETRE_ECHECS)) throw tropDEssais()
  if (!egal(compte.verificateur, await verificateur(lirePreuve(preuve)))) {
    await compter(c.db, echecs, ECHECS_MAX, FENETRE_ECHECS)
    throw new Refus(403, 'mot-de-passe', 'Mot de passe incorrect.')
  }
}

export async function changerMotDePasse(c) {
  const { jeton, compte } = await sessionDe(c)
  const corps = await lireCorps(c.request)
  await exigerMotDePasse(c, compte, corps.preuve)
  // Nouveau mot de passe = nouvelle preuve ET coffre refermé par l'appli avec la nouvelle clé
  const nouveau = await verificateur(lirePreuve(corps.nouvellePreuve, 'nouvellePreuve'))
  const coffre = lireCoffre(corps.coffre)
  await c.db.batch([
    c.db
      .prepare('UPDATE comptes SET verificateur = ?2, coffre = ?3, modifie_le = ?4 WHERE id = ?1')
      .bind(compte.id, nouveau, coffre, Date.now()),
    fermerLesAutres(c.db, compte.id, jeton)
  ])
  prevenir(c, compte.email, motDePasseChange(c.langue))
  return reponse({ ok: true })
}
