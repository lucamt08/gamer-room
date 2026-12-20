// Serveur des jaquettes de Gamer Room : un petit programme qui tourne chez Cloudflare (un « Worker », gratuit pour
// un petit trafic). Ce n'est PAS une partie de l'appli : il est mis en ligne à part (voir wrangler.jsonc).
// Doc : docs/fonctionnalites/serveur-des-jaquettes.md. Après un changement : node server/jaquettes/verifier.mjs
//
// Pourquoi ? Pour avoir les jaquettes, il faut une clé SteamGridDB. Plutôt que de demander à chaque joueur de créer
// la sienne, l'appli lui envoie ses demandes : il y ajoute la clé de Gamer Room et les transmet à SteamGridDB.
// La clé reste ICI (un « secret » rangé chez Cloudflare) : jamais dans l'appli, jamais dans Git (règle 1).
//
// Il accepte seulement de LIRE, et seulement ce dont l'appli a besoin (tout le reste est refusé) :
//   GET /api/v2/search/autocomplete/<nom>                chercher un jeu par son nom
//   GET /api/v2/games/steam/<numéro Steam>               trouver un jeu par son numéro Steam
//   GET /api/v2/grids/game/<numéro>?dimensions=…&types=… les jaquettes d'un jeu
//   GET /api/v2/heroes/game/<numéro>?types=…             ses grandes images de fond
//   GET /api/v2/logos/game/<numéro>?types=…              ses logos
// Les images elles-mêmes ne passent pas par ici : SteamGridDB donne leurs adresses, l'appli les télécharge.
//
// Protections : une limite de demandes par adresse Internet (LIMITE, dans wrangler.jsonc), et les réponses gardées
// un jour (le même jeu demandé par deux joueurs ne coûte qu'une demande à SteamGridDB).

const SGDB = 'https://www.steamgriddb.com'

/** Les adresses acceptées. Tout le reste répond « adresse inconnue ». */
const ALLOWED_PATHS = [
  /^\/api\/v2\/search\/autocomplete\/[^/]{1,300}$/,
  /^\/api\/v2\/games\/steam\/\d{1,10}$/,
  /^\/api\/v2\/(grids|heroes|logos)\/game\/\d{1,10}$/
]

/** Les réglages acceptés après le « ? » de l'adresse (ceux dont l'appli se sert). */
const ALLOWED_PARAMS = new Set(['dimensions', 'types'])

/** Combien de temps une bonne réponse est gardée ici, en secondes (un jour). */
const KEEP_SECONDS = 86_400

/**
 * Version des réponses gardées : l'augmenter (puis « npx wrangler deploy ») fait tout oublier d'un coup.
 * 2 : des réponses VIDES de SteamGridDB avaient été gardées (20/12/2026), ce qui privait de jaquettes les jeux hors Steam.
 */
const CACHE_VERSION = 2

/** Notre nom pour SteamGridDB, avec l'adresse du projet (pour qu'ils sachent qui demande). */
const USER_AGENT = 'GamerRoom-jaquettes (+https://github.com/lucamt08/gamer-room)'

/**
 * Les en-têtes des réponses envoyées à l'appli. « no-store » : l'appli ne les garde pas elle-même (elle a ses propres
 * mémoires, art-cache.json…). Sinon une mauvaise réponse restait un jour dans son cache de navigateur, même réparée ici.
 */
const TO_APP = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }

/** Une réponse d'erreur, rangée comme celles de SteamGridDB ({ success: false, errors: [...] }) : l'appli les lit pareil. */
function refuse(status, message) {
  return new Response(JSON.stringify({ success: false, errors: [message] }), { status, headers: TO_APP })
}

/** Le cache de Cloudflare, s'il marche ici (sinon on s'en passe : on redemande à chaque fois). */
async function fromCache(key) {
  try {
    return await caches.default.match(key)
  } catch {
    return undefined
  }
}

/** Une réponse de SteamGridDB est-elle utilisable ? Du JSON avec « success ». (Il en envoie parfois une VIDE.) */
function isUsable(text) {
  try {
    return typeof JSON.parse(text)?.success === 'boolean'
  } catch {
    return false
  }
}

