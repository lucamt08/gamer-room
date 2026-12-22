// Vérifie le serveur des comptes (src/index.js) SANS Cloudflare ni vrais mails : la base D1 est remplacée par une
// vraie base SQLite en mémoire (node:sqlite, avec schema.sql), Resend par un faux qui garde les mails, et les limites
// de Cloudflare par de fausses. On joue ensuite toute la vie d'un compte, comme le fera l'appli : créer, se connecter,
// changer de mot de passe, l'oublier, effacer… et on regarde ce qui est gardé (jamais un secret en clair).
// À lancer après chaque changement du serveur, avant « npx wrangler deploy » :
//   node server/comptes/verifier.mjs
import assert from 'node:assert/strict'
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes, scryptSync } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'

const ok = (nom) => console.log('OK  ', nom)

// --- Fausse base D1 : mêmes fonctions que celle de Cloudflare (prepare / bind / first / all / run / batch) ---
const sqlite = new DatabaseSync(':memory:')
sqlite.exec('PRAGMA foreign_keys = ON') // (D1 les vérifie toujours)
sqlite.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'))
function commande(sql, valeurs = []) {
  const executer = () => {
    const info = sqlite.prepare(sql).run(...valeurs)
    return { success: true, meta: { changes: info.changes } }
  }
  return {
    bind: (...v) => commande(sql, v),
    first: async () => sqlite.prepare(sql).get(...valeurs) ?? null,
    all: async () => ({ success: true, results: sqlite.prepare(sql).all(...valeurs) }),
    run: async () => executer(),
    executer
  }
}
const DB = {
  prepare: (sql) => commande(sql),
  // Tout ou rien, comme D1
  batch: async (liste) => {
    sqlite.exec('BEGIN')
    try {
      const resultats = liste.map((c) => c.executer())
      sqlite.exec('COMMIT')
      return resultats
    } catch (e) {
      sqlite.exec('ROLLBACK')
      throw e
    }
  }
}
const lignes = (table) => sqlite.prepare(`SELECT * FROM ${table}`).all()
const toutLeContenu = () => JSON.stringify(['comptes', 'sessions', 'codes', 'limites'].map(lignes))

// --- Faux Resend : garde les mails au lieu de les envoyer ---
const mails = []
let resendEnPanne = false
globalThis.fetch = async (adresse, init) => {
  assert.equal(adresse, 'https://api.resend.com/emails')
  if (resendEnPanne) return new Response('{"message":"panne"}', { status: 500 })
  mails.push({ ...JSON.parse(init.body), cle: init.headers.Authorization })
  return new Response('{"id":"essai"}', { status: 200 })
}
const dernierMail = () => mails.at(-1)
const codeDuMail = () => /(\d{6})/.exec(dernierMail().text)[1]

// --- Journal du serveur, gardé pour vérifier qu'il ne contient rien de personnel ---
const journal = []
const vraiLog = console.log
console.error = (...m) => journal.push(m.join(' '))
console.warn = (...m) => journal.push(m.join(' '))
const logServeur = (...m) => journal.push(m.join(' '))

// --- Le serveur, avec de fausses limites de Cloudflare ---
const { default: serveur, nettoyer } = await import(new URL('./src/index.js', import.meta.url).href)
let ipPermise = true
const enCours = []
const ctx = { waitUntil: (p) => enCours.push(p) }
const env = {
  DB,
  RESEND_KEY: ' re_essai \n',
  EXPEDITEUR: 'Gamer Room <compte@exemple.fr>',
  MAILS_PAR_JOUR: '90',
  LIMITE: { limit: async () => ({ success: ipPermise }) },
  LIMITE_MAILS: { limit: async () => ({ success: true }) }
}
async function demander(methode, chemin, corps, { jeton, hote = 'https://comptes.essai', e = env, json = true, langue } = {}) {
  const headers = { 'CF-Connecting-IP': '203.0.113.7' }
  if (langue) headers['Accept-Language'] = langue
  if (corps !== undefined && json) headers['Content-Type'] = 'application/json'
  if (jeton) headers.Authorization = `Bearer ${jeton}`
  const body = corps === undefined ? undefined : typeof corps === 'string' ? corps : JSON.stringify(corps)
  console.log = logServeur
  try {
    const res = await serveur.fetch(new Request(hote + chemin, { method: methode, headers, body }), e, ctx)
    await Promise.all(enCours.splice(0))
    return { status: res.status, corps: await res.json(), cache: res.headers.get('Cache-Control') }
  } finally {
    console.log = vraiLog
  }
}

