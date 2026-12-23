// Mot de passe oublié, en trois temps :
//   POST /oubli          { email }                            → un code part par mail (seulement s'il y a un compte)
//   POST /oubli/code     { email, code }                      → { reprise, coffre } : 15 minutes pour choisir
//   POST /oubli/nouveau  { email, reprise, preuve, coffre }   → { jeton, compte, coffre } : les autres PC déconnectés
//
// Le coffre rendu au 2e temps est toujours FERMÉ : l'appli l'ouvre avec le code de secours du joueur, et le referme
// avec le nouveau mot de passe. Sans code de secours, l'appli en fait un neuf (nouvelle identité d'amis).
// Le serveur ne peut pas aider : il n'a jamais eu la clé.

import { effacerCode, nouveauCode, nouvelleReprise, utiliserCode } from './codes.js'
import { codeOubli, envoyer, motDePasseChange, prevenir, reserverEnvoi } from './mails.js'
import { Refus, lireCode, lireCoffre, lireCorps, lireEmail, lirePreuve, profil, reponse, verificateur } from './outils.js'
import { fermerLesAutres, ouvrirSession } from './sessions.js'

const perime = () => new Refus(400, 'code-perime', 'Ce code ne marche plus : demandes-en un nouveau.')

export async function oubli(c) {
  const corps = await lireCorps(c.request)
  const email = lireEmail(corps.email)
  await reserverEnvoi(c, email)
  const compte = await c.db.prepare('SELECT 1 FROM comptes WHERE email = ?1').bind(email).first()
  // La MÊME réponse qu'il y ait un compte ou non (ici, personne ne peut savoir si une adresse a un compte)
  if (compte) {
    const code = await nouveauCode(c.db, email, 'oubli')
    await envoyer(c, email, codeOubli(c.langue, code))
  }
  return reponse({ ok: true })
}

export async function confirmerOubli(c) {
  const corps = await lireCorps(c.request)
  const email = lireEmail(corps.email)
  await utiliserCode(c.db, email, 'oubli', lireCode(corps.code))
  const compte = await c.db.prepare('SELECT coffre FROM comptes WHERE email = ?1').bind(email).first()
  if (!compte) throw perime() // (compte effacé entre-temps)
  const reprise = await nouvelleReprise(c.db, email)
  return reponse({ reprise, coffre: compte.coffre })
}

export async function nouveauMotDePasse(c) {
  const corps = await lireCorps(c.request)
  const email = lireEmail(corps.email)
  if (typeof corps.reprise !== 'string' || !/^grr_[A-Za-z0-9_-]{43}$/.test(corps.reprise)) {
    throw new Refus(400, 'format', 'Le ticket de reprise est mal formé.')
  }
  const nouveau = await verificateur(lirePreuve(corps.preuve))
  const coffre = lireCoffre(corps.coffre)
  await utiliserCode(c.db, email, 'reprise', corps.reprise)
  const compte = await c.db.prepare('SELECT * FROM comptes WHERE email = ?1').bind(email).first()
  if (!compte) throw perime()
  // Nouveau mot de passe, coffre refermé par l'appli, TOUS les PC déconnectés (celui qui a oublié se reconnecte ici)
  await c.db.batch([
    c.db
      .prepare('UPDATE comptes SET verificateur = ?2, coffre = ?3, modifie_le = ?4 WHERE id = ?1')
      .bind(compte.id, nouveau, coffre, Date.now()),
    fermerLesAutres(c.db, compte.id),
    c.db.prepare('DELETE FROM limites WHERE cle = ?1').bind(`echecs:${email}`)
  ])
  await effacerCode(c.db, email, 'oubli')
  const jeton = await ouvrirSession(c.db, compte.id)
  prevenir(c, email, motDePasseChange(c.langue))
  return reponse({ jeton, compte: profil(compte), coffre })
}
