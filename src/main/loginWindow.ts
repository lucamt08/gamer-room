// pas-a-traduire: tout le fichier (les mots de Battle.net, pas les nôtres)
//
// Un magasin attend que le joueur se connecte : reconnaître cette fenêtre, pour la montrer TELLE QUELLE et sans tarder. Gamer Room ne
// touche jamais à un mot de passe : ni carte, ni question à sa place, et rien de ce qui est tapé n'est lu.
//
// Deux signes :
//  - une zone « mot de passe » dans la fenêtre (windowReader/) : Steam, Riot… ;
//  - son titre, chez Battle.net : sa fenêtre n'est jamais lue (pourquoi : loginTitles.ts). Il l'ouvre aussi un instant (~3 s) quand
//    il se connecte tout seul : on attend plus longtemps avant de la montrer.

import { isLoginTitle } from './loginTitles'
import { asksPassword } from './windowReader'

/** Ce qui dit que la fenêtre attend une connexion */
export type LoginSign = 'password' | 'title'

/** Les fenêtres à ce titre : depuis quand elles sont là, et la dernière fois qu'on les a vues */
const seen = new Map<bigint, { since: number; at: number }>()
/** Plus vue depuis ce temps : c'est une autre (Windows redonne les numéros des fenêtres fermées) (ms) */
const FORGET_MS = 3_000

/**
 * Cette fenêtre a ce titre, et on la voit sans interruption depuis combien de temps (ms) ? 0 : ce n'est pas elle. Le temps compte
 * d'une surveillance à l'autre : l'ouverture de Battle.net (battleNetLaunch.ts), puis le lancement du jeu (launchQuestions.ts).
 */
export function loginTitleAge(hwnd: bigint, title: string): number {
  if (!isLoginTitle(title)) return 0
  const now = Date.now()
  const last = seen.get(hwnd)
  const since = last && now - last.at < FORGET_MS ? last.since : now
  seen.set(hwnd, { since, at: now })
  return now - since
}

/** Cette fenêtre d'un magasin attend-elle que le joueur se connecte ? null : non. */
export async function senseLogin(hwnd: bigint, title: string, store: string | null): Promise<LoginSign | null> {
  if (isLoginTitle(title)) return 'title'
  return store !== 'Battle.net' && (await asksPassword(hwnd)) ? 'password' : null
}

/** Depuis combien de temps elle doit le demander pour la montrer (ms). `starting` : le magasin démarre, il se connecte souvent tout seul. */
export function loginWait(sign: LoginSign, starting: boolean): number {
  if (sign === 'title') return starting ? 4_500 : 2_200
  return starting ? 2_200 : 900
}