// --- Ce que fera l'appli (src/main/account/, à écrire) : clés tirées du mot de passe, coffre fermé sur le PC ---
const memoire = new Map()
function clesDe(email, motDePasse) {
  const cle = `${email}\n${motDePasse}`
  if (!memoire.has(cle)) {
    const maitre = scryptSync(motDePasse.normalize('NFC'), `gamer-room/compte/v1/${email}`, 64, {
      N: 2 ** 17,
      r: 8,
      p: 1,
      maxmem: 256 * 1024 * 1024
    })
    memoire.set(cle, {
      preuve: Buffer.from(hkdfSync('sha256', maitre, '', 'gamer-room/preuve', 32)).toString('base64url'),
      cleCoffre: Buffer.from(hkdfSync('sha256', maitre, '', 'gamer-room/coffre', 32))
    })
  }
  return memoire.get(cle)
}
const cleDeSecours = (email, code) =>
  Buffer.from(hkdfSync('sha256', code.replace(/[\s-]/g, '').toUpperCase(), `gamer-room/secours/v1/${email}`, 'gamer-room/coffre', 32))
function fermer(cle, donnees) {
  const iv = randomBytes(12)
  const chiffreur = createCipheriv('aes-256-gcm', cle, iv)
  const boite = Buffer.concat([chiffreur.update(donnees), chiffreur.final(), chiffreur.getAuthTag()])
  return `${iv.toString('base64url')}.${boite.toString('base64url')}`
}
function ouvrir(cle, texte) {
  const [iv, boite] = texte.split('.').map((morceau) => Buffer.from(morceau, 'base64url'))
  const dechiffreur = createDecipheriv('aes-256-gcm', cle, iv)
  dechiffreur.setAuthTag(boite.subarray(-16))
  return Buffer.concat([dechiffreur.update(boite.subarray(0, -16)), dechiffreur.final()])
}
/** Le coffre : une clé tirée au hasard ferme le contenu ; elle-même est fermée deux fois (mot de passe, code de secours). */
function fermerCoffre(contenu, cleMotDePasse, cleSecours, cleInterne = randomBytes(32)) {
  return JSON.stringify({
    v: 1,
    contenu: fermer(cleInterne, Buffer.from(JSON.stringify(contenu))),
    mdp: fermer(cleMotDePasse, cleInterne),
    secours: fermer(cleSecours, cleInterne)
  })
}
function ouvrirCoffre(coffre, cle, par) {
  const c = JSON.parse(coffre)
  const cleInterne = ouvrir(cle, c[par])
  return { contenu: JSON.parse(ouvrir(cleInterne, c.contenu).toString()), cleInterne }
}

const EMAIL = 'Isaac.Essai@Exemple.fr '
const email = 'isaac.essai@exemple.fr'
const MOT_DE_PASSE = 'Mon super mot de passe 2026 !'
const CODE_SECOURS = 'K7QD-M2XP-9WRT-4HZB-NC6E'
const SECRET_AMIS = randomBytes(32).toString('hex')
const { preuve, cleCoffre } = clesDe(email, MOT_DE_PASSE)
const coffre = fermerCoffre({ secretKey: SECRET_AMIS }, cleCoffre, cleDeSecours(email, CODE_SECOURS))
const secretsDuJoueur = [MOT_DE_PASSE, preuve, SECRET_AMIS, CODE_SECOURS]

