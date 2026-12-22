// Créer son compte, en deux temps :
//   POST /inscription       { email, preuve, pseudo, photo?, coffre }  → un code à 6 chiffres part par mail
//   POST /inscription/code  { email, code }                            → le compte est créé : { jeton, compte }
// Le compte n'existe qu'une fois le code tapé : une adresse qui n'est pas la sienne ne mène à rien.

import { nouveauCode, utiliserCode } from './codes.js'
import { codeInscription, dejaUnCompte, envoyer, reserverEnvoi } from './mails.js'
import {
  Refus,
  lireCode,
  lireCoffre,
  lireCorps,
  lireEmail,
  lirePhoto,
  lirePreuve,
  lirePseudo,
  profil,
  reponse,
  verificateur
} from './outils.js'
import { ouvrirSession } from './sessions.js'

export async function inscription(c) {
  const corps = await lireCorps(c.request)
  const email = lireEmail(corps.email)
  // Le compte en attente, gardé avec le code jusqu'à ce qu'il soit tapé
  const enAttente = {
    verificateur: await verificateur(lirePreuve(corps.preuve)),
    pseudo: lirePseudo(corps.pseudo),
    photo: lirePhoto(corps.photo),
    coffre: lireCoffre(corps.coffre)
  }
  await reserverEnvoi(c, email)
  const existe = await c.db.prepare('SELECT 1 FROM comptes WHERE email = ?1').bind(email).first()
  if (existe) {
    // La MÊME réponse que pour une adresse libre : ici, personne ne peut savoir si une adresse a un compte.
    // Seul le propriétaire de la boîte l'apprend, par ce mail.
    await envoyer(c, email, dejaUnCompte(c.langue))
  } else {
    const code = await nouveauCode(c.db, email, 'inscription', enAttente)
    await envoyer(c, email, codeInscription(c.langue, code))
  }
  return reponse({ ok: true })
}

export async function confirmerInscription(c) {
  const corps = await lireCorps(c.request)
  const email = lireEmail(corps.email)
  const attente = await utiliserCode(c.db, email, 'inscription', lireCode(corps.code))
  const compte = { id: crypto.randomUUID(), email, ...attente, cree_le: Date.now() }
  try {
    await c.db
      .prepare(
        `INSERT INTO comptes (id, email, verificateur, coffre, pseudo, photo, cree_le, modifie_le)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7)`
      )
      .bind(compte.id, email, compte.verificateur, compte.coffre, compte.pseudo, compte.photo, compte.cree_le)
      .run()
  } catch (e) {
    // (deux inscriptions de la même adresse terminées en même temps : la 2e arrive trop tard)
    if (String(e?.message).includes('UNIQUE')) throw new Refus(409, 'deja-un-compte', 'Cette adresse a déjà un compte : connecte-toi.')
    throw e
  }
  const jeton = await ouvrirSession(c.db, compte.id)
  return reponse({ jeton, compte: profil(compte) })
}
