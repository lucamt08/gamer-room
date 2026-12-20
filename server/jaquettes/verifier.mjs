// Vérifie le serveur des jaquettes (src/index.js) SANS Cloudflare ni vraie clé : on remplace « fetch », le cache et la
// limite par de faux, puis on regarde ce qu'il répond dans chaque situation (demande normale, cache, demandes refusées,
// clé refusée, réponse vide de SteamGridDB…). À lancer après chaque changement du serveur, avant « npx wrangler deploy » :
//   node server/jaquettes/verifier.mjs
import assert from 'node:assert/strict'

const store = new Map()
globalThis.caches = {
  default: {
    match: async (req) => store.get(req.url)?.clone(),
    put: async (req, res) => void store.set(req.url, res)
  }
}
let calls = []
const good = () => new Response(JSON.stringify({ success: true, data: [{ id: 1 }] }), { status: 200 })
let answers = [] // réponses à donner dans l'ordre ; vide = bonne réponse
globalThis.fetch = async (url, init) => {
  calls.push({ url, auth: init?.headers?.Authorization })
  const next = answers.shift()
  if (next === 'panne') throw new Error('réseau')
  return next ? next() : good()
}
const { default: worker } = await import(new URL('./src/index.js', import.meta.url).href)

const pending = []
const ctx = { waitUntil: (p) => pending.push(p) }
let allow = true
const env = { STEAMGRIDDB_KEY: '  cle-de-test \n', LIMITE: { limit: async () => ({ success: allow }) } }
const ask = async (path, opts = {}, e = env) => {
  const res = await worker.fetch(new Request('https://essai.workers.dev' + path, opts), e, ctx)
  await Promise.all(pending.splice(0))
  return res
}
const storedFor = (path) => [...store.keys()].filter((k) => k.endsWith(path))
const ok = (name) => console.log('OK  ', name)
const empty = () => new Response('', { status: 200 })

// 1. Lecture prévue : transmise avec la clé (sans espaces), à la bonne adresse ; l'appli ne garde pas la réponse
calls = []
let r = await ask('/api/v2/grids/game/123?dimensions=600x900&types=static')
assert.equal(r.status, 200)
assert.equal(calls.length, 1)
assert.equal(calls[0].url, 'https://www.steamgriddb.com/api/v2/grids/game/123?dimensions=600x900&types=static')
assert.equal(calls[0].auth, 'Bearer cle-de-test')
assert.equal(r.headers.get('Cache-Control'), 'no-store')
assert.deepEqual((await r.json()).data, [{ id: 1 }])
const stored = storedFor('/api/v2/grids/game/123?dimensions=600x900&types=static')
assert.equal(stored.length, 1)
assert.match(stored[0], /\/garde-v\d+\//)
assert.match(store.get(stored[0]).headers.get('Cache-Control'), /max-age=86400/)
ok('jaquettes transmises avec la clé, gardées ici un jour, pas dans l’appli')

// 2. Même demande : servie par le cache, SteamGridDB pas redérangé, toujours « no-store » pour l'appli
calls = []
r = await ask('/api/v2/grids/game/123?dimensions=600x900&types=static')
assert.equal(r.status, 200)
assert.equal(calls.length, 0)
assert.equal(r.headers.get('Cache-Control'), 'no-store')
assert.deepEqual((await r.json()).data, [{ id: 1 }])
ok('2e demande servie par le cache')

// 3. Recherche par nom (avec espace encodé) et par numéro Steam
calls = []
await ask('/api/v2/search/autocomplete/Elden%20Ring')
await ask('/api/v2/games/steam/1245620')
await ask('/api/v2/heroes/game/5?types=animated')
await ask('/api/v2/logos/game/5?types=static')
assert.deepEqual(calls.map((c) => c.url.replace('https://www.steamgriddb.com', '')), [
  '/api/v2/search/autocomplete/Elden%20Ring',
  '/api/v2/games/steam/1245620',
  '/api/v2/heroes/game/5?types=animated',
  '/api/v2/logos/game/5?types=static'
])
ok('recherche, numéro Steam, images de fond et logos transmis')

// 4. Tout le reste est refusé, sans rien demander à SteamGridDB
calls = []
assert.equal((await ask('/api/v2/grids/game/1', { method: 'POST' })).status, 405)
assert.equal((await ask('/api/v2/grids')).status, 404)
assert.equal((await ask('/api/v2/grids/game/abc')).status, 404)
assert.equal((await ask('/api/v2/games/id/5')).status, 404)
assert.equal((await ask('/api/v2/grids/game/1/../../delete')).status, 404)
assert.equal((await ask('/garde-v2/api/v2/grids/game/123')).status, 404)
assert.equal((await ask('/')).status, 404)
assert.equal((await ask('/api/v2/grids/game/1?nsfw=true')).status, 400)
assert.equal(calls.length, 0)
assert.equal((await (await ask('/api/v2/grids')).json()).success, false)
ok('écriture, autres adresses et autres réglages refusés')

// 5. Pas de clé configurée → 503 ; trop de demandes → 429
assert.equal((await ask('/api/v2/grids/game/9', {}, { ...env, STEAMGRIDDB_KEY: '  ' })).status, 503)
allow = false
assert.equal((await ask('/api/v2/grids/game/9')).status, 429)
allow = true
ok('clé manquante (503) et limite dépassée (429)')

// 6. Notre clé refusée par SteamGridDB → 502, rien gardé
answers = [() => new Response('{"success":false}', { status: 401 })]
r = await ask('/api/v2/grids/game/77')
assert.equal(r.status, 502)
assert.equal(storedFor('/game/77').length, 0)
ok('clé refusée → 502, rien gardé')

// 7. Jeu inconnu (404 de SteamGridDB) : transmis tel quel, pas gardé
answers = [() => new Response('{"success":false,"errors":["Game not found"]}', { status: 404 })]
r = await ask('/api/v2/games/steam/999999')
assert.equal(r.status, 404)
assert.equal(storedFor('/steam/999999').length, 0)
ok('jeu inconnu → 404 transmis, pas gardé')

// 8. Réponse VIDE une fois : on réessaie, et la 2e (bonne) est transmise et gardée
calls = []
answers = [empty]
r = await ask('/api/v2/search/autocomplete/Hearthstone')
assert.equal(calls.length, 2)
assert.equal(r.status, 200)
assert.deepEqual((await r.json()).data, [{ id: 1 }])
assert.equal(storedFor('/autocomplete/Hearthstone').length, 1)
ok('réponse vide → on réessaie, la bonne passe')

// 9. Réponse vide deux fois (ou panne) : 502, et RIEN de gardé
calls = []
answers = [empty, empty]
r = await ask('/api/v2/search/autocomplete/Overwatch')
assert.equal(calls.length, 2)
assert.equal(r.status, 502)
assert.equal(storedFor('/autocomplete/Overwatch').length, 0)
answers = ['panne', 'panne']
assert.equal((await ask('/api/v2/grids/game/78')).status, 502)
assert.equal(storedFor('/game/78').length, 0)
ok('réponse vide deux fois ou SteamGridDB injoignable → 502, rien gardé')

console.log('\nTout est bon.')