// 1. État du serveur ; adresses et méthodes inconnues ; demandes mal formées
let r = await demander('GET', '/')
assert.equal(r.status, 200)
assert.equal(r.corps.service, 'gamer-room-comptes')
assert.equal(r.cache, 'no-store')
assert.equal((await demander('GET', '/admin')).status, 404)
assert.equal((await demander('GET', '/connexion')).status, 405)
assert.equal((await demander('POST', '/inscription', { email }, { json: false })).status, 415)
assert.equal((await demander('POST', '/inscription', '{pas du json')).status, 400)
assert.equal((await demander('POST', '/inscription', { email, preuve, pseudo: 'Isaac', coffre: 'x'.repeat(40_000) })).status, 413)
assert.equal((await demander('POST', '/inscription', { email: 'pas-une-adresse', preuve, pseudo: 'Isaac', coffre })).corps.erreur, 'email')
assert.equal((await demander('POST', '/inscription', { email, preuve: 'trop-court', pseudo: 'Isaac', coffre })).corps.erreur, 'format')
assert.equal((await demander('POST', '/inscription', { email, preuve, pseudo: 'I', coffre })).corps.erreur, 'pseudo')
assert.equal((await demander('POST', '/inscription', { email, preuve, pseudo: 'Isaac', coffre, photo: { jeu: '<script>', x: 1, y: 1 } })).corps.erreur, 'photo')
assert.equal(mails.length, 0)
assert.equal(lignes('codes').length, 0)
ok('état du serveur, adresses inconnues (404), méthodes (405), demandes mal formées refusées sans rien garder')

// 2. Inscription : un code part par mail (par Resend, avec la clé sans espaces) ; le compte n'existe pas encore
const photo = { jeu: '1245620', x: 52, y: 84 }
r = await demander('POST', '/inscription', { email: EMAIL, preuve, pseudo: '  Isaac   le  testeur ', photo, coffre })
assert.equal(r.status, 200)
assert.deepEqual(r.corps, { ok: true })
assert.equal(mails.length, 1)
assert.deepEqual(dernierMail().to, [email])
assert.equal(dernierMail().from, 'Gamer Room <compte@exemple.fr>')
assert.equal(dernierMail().cle, 'Bearer re_essai')
assert.match(dernierMail().subject, /^Ton code Gamer Room : \d{6}$/)
assert.equal(lignes('comptes').length, 0)
const code = codeDuMail()
ok('inscription : code à 6 chiffres envoyé par mail, compte pas encore créé')

// 3. Code faux : un essai de moins ; bon code : compte créé et PC connecté ; un code ne sert qu'une fois
const codeFaux = code === '000000' ? '111111' : '000000'
r = await demander('POST', '/inscription/code', { email, code: codeFaux })
assert.equal(r.status, 400)
assert.equal(r.corps.erreur, 'code-faux')
assert.equal(r.corps.essaisRestants, 4)
r = await demander('POST', '/inscription/code', { email, code: `${code.slice(0, 3)} ${code.slice(3)}` })
assert.equal(r.status, 200)
assert.match(r.corps.jeton, /^grc_[A-Za-z0-9_-]{43}$/)
assert.deepEqual(r.corps.compte, { email, pseudo: 'Isaac le testeur', photo, creeLe: r.corps.compte.creeLe })
let jetonPc1 = r.corps.jeton
assert.equal((await demander('POST', '/inscription/code', { email, code })).corps.erreur, 'code-perime')
assert.equal(lignes('comptes').length, 1)
assert.equal(lignes('sessions').length, 1)
ok('code faux (encore 4 essais), bon code → compte créé et connecté, code inutilisable une 2e fois')

// 4. Rien de secret en clair dans la base : ni mot de passe, ni preuve, ni clé des amis, ni code, ni jeton
for (const secret of [...secretsDuJoueur, code, jetonPc1]) assert.ok(!toutLeContenu().includes(secret), 'secret trouvé dans la base')
assert.notEqual(lignes('comptes')[0].verificateur, preuve)
ok('la base ne garde que des empreintes et le coffre fermé')

// 5. Même adresse réinscrite : MÊME réponse, mais le mail dit « tu as déjà un compte » ; le compte ne change pas
const avant = JSON.stringify(lignes('comptes'))
r = await demander('POST', '/inscription', { email, preuve: clesDe(email, 'autre mot de passe').preuve, pseudo: 'Pirate', coffre: 'abc' })
assert.equal(r.status, 200)
assert.deepEqual(r.corps, { ok: true })
assert.equal(dernierMail().subject, 'Tu as déjà un compte Gamer Room')
assert.doesNotMatch(dernierMail().text, /\d{6}/)
assert.equal(JSON.stringify(lignes('comptes')), avant)
ok('réinscription : même réponse (personne ne sait si l’adresse a un compte), compte intact')

