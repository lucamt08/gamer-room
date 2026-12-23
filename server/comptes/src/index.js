// Serveur des comptes de Gamer Room : un petit programme chez Cloudflare (un « Worker ») et sa base de données (D1,
// tables dans schema.sql). Ce n'est PAS une partie de l'appli : il est mis en ligne à part (voir wrangler.jsonc).
// Après un changement : node server/comptes/verifier.mjs
//
// À quoi il sert : un compte FACULTATIF (e-mail + mot de passe) pour retrouver son pseudo, sa photo et SES AMIS sur un
// autre PC, ou après avoir réinstallé Gamer Room. Les amis, la voix et le Carnet passent toujours par Nostr, sans lui :
// il ne voit ni les messages, ni les avis.
//
// Ce que le serveur ne voit JAMAIS :
//   - le mot de passe : l'appli le passe dans un calcul lent (scrypt) SUR LE PC, et n'envoie qu'une « preuve » tirée de
//     lui. La base n'en garde que l'empreinte : volée, elle ne permet pas de se connecter, et chaque mot de passe essayé
//     pour la percer coûterait le calcul lent ;
//   - la clé secrète des amis : elle est dans un « coffre » fermé SUR LE PC, par le mot de passe et par le code de
//     secours (deux clés). Le serveur garde le coffre fermé et ne peut pas l'ouvrir.
//
// Ce que l'appli calcule (le « contrat » : l'appli et le serveur doivent faire exactement pareil) :
//   email          = l'adresse sans espaces, en minuscules
//   maître         = scrypt(mot de passe, "gamer-room/compte/v1/" + email, 64 octets, N = 2^17, r = 8, p = 1)
//   preuve         = HKDF-SHA256(maître, info "gamer-room/preuve", 32 octets), en base64url  → envoyée ici
//   clé du coffre  = HKDF-SHA256(maître, info "gamer-room/coffre", 32 octets)                → jamais envoyée
// Le « sel » du calcul est fait de l'adresse : l'appli n'a rien à demander avant (sinon le serveur trahirait quelles
// adresses ont un compte).
//
// Les adresses (tout en JSON ; « connecté » = en-tête « Authorization: Bearer <jeton> ») :
//   GET    /                   l'état du serveur
//   POST   /inscription        { email, preuve, pseudo, photo?, coffre }        → un code à 6 chiffres part par mail
//   POST   /inscription/code   { email, code }                                  → { jeton, compte }
//   POST   /connexion          { email, preuve }                                → { jeton, compte, coffre }
//   POST   /deconnexion        connecté                                         → ce PC est déconnecté
//   POST   /mot-de-passe       connecté { preuve, nouvellePreuve, coffre }      → les autres PC sont déconnectés
//   GET    /moi                connecté                                         → { compte, coffre }
//   PUT    /moi                connecté { pseudo?, photo?, coffre? }            → { compte }
//   DELETE /moi                connecté { preuve }                              → le compte est effacé
//   POST   /oubli              { email }                                        → un code part par mail (s'il y a un compte)
//   POST   /oubli/code         { email, code }                                  → { reprise, coffre }
//   POST   /oubli/nouveau      { email, reprise, preuve, coffre }               → { jeton, compte, coffre }
// Une erreur répond { erreur: un mot court pour l'appli, message: une phrase pour le joueur }.
//
// Protections : limites par adresse Internet (wrangler.jsonc) ; codes 10 min, 5 essais ; 10 mots de passe faux par
// quart d'heure pour une adresse e-mail ; 4 mails par quart d'heure vers une même adresse, 90 par jour en tout ; la
// même réponse qu'une adresse ait un compte ou non ; rien de personnel dans le journal. Nettoyage chaque nuit (cron).

import { confirmerInscription, inscription } from './inscription.js'
import { changerMotDePasse, connexion, deconnexion } from './connexion.js'
import { langueDe } from './langues.js'
import { MINUTE } from './limites.js'
import { changerMoi, effacerMoi, lireMoi } from './moi.js'
import { confirmerOubli, nouveauMotDePasse, oubli } from './oubli.js'
import { Refus, reponse } from './outils.js'
import { fermerLesVieilles } from './sessions.js'

const ROUTES = {
  'GET /': async () => reponse({ service: 'gamer-room-comptes', version: 1 }),
  'POST /inscription': inscription,
  'POST /inscription/code': confirmerInscription,
  'POST /connexion': connexion,
  'POST /deconnexion': deconnexion,
  'POST /mot-de-passe': changerMotDePasse,
  'GET /moi': lireMoi,
  'PUT /moi': changerMoi,
  'DELETE /moi': effacerMoi,
  'POST /oubli': oubli,
  'POST /oubli/code': confirmerOubli,
  'POST /oubli/nouveau': nouveauMotDePasse
}

/** Les adresses qui envoient un mail : limite par adresse Internet plus serrée (LIMITE_MAILS). */
const ENVOIENT_UN_MAIL = new Set(['POST /inscription', 'POST /oubli'])

/** Pas trop de demandes depuis la même adresse Internet (compté à peu près : chaque centre de Cloudflare compte les siens). */
async function limiter(env, request, route) {
  const qui = request.headers.get('CF-Connecting-IP') ?? 'inconnu'
  const trop = new Refus(429, 'trop-de-demandes', 'Trop de demandes d’un coup : réessaie dans une minute.')
  if (env.LIMITE && !(await env.LIMITE.limit({ key: qui })).success) throw trop
  if (ENVOIENT_UN_MAIL.has(route) && env.LIMITE_MAILS && !(await env.LIMITE_MAILS.limit({ key: qui })).success) throw trop
}

/** Nettoyage de chaque nuit : codes périmés, vieux compteurs, connexions oubliées depuis 180 jours. */
export async function nettoyer(db) {
  const maintenant = Date.now()
  await db.batch([
    db.prepare('DELETE FROM codes WHERE expire_le < ?1').bind(maintenant),
    db.prepare('DELETE FROM limites WHERE depuis < ?1').bind(maintenant - 2 * 24 * 60 * MINUTE),
    fermerLesVieilles(db)
  ])
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url)
    const chemin = url.pathname.replace(/\/+$/, '') || '/'
    const route = `${request.method} ${chemin}`
    const traiter = ROUTES[route]
    if (!traiter) {
      const connue = Object.keys(ROUTES).some((r) => r.endsWith(` ${chemin}`))
      return (connue ? new Refus(405, 'methode', 'Méthode refusée.') : new Refus(404, 'adresse', 'Adresse inconnue.')).enReponse()
    }
    try {
      if (!env.DB) throw new Refus(503, 'pas-pret', 'Le serveur des comptes n’est pas encore prêt.')
      await limiter(env, request, route)
      return await traiter({ request, env, ctx, url, db: env.DB, langue: langueDe(request) })
    } catch (e) {
      if (e instanceof Refus) return e.enReponse()
      // Dans le journal : la route et l'erreur, jamais ce que la demande contenait
      console.error(`Erreur sur « ${route} » : ${e?.message ?? e}`)
      return new Refus(500, 'serveur', 'Le serveur des comptes a eu un problème. Réessaie dans un moment.').enReponse()
    }
  },

  // Lancé chaque nuit par Cloudflare (« triggers » dans wrangler.jsonc)
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(nettoyer(env.DB))
  }
}