/**
 * Demande à SteamGridDB avec NOTRE clé. Réponse vide ou illisible : on réessaie une fois, un peu plus tard.
 * Renvoie { status, text }, { keyRefused: true }, ou null (pas de réponse utilisable).
 */
async function askSteamGridDb(target, key) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    let answer
    try {
      answer = await fetch(target, { headers: { Authorization: `Bearer ${key}`, 'User-Agent': USER_AGENT } })
    } catch {
      answer = null
    }
    if (answer && (answer.status === 401 || answer.status === 403)) return { keyRefused: true, status: answer.status }
    const text = answer ? await answer.text() : ''
    if (answer && isUsable(text)) return { status: answer.status, text }
    // Noté dans le journal du serveur (« npx wrangler tail ») : on saura si ça arrive souvent
    console.warn(`Réponse inutilisable de SteamGridDB (essai ${attempt}, HTTP ${answer?.status ?? 'aucune'}, ${text.length} caractères)`)
    if (attempt === 1) await new Promise((resolve) => setTimeout(resolve, 800))
  }
  return null
}

export default {
  async fetch(request, env, ctx) {
    // 1. Seulement lire, seulement les adresses prévues, seulement les réglages prévus
    if (request.method !== 'GET') return refuse(405, 'Ce serveur ne fait que lire.')
    const url = new URL(request.url)
    if (!ALLOWED_PATHS.some((path) => path.test(url.pathname))) return refuse(404, 'Adresse inconnue.')
    for (const name of url.searchParams.keys()) {
      if (!ALLOWED_PARAMS.has(name)) return refuse(400, `Réglage refusé : ${name}`)
    }
    // (sans les espaces autour : une clé collée dans le terminal en emporte parfois)
    const key = (env.STEAMGRIDDB_KEY ?? '').trim()
    if (!key) return refuse(503, 'Serveur des jaquettes pas encore prêt : la clé manque.')

    // 2. Pas trop de demandes depuis la même adresse (compté à peu près : chaque centre de Cloudflare compte les siens)
    if (env.LIMITE) {
      const who = request.headers.get('CF-Connecting-IP') ?? 'inconnu'
      const { success } = await env.LIMITE.limit({ key: who })
      if (!success) return refuse(429, 'Trop de demandes d’un coup : réessaie dans une minute.')
    }

    // 3. Déjà demandé il y a peu ? On renvoie la réponse gardée, sans déranger SteamGridDB
    // (rangée sous une adresse qui porte la version : changer CACHE_VERSION fait tout oublier)
    const cacheKey = new Request(`${url.origin}/garde-v${CACHE_VERSION}${url.pathname}${url.search}`, { method: 'GET' })
    const kept = await fromCache(cacheKey)
    if (kept) return new Response(kept.body, { status: kept.status, headers: TO_APP })

    // 4. On demande à SteamGridDB, avec NOTRE clé
    const answer = await askSteamGridDb(SGDB + url.pathname + url.search, key)
    if (!answer) return refuse(502, 'SteamGridDB ne répond pas, ou envoie une réponse vide.')

    // Clé refusée : c'est NOTRE problème (clé changée ou bloquée), pas celui du joueur. Noté dans le journal de
    // Cloudflare (onglet « Logs » du Worker), jamais la clé elle-même.
    if (answer.keyRefused) {
      console.error(`Clé SteamGridDB refusée (HTTP ${answer.status}) : la changer avec « npx wrangler secret put STEAMGRIDDB_KEY ».`)
      return refuse(502, 'Le serveur des jaquettes a un problème de clé.')
    }

    // Bonne réponse (et seulement elle) : gardée un jour, en arrière-plan (la réponse part tout de suite)
    if (answer.status === 200) {
      const copy = new Response(answer.text, {
        headers: { 'Content-Type': TO_APP['Content-Type'], 'Cache-Control': `public, max-age=${KEEP_SECONDS}` }
      })
      ctx.waitUntil(caches.default.put(cacheKey, copy).catch(() => {}))
    }
    return new Response(answer.text, { status: answer.status, headers: TO_APP })
  }
}