// 6. Connexion : mauvais mot de passe et adresse inconnue = la même réponse ; bon mot de passe → jeton + coffre,
//    et le coffre s'ouvre sur l'autre PC avec le mot de passe : on retrouve la clé des amis
r = await demander('POST', '/connexion', { email, preuve: clesDe(email, 'mauvais').preuve })
assert.equal(r.status, 401)
const inconnu = await demander('POST', '/connexion', { email: 'personne@exemple.fr', preuve })
assert.deepEqual(inconnu, r)
r = await demander('POST', '/connexion', { email: EMAIL, preuve })
assert.equal(r.status, 200)
const jetonPc2 = r.corps.jeton
assert.notEqual(jetonPc2, jetonPc1)
assert.equal(r.corps.compte.pseudo, 'Isaac le testeur')
assert.equal(ouvrirCoffre(r.corps.coffre, clesDe(email, MOT_DE_PASSE).cleCoffre, 'mdp').contenu.secretKey, SECRET_AMIS)
assert.equal(lignes('sessions').length, 2)
ok('connexion : même réponse pour « faux » et « inconnu » ; sur un autre PC, le coffre rend la clé des amis')

// 7. Connecté : lire et changer son profil ; jeton faux ou absent → 401
r = await demander('GET', '/moi', undefined, { jeton: jetonPc2 })
assert.equal(r.status, 200)
assert.equal(r.corps.coffre, coffre)
assert.equal((await demander('GET', '/moi')).status, 401)
assert.equal((await demander('GET', '/moi', undefined, { jeton: `grc_${'A'.repeat(43)}` })).corps.erreur, 'deconnecte')
r = await demander('PUT', '/moi', { pseudo: 'Zazac', photo: null }, { jeton: jetonPc2 })
assert.equal(r.status, 200)
assert.equal(r.corps.compte.pseudo, 'Zazac')
assert.equal(r.corps.compte.photo, null)
assert.equal((await demander('PUT', '/moi', { photo: { jeu: '1245620', x: 400, y: 0 } }, { jeton: jetonPc2 })).corps.erreur, 'photo')
ok('profil lu et changé une fois connecté ; sans jeton valable → 401')

// 8. Le coffre se change avec le jeton seul (l'appli le renvoie à chaque nouvel ami, sans redemander le mot de
//    passe) ; effacer le compte, lui, demande le mot de passe
const coffreAvecAmis = fermerCoffre(
  { secretKey: SECRET_AMIS, amis: ['un ami'] },
  cleCoffre,
  cleDeSecours(email, CODE_SECOURS),
  ouvrirCoffre(coffre, cleCoffre, 'mdp').cleInterne
)
r = await demander('PUT', '/moi', { coffre: coffreAvecAmis }, { jeton: jetonPc2 })
assert.equal(r.status, 200)
assert.equal(lignes('comptes')[0].coffre, coffreAvecAmis)
assert.equal((await demander('PUT', '/moi', { coffre: 'x'.repeat(25_000) }, { jeton: jetonPc2 })).corps.erreur, 'format')
assert.equal((await demander('PUT', '/moi', { coffre: coffreAvecAmis })).status, 401)
r = await demander('DELETE', '/moi', { preuve: clesDe(email, 'mauvais').preuve }, { jeton: jetonPc2 })
assert.equal(r.status, 403)
assert.equal(r.corps.erreur, 'mot-de-passe')
assert.equal(lignes('comptes').length, 1)
await demander('PUT', '/moi', { coffre }, { jeton: jetonPc2 }) // (on remet le coffre de départ pour la suite)
ok('coffre changé avec le jeton seul (jamais sans), effacement protégé par le mot de passe')

// 9. Changer de mot de passe : coffre refermé avec la nouvelle clé (même clé des amis), les AUTRES PC déconnectés,
//    un mail prévient ; l'ancien mot de passe ne marche plus
const NOUVEAU = 'Encore mieux 2027'
const { cleInterne } = ouvrirCoffre(coffre, cleCoffre, 'mdp')
const coffre2 = fermerCoffre({ secretKey: SECRET_AMIS }, clesDe(email, NOUVEAU).cleCoffre, cleDeSecours(email, CODE_SECOURS), cleInterne)
const mailsAvant = mails.length
r = await demander('POST', '/mot-de-passe', { preuve, nouvellePreuve: clesDe(email, NOUVEAU).preuve, coffre: coffre2 }, { jeton: jetonPc2 })
assert.equal(r.status, 200)
assert.equal((await demander('GET', '/moi', undefined, { jeton: jetonPc1 })).status, 401)
assert.equal((await demander('GET', '/moi', undefined, { jeton: jetonPc2 })).status, 200)
assert.equal(mails.length, mailsAvant + 1)
assert.equal(dernierMail().subject, 'Ton mot de passe Gamer Room a changé')
assert.equal((await demander('POST', '/connexion', { email, preuve })).status, 401)
r = await demander('POST', '/connexion', { email, preuve: clesDe(email, NOUVEAU).preuve })
assert.equal(r.status, 200)
jetonPc1 = r.corps.jeton
ok('mot de passe changé : autres PC déconnectés, mail d’avis, ancien mot de passe refusé')

