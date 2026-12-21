// Codes à 6 chiffres envoyés par mail (créer son compte, mot de passe oublié) et tickets de « reprise » (le droit,
// pendant 15 minutes, de choisir un nouveau mot de passe). Rangés dans la table « codes », seulement leurs empreintes.
//
// Un code marche 10 minutes, 5 essais au plus, une seule fois. En redemander un remplace l'ancien.

import { MINUTE } from './limites.js'
import { Refus, codeA6Chiffres, egal, empreinte, hasard } from './outils.js'

export const ESSAIS_MAX = 5
const DUREE_CODE = 10 * MINUTE
const DUREE_REPRISE = 15 * MINUTE

/** L'empreinte rangée pour un secret : elle dépend aussi de l'adresse et du but (un code ne sert qu'à ce pour quoi il est fait). */
const empreinteDe = (email, but, secret) => empreinte(`gamer-room/code/v1:${but}:${email}:${secret}`)

/** Range un secret (code ou ticket) pour cette adresse et ce but, avec ses données éventuelles. */
async function ranger(db, email, but, secret, duree, donnees) {
  await db
    .prepare(
      `INSERT INTO codes (email, but, secret, essais, expire_le, donnees) VALUES (?1, ?2, ?3, 0, ?4, ?5)
       ON CONFLICT (email, but) DO UPDATE SET secret = ?3, essais = 0, expire_le = ?4, donnees = ?5`
    )
    .bind(email, but, await empreinteDe(email, but, secret), Date.now() + duree, donnees ? JSON.stringify(donnees) : null)
    .run()
}

/** Un nouveau code à 6 chiffres pour cette adresse et ce but ('inscription' ou 'oubli'). Renvoie le code (pour le mail). */
export async function nouveauCode(db, email, but, donnees = null) {
  const code = codeA6Chiffres()
  await ranger(db, email, but, code, DUREE_CODE, donnees)
  return code
}

/** Un nouveau ticket de reprise (mot de passe oublié, code du mail déjà vérifié). Renvoie le ticket (pour l'appli). */
export async function nouvelleReprise(db, email) {
  const ticket = `grr_${hasard(32)}`
  await ranger(db, email, 'reprise', ticket, DUREE_REPRISE, null)
  return ticket
}

const perime = (message) => new Refus(400, 'code-perime', message)

/**
 * Vérifie un code (ou un ticket). Bon : il est effacé (il ne sert qu'une fois) et ses données sont renvoyées.
 * Faux : un essai de moins ; au 5e faux, il est effacé et il faut en redemander un.
 */
export async function utiliserCode(db, email, but, secret) {
  // L'essai est compté AVANT de comparer : deux essais envoyés en même temps comptent bien pour deux
  const ligne = await db
    .prepare('UPDATE codes SET essais = essais + 1 WHERE email = ?1 AND but = ?2 RETURNING secret, essais, expire_le, donnees')
    .bind(email, but)
    .first()
  if (!ligne || ligne.expire_le < Date.now()) throw perime('Ce code ne marche plus : demandes-en un nouveau.')
  if (ligne.essais > ESSAIS_MAX) {
    await effacerCode(db, email, but)
    throw perime('Trop d’essais : demande un nouveau code.')
  }
  if (!egal(ligne.secret, await empreinteDe(email, but, secret))) {
    const restants = ESSAIS_MAX - ligne.essais
    if (restants <= 0) {
      await effacerCode(db, email, but)
      throw perime('Trop d’essais : demande un nouveau code.')
    }
    throw new Refus(400, 'code-faux', `Ce n’est pas le bon code. Encore ${restants} essai${restants > 1 ? 's' : ''}.`, {
      essaisRestants: restants
    })
  }
  await effacerCode(db, email, but)
  return ligne.donnees ? JSON.parse(ligne.donnees) : null
}

/** Efface le code (ou le ticket) en cours pour cette adresse et ce but. */
export function effacerCode(db, email, but) {
  return db.prepare('DELETE FROM codes WHERE email = ?1 AND but = ?2').bind(email, but).run()
}
