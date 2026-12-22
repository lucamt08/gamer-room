// FERMER UN VRAI JEU qui ne veut pas se fermer (tournée des vrais jeux, voir tournee.mjs et blocage.mjs).
//
// « Quitter » du menu en jeu a déjà été essayé par le scénario. Ensuite, du plus doux au plus fort, en VÉRIFIANT à
// chaque fois que le jeu est vraiment parti (avant, un refus de Windows était pris pour « déjà fermé ») :
//  1. demande polie (comme un clic sur la croix) : le jeu peut encore enregistrer ;
//  2. fermeture forcée par Windows (un jeu figé, en pause ou qui dit « non » n'a pas le choix) ;
//  3. il revient (un programme à côté le relance) : on recommence, avec tout ce qui a démarré dans son dossier ;
//  4. toujours là (droits administrateur, protection) : sa fenêtre est rangée derrière, et c'est DIT. La tournée laisse
//     ce jeu de côté et continue avec les autres.
// Seulement les programmes du dossier du jeu, démarrés depuis `since` : jamais un jeu ouvert par le joueur avant, ni ce
// qu'un jeu aurait ouvert ailleurs (son navigateur…).

import { execFile } from 'node:child_process'

const POLITE_MS = 4_000
const FORCED_MS = 6_000
/** Un jeu relancé par un programme à côté : autant d'essais, et le calme attendu avant de le croire fermé */
const ROUNDS = 5
const QUIET_MS = 2_000

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export function isAlive(pid) {
  try {
    process.kill(pid, 0) // (le signal 0 ne fait rien : il dit seulement si le programme existe)
    return true
  } catch (error) {
    return error.code === 'EPERM'
  }
}

const run = (exe, args, options = {}) =>
  new Promise((resolve) => execFile(exe, args, { windowsHide: true, timeout: 30_000, ...options }, (error, out) => resolve({ ok: !error, out: String(out ?? '') })))

/** Les programmes du jeu démarrés depuis `since` : dans son dossier, ou à son nom si l'anti-triche cache leur chemin. */
export async function gamePrograms({ dossier, vrai }, since) {
  if (!dossier && !vrai) return []
  // (Les chemins passent par des variables d'environnement, jamais dans le texte de la commande : PowerShell prend
  //  aussi l'apostrophe « ’ » d'un nom de dossier pour un guillemet, et le jeu n'était pas fermé)
  const script =
    `$folder = $env:ROBOT_JEU_DOSSIER; $real = $env:ROBOT_JEU_VRAI; $since = [DateTimeOffset]::FromUnixTimeMilliseconds(${Math.round(since)}).LocalDateTime; $names = @(); ` +
    'if ($folder) { $names = @(Get-ChildItem -LiteralPath $folder -Filter *.exe -Recurse -Depth 4 -ErrorAction SilentlyContinue | ForEach-Object { $_.Name }) }; ' +
    'Get-CimInstance Win32_Process | Where-Object { $_.CreationDate -ge $since -and (' +
    "($folder -and $_.ExecutablePath -and $_.ExecutablePath.StartsWith($folder.TrimEnd('\\') + '\\', 'OrdinalIgnoreCase')) -or " +
    '($real -and $_.ExecutablePath -eq $real) -or (-not $_.ExecutablePath -and $names -contains $_.Name)) } | ForEach-Object { "$($_.ProcessId);$($_.Name)" }'
  const { out } = await run('powershell', ['-NoProfile', '-Command', script], { env: { ...process.env, ROBOT_JEU_DOSSIER: dossier ?? '', ROBOT_JEU_VRAI: vrai ?? '' } })
  return out.split(/\r?\n/).map((line) => line.trim().split(';')).filter((p) => p.length === 2).map(([pid, name]) => ({ pid: Number(pid), name }))
}

/** Attend que ces programmes soient partis. Renvoie ceux qui restent. */
async function waitGone(programs, ms) {
  const start = Date.now()
  let left = programs.filter((p) => isAlive(p.pid))
  while (left.length && Date.now() - start < ms) {
    await sleep(150)
    left = left.filter((p) => isAlive(p.pid))
  }
  return left
}

/**
 * Ferme le jeu, quoi qu'il fasse. `polite` : lui laisser d'abord une chance (non pour l'arrêt d'urgence). Renvoie :
 *  - ferme : les programmes fermés ; force : dont ceux qu'il a fallu forcer ;
 *  - restent : ceux que Windows refuse de fermer (rangés derrière).
 */
export async function closeGame({ tool, game, since, polite = true }) {
  const result = { ferme: [], force: [], restent: [] }
  const refused = new Map()
  for (let round = 0; round < ROUNDS; round++) {
    const found = (await gamePrograms(game, since)).filter((p) => !refused.has(p.pid))
    if (!found.length) {
      if (!result.ferme.length) break
      await sleep(QUIET_MS) // (un programme à côté le relance peut-être)
      if (!(await gamePrograms(game, since)).some((p) => !refused.has(p.pid))) break
      continue
    }
    let left = found
    if (polite && round === 0) {
      await Promise.all(found.map((p) => run('taskkill', ['/PID', String(p.pid)])))
      left = await waitGone(found, POLITE_MS)
    }
    if (left.length) {
      // (Tous dans la même commande : fermé seul, le gardien d'un jeu a le temps de le relancer)
      await run('taskkill', ['/F', ...left.flatMap((p) => ['/PID', String(p.pid)])])
      const still = await waitGone(left, FORCED_MS)
      for (const p of still) refused.set(p.pid, p)
      result.force.push(...left.filter((p) => !still.includes(p)).map((p) => p.name))
    }
    result.ferme.push(...found.filter((p) => !refused.has(p.pid)).map((p) => p.name))
  }
  // (Un jeu met parfois longtemps à disparaître : ceux qui ont fini par partir ne comptent pas. Ceux qui sont revenus
  //  à chaque fois, si)
  const back = result.ferme.length || refused.size ? await gamePrograms(game, since) : []
  result.restent = back.filter((p) => isAlive(p.pid))
  for (const p of result.restent) await run(tool, ['--ranger', String(p.pid)])
  return result
}

/** Le résultat en une phrase (null : il n'y avait rien à fermer). */
export function describeClosing({ ferme, force, restent }) {
  const list = (names) => [...new Set(names)].join(', ')
  const parts = []
  const stays = restent.map((p) => p.name)
  const forced = force.filter((name) => !stays.includes(name))
  const soft = ferme.filter((name) => !force.includes(name) && !stays.includes(name))
  if (soft.length) parts.push(`${list(soft)} fermé`)
  if (forced.length) parts.push(`${list(forced)} fermé de force`)
  if (restent.length) parts.push(`${list(stays)} REFUSE de se fermer, rangé derrière`)
  return parts.length ? parts.join(', ') : null
}