// 10. Mot de passe oublié : adresse inconnue → même réponse et AUCUN mail ; vraie adresse → code ; le code donne un
//     ticket de reprise et le coffre FERMÉ, que seul le code de secours ouvre ; nouveau mot de passe → tous les PC
//     déconnectés, sauf celui-ci, qui reçoit un nouveau jeton
let n = mails.length
r = await demander('POST', '/oubli', { email: 'personne@exemple.fr' })
assert.deepEqual(r.corps, { ok: true })
assert.equal(mails.length, n)
r = await demander('POST', '/oubli', { email })
assert.deepEqual(r.corps, { ok: true })
assert.equal(mails.length, n + 1)
assert.match(dernierMail().text, /nouveau mot de passe/)
r = await demander('POST', '/oubli/code', { email, code: codeDuMail() })
assert.equal(r.status, 200)
assert.match(r.corps.reprise, /^grr_/)
const { reprise } = r.corps
assert.throws(() => ouvrirCoffre(r.corps.coffre, clesDe(email, 'je ne sais plus').cleCoffre, 'mdp'))
const ouvert = ouvrirCoffre(r.corps.coffre, cleDeSecours(email, 'k7qd m2xp 9wrt 4hzb nc6e'), 'secours')
assert.equal(ouvert.contenu.secretKey, SECRET_AMIS)
const TROISIEME = 'Celui-là je le note'
const coffre3 = fermerCoffre(ouvert.contenu, clesDe(email, TROISIEME).cleCoffre, cleDeSecours(email, CODE_SECOURS), ouvert.cleInterne)
assert.equal((await demander('POST', '/oubli/nouveau', { email, reprise: `grr_${'B'.repeat(43)}`, preuve: clesDe(email, TROISIEME).preuve, coffre: coffre3 })).corps.erreur, 'code-faux')
r = await demander('POST', '/oubli/nouveau', { email, reprise, preuve: clesDe(email, TROISIEME).preuve, coffre: coffre3 })
assert.equal(r.status, 200)
const jetonPc3 = r.corps.jeton
assert.equal(lignes('sessions').length, 1)
assert.equal((await demander('GET', '/moi', undefined, { jeton: jetonPc1 })).status, 401)
assert.equal((await demander('GET', '/moi', undefined, { jeton: jetonPc3 })).status, 200)
assert.equal((await demander('POST', '/oubli/nouveau', { email, reprise, preuve, coffre })).corps.erreur, 'code-perime')
assert.equal(ouvrirCoffre(lignes('comptes')[0].coffre, clesDe(email, TROISIEME).cleCoffre, 'mdp').contenu.secretKey, SECRET_AMIS)
ok('mot de passe oublié : rien pour une adresse inconnue, coffre rouvert par le code de secours, ticket à usage unique')

// 11. Codes : 5 essais au plus, 10 minutes au plus
sqlite.exec('DELETE FROM limites') // (assez de mails vers cette adresse pour ce quart d'heure : on remet à zéro)
await demander('POST', '/oubli', { email })
const bonCode = codeDuMail()
const autre = bonCode === '000000' ? '111111' : '000000'
for (let i = 4; i >= 1; i--) assert.equal((await demander('POST', '/oubli/code', { email, code: autre })).corps.essaisRestants, i)
assert.equal((await demander('POST', '/oubli/code', { email, code: autre })).corps.erreur, 'code-perime')
assert.equal((await demander('POST', '/oubli/code', { email, code: bonCode })).corps.erreur, 'code-perime')
sqlite.exec('DELETE FROM limites')
await demander('POST', '/oubli', { email })
sqlite.exec('UPDATE codes SET expire_le = 0')
assert.equal((await demander('POST', '/oubli/code', { email, code: codeDuMail() })).corps.erreur, 'code-perime')
ok('code effacé au 5e essai faux (même le bon ne marche plus), et périmé après 10 minutes')

