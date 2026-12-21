// Les mails du serveur des comptes : codes à 6 chiffres et petits avis (« ton mot de passe a changé »). Seulement
// pour le compte, jamais de publicité. Envoyés par Resend (resend.com, gratuit jusqu'à 100 mails par jour), depuis
// l'adresse EXPEDITEUR (wrangler.jsonc), avec la clé secrète RESEND_KEY (« npx wrangler secret put RESEND_KEY »).
//
// Essai sur le PC (« npx wrangler dev --var MAILS:journal ») : les mails s'écrivent dans le terminal au lieu de
// partir. Ce mode ne marche QUE sur le PC (adresse localhost) : en ligne, un code ne va jamais dans le journal.

import { MINUTE, compter } from './limites.js'
import { Refus } from './outils.js'

/** Mails au plus vers une même adresse, par quart d'heure (codes redemandés, essais…). */
const PAR_ADRESSE = 4
/** Mails par jour au plus, toutes adresses comprises, si wrangler.jsonc ne dit rien (Resend gratuit : 100). */
const PAR_JOUR = 90

const enModeJournal = (c) =>
  c.env.MAILS === 'journal' && ['localhost', '127.0.0.1', '[::1]'].includes(c.url.hostname)

/**
 * Vérifie qu'un mail PEUT partir vers cette adresse : mails prêts, et pas trop de mails vers elle. Compté même quand
 * aucun mail ne part (adresse sans compte, « Mot de passe oublié ») : la réponse est la même dans les deux cas.
 * À appeler AVANT de fabriquer un code (sinon un refus effacerait celui qu'on vient d'envoyer).
 */
export async function reserverEnvoi(c, email) {
  const pret = enModeJournal(c) || (c.env.RESEND_KEY && c.env.EXPEDITEUR && !c.env.EXPEDITEUR.includes('A-REMPLIR'))
  if (!pret) throw new Refus(503, 'mails', 'Les mails de Gamer Room ne sont pas encore prêts. Réessaie plus tard.')
  if (!(await compter(c.db, `mails:${email}`, PAR_ADRESSE, 15 * MINUTE))) {
    throw new Refus(429, 'trop-de-mails', 'Plusieurs mails viennent de partir vers cette adresse : attends un quart d’heure.')
  }
}

/** Envoie un mail ({ sujet, texte }) vers cette adresse. Le mail ne part pas : refus (503). */
export async function envoyer(c, email, { sujet, texte }) {
  if (enModeJournal(c)) {
    console.log(`\n[mail pour ${email}] ${sujet}\n${texte}\n`)
    return
  }
  // Pas plus de MAILS_PAR_JOUR mails par jour en tout : on reste dans la version gratuite de Resend
  const jour = new Date().toISOString().slice(0, 10)
  if (!(await compter(c.db, `mails-du-jour:${jour}`, Number(c.env.MAILS_PAR_JOUR) || PAR_JOUR, 2 * 24 * 60 * MINUTE))) {
    console.error('Plus de mails pour aujourd’hui : limite du jour atteinte (MAILS_PAR_JOUR).')
    throw new Refus(503, 'mails', 'Gamer Room a envoyé trop de mails aujourd’hui. Réessaie demain.')
  }
  let resultat
  try {
    resultat = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${c.env.RESEND_KEY.trim()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: c.env.EXPEDITEUR, to: [email], subject: sujet, text: texte })
    })
  } catch {
    resultat = null
  }
  if (!resultat?.ok) {
    // Dans le journal : seulement le numéro d'erreur (jamais l'adresse ni le contenu du mail)
    console.error(`Mail refusé par Resend (HTTP ${resultat?.status ?? 'aucune réponse'}).`)
    throw new Refus(503, 'mails', 'Le mail n’a pas pu partir. Réessaie dans un moment.')
  }
}

/** Un petit avis (pas un code) : envoyé si possible, en arrière-plan, sans jamais faire échouer la demande. */
export function prevenir(c, email, mail) {
  c.ctx.waitUntil(
    reserverEnvoi(c, email)
      .then(() => envoyer(c, email, mail))
      .catch(() => {})
  )
}

// --- Les textes des mails ---

const SIGNATURE = '\n\n— Gamer Room\n(Mail envoyé automatiquement : inutile d’y répondre.)'

export const codeInscription = (code) => ({
  sujet: `Ton code Gamer Room : ${code}`,
  texte:
    `Bonjour,\n\nVoici ton code pour créer ton compte Gamer Room : ${code}\nIl marche pendant 10 minutes.\n\n` +
    'Si tu n’as rien demandé, ignore ce mail : sans ce code, aucun compte n’est créé.' +
    SIGNATURE
})

export const dejaUnCompte = () => ({
  sujet: 'Tu as déjà un compte Gamer Room',
  texte:
    'Bonjour,\n\nQuelqu’un (peut-être toi) a voulu créer un compte Gamer Room avec cette adresse, mais elle en a déjà un.\n' +
    'Pour y entrer : « Se connecter ». Mot de passe perdu : « Mot de passe oublié ».\n\n' +
    'Si ce n’était pas toi, ignore ce mail : ton compte ne change pas.' +
    SIGNATURE
})

export const codeOubli = (code) => ({
  sujet: `Ton code Gamer Room : ${code}`,
  texte:
    `Bonjour,\n\nVoici ton code pour choisir un nouveau mot de passe : ${code}\nIl marche pendant 10 minutes.\n\n` +
    'Si tu n’as rien demandé, ignore ce mail : ton mot de passe ne change pas.' +
    SIGNATURE
})

export const motDePasseChange = () => ({
  sujet: 'Ton mot de passe Gamer Room a changé',
  texte:
    'Bonjour,\n\nLe mot de passe de ton compte Gamer Room vient de changer, et les autres PC ont été déconnectés.\n\n' +
    'Si ce n’était pas toi, choisis vite un nouveau mot de passe avec « Mot de passe oublié ».' +
    SIGNATURE
})

export const compteEfface = () => ({
  sujet: 'Ton compte Gamer Room est effacé',
  texte:
    'Bonjour,\n\nTon compte Gamer Room et tout ce qu’il gardait viennent d’être effacés.\n' +
    'Gamer Room continue de marcher sur ton PC, sans compte.' +
    SIGNATURE
})