// 12. Limites : 10 mots de passe faux en un quart d'heure → même le bon est refusé un moment ; 4 mails par quart
//     d'heure vers une adresse ; 90 mails par jour en tout ; limite par adresse Internet
sqlite.exec('DELETE FROM limites')
for (let i = 0; i < 10; i++) assert.equal((await demander('POST', '/connexion', { email, preuve })).status, 401)
r = await demander('POST', '/connexion', { email, preuve: clesDe(email, TROISIEME).preuve })
assert.equal(r.status, 429)
assert.equal(r.corps.erreur, 'trop-d-essais')
sqlite.exec('UPDATE limites SET depuis = 0') // (un quart d'heure plus tard)
assert.equal((await demander('POST', '/connexion', { email, preuve: clesDe(email, TROISIEME).preuve })).status, 200)
sqlite.exec('DELETE FROM limites')
for (let i = 0; i < 4; i++) assert.equal((await demander('POST', '/oubli', { email })).status, 200)
assert.equal((await demander('POST', '/oubli', { email })).corps.erreur, 'trop-de-mails')
assert.equal((await demander('POST', '/oubli', { email: 'PERSONNE@exemple.fr' })).status, 200)
sqlite.exec('DELETE FROM limites')
assert.equal((await demander('POST', '/oubli', { email }, { e: { ...env, MAILS_PAR_JOUR: '1' } })).status, 200)
assert.equal((await demander('POST', '/oubli', { email }, { e: { ...env, MAILS_PAR_JOUR: '1' } })).status, 503)
ipPermise = false
assert.equal((await demander('GET', '/moi', undefined, { jeton: jetonPc3 })).status, 429)
ipPermise = true
ok('limites : mots de passe faux (429 puis ça repart), mails par adresse (429), mails du jour (503), adresse Internet (429)')

// 13. Mails pas prêts (pas de clé, domaine pas rempli) ou Resend en panne → 503, compte jamais créé ;
//     mode « journal » (mails écrits dans le terminal) seulement sur le PC (localhost)
sqlite.exec('DELETE FROM limites')
const nouveau = { email: 'luca@exemple.fr', preuve: clesDe('luca@exemple.fr', 'a').preuve, pseudo: 'Luca', coffre }
assert.equal((await demander('POST', '/inscription', nouveau, { e: { ...env, RESEND_KEY: undefined } })).status, 503)
assert.equal((await demander('POST', '/inscription', nouveau, { e: { ...env, EXPEDITEUR: 'Gamer Room <compte@A-REMPLIR>' } })).status, 503)
resendEnPanne = true
assert.equal((await demander('POST', '/inscription', nouveau)).corps.erreur, 'mails')
resendEnPanne = false
const enJournal = { ...env, RESEND_KEY: undefined, MAILS: 'journal' }
assert.equal((await demander('POST', '/inscription', nouveau, { e: enJournal })).status, 503)
n = journal.length
assert.equal((await demander('POST', '/inscription', nouveau, { e: enJournal, hote: 'http://localhost:8787' })).status, 200)
assert.match(journal.slice(n).join('\n'), /\[mail pour luca@exemple\.fr\] Ton code Gamer Room : \d{6}/)
journal.splice(n) // (ce mail-là devait aller dans le journal : c'est le mode d'essai)
assert.equal(lignes('comptes').length, 1)
ok('mails pas prêts ou Resend en panne → 503 ; mode « journal » seulement sur le PC')

// 14. Effacer son compte : tout disparaît (connexions, codes, compte), un mail le confirme, plus de connexion possible
r = await demander('DELETE', '/moi', { preuve: clesDe(email, TROISIEME).preuve }, { jeton: jetonPc3 })
assert.equal(r.status, 200)
assert.equal(dernierMail().subject, 'Ton compte Gamer Room est effacé')
assert.equal(lignes('comptes').length, 0)
assert.equal(lignes('sessions').length, 0)
assert.ok(!lignes('codes').some((l) => l.email === email))
assert.equal((await demander('POST', '/connexion', { email, preuve: clesDe(email, TROISIEME).preuve })).status, 401)
assert.equal((await demander('GET', '/moi', undefined, { jeton: jetonPc3 })).status, 401)
ok('compte effacé : plus rien de lui dans la base, mail de confirmation')

// 15. Connexion oubliée 180 jours → déconnecté ; nettoyage de la nuit : codes périmés, vieilles connexions
sqlite.exec('DELETE FROM limites')
await demander('POST', '/inscription', { email, preuve, pseudo: 'Isaac', coffre })
const jeton = (await demander('POST', '/inscription/code', { email, code: codeDuMail() })).corps.jeton
sqlite.exec(`UPDATE sessions SET vu_le = ${Date.now() - 181 * 24 * 3600_000}`)
assert.equal((await demander('GET', '/moi', undefined, { jeton })).status, 401)
assert.equal(lignes('sessions').length, 0)
await demander('POST', '/connexion', { email, preuve })
sqlite.exec(`UPDATE sessions SET vu_le = ${Date.now() - 181 * 24 * 3600_000}`)
sqlite.exec(`INSERT INTO codes (email, but, secret, essais, expire_le) VALUES ('x@y.fr', 'oubli', 's', 0, 1)`)
await nettoyer(DB)
assert.equal(lignes('sessions').length, 0)
assert.ok(!lignes('codes').some((l) => l.email === 'x@y.fr'))
assert.equal(lignes('comptes').length, 1)
ok('connexion de plus de 180 jours refusée ; nettoyage de la nuit')

// 16. Au plus 10 PC connectés : le 11e déconnecte le plus ancien
sqlite.exec('DELETE FROM limites')
const jetons = []
for (let i = 0; i < 11; i++) jetons.push((await demander('POST', '/connexion', { email, preuve })).corps.jeton)
assert.equal(lignes('sessions').length, 10)
assert.equal((await demander('GET', '/moi', undefined, { jeton: jetons[10] })).status, 200)
ok('10 PC connectés au plus')

// 17. Les mails dans la langue de l'appli (en-tête Accept-Language) ; inconnue : en français ; chaque langue complète
{
  const { textesDe } = await import(new URL('./src/langues.js', import.meta.url).href)
  const sujets = []
  for (const langue of ['fr-FR', 'en-GB', 'es-ES', 'de-DE', 'it-IT', 'pt-BR', 'nl-NL', 'pl-PL', 'tr-TR', 'ru-RU', 'ja-JP', 'zh-Hans']) {
    sqlite.exec('DELETE FROM limites')
    const textes = textesDe(langue.slice(0, 2))
    assert.deepEqual(Object.keys(textes), Object.keys(textesDe('fr')), langue)
    for (const cle of ['code', 'inscription', 'oubli']) assert.ok(textes[cle].includes('{code}'), `${langue} : ${cle} sans {code}`)
    await demander('POST', '/inscription', { email: 'langues@exemple.fr', preuve, coffre, pseudo: 'Essai' }, { langue })
    assert.match(dernierMail().subject, /\d{6}/)
    assert.match(dernierMail().text, /\d{6}/)
    sujets.push(dernierMail().subject.replace(/\d{6}/, ''))
  }
  assert.equal(new Set(sujets).size, 12)
  sqlite.exec('DELETE FROM limites')
  await demander('POST', '/inscription', { email: 'langues@exemple.fr', preuve, coffre, pseudo: 'Essai' }, { langue: 'xx' })
  assert.match(dernierMail().subject, /^Ton code/)
  sqlite.exec("DELETE FROM codes WHERE email = 'langues@exemple.fr'")
  ok('mails dans les 12 langues de l’appli')
}

// 18. Le journal du serveur n'a jamais contenu d'adresse e-mail, de code, de jeton ni de secret
const toutLeJournal = journal.join('\n')
assert.match(toutLeJournal, /Mail refusé par Resend \(HTTP 500\)/) // (le journal est bien relevé : la panne du 13 y est)
for (const mot of [email, 'luca@exemple.fr', 'personne@exemple.fr', ...secretsDuJoueur, jetonPc3, jeton]) {
  assert.ok(!toutLeJournal.includes(mot), `trouvé dans le journal : ${mot}`)
}
assert.ok(!/\b\d{6}\b/.test(toutLeJournal))
ok('rien de personnel dans le journal du serveur')

console.log('\nTout est bon.')
