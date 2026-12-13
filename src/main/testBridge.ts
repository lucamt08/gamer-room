// Prise de test : une petite porte par laquelle le robot testeur (docs/robot-testeur.md) interroge et pilote
// le processus principal de Gamer Room pendant ses essais.
//
// Pourquoi : le robot pilote l'interface par le port de débogage de Chromium (clavier, clics), mais ce port ne
// voit pas le processus principal. Or deux choses s'y passent : l'état des fenêtres (hub caché ? rideau levé ?)
// et le bouton Xbox / PS de la manette (impossible à imiter sans vraie manette).
//
// Activée SEULEMENT si la variable d'environnement GAMER_ROOM_TEST_PORT donne un port : jamais chez un joueur.
// Elle n'écoute que ce PC (127.0.0.1) et ne sait faire que ce qui est listé ici.
//
//   GET  /etat          → l'état des fenêtres et du lancement (JSON)
//   POST /bouton-court  → comme un appui court sur le bouton Xbox / PS
//   POST /bouton-long   → comme un appui long
//   POST /hub-devant    → le hub repasse devant les autres fenêtres (le robot vient d'ouvrir son fond témoin)
// Pour les essais avec de VRAIS jeux (Steam, Epic… voir scripts/robot/vrais-jeux.mjs) :
//   GET  /programmes/<id du jeu> → les programmes de ce jeu qui tournent (ceux de son dossier, ou son vrai .exe)
//   POST /oublier/<id du jeu>    → oublie le vrai .exe appris et « sauter le launcher » : le prochain lancement
//                                  se passe comme le tout premier (launcher de l'éditeur compris)

import { createServer } from 'node:http'
import { bringHubToFront, getHub, isHubFullscreen } from './hub'
import { getCurtainWindow, isCurtainCovering } from './curtain'
import { isOverlayOpen } from './gameOverlay'
import { describePanel, isPanelOpen } from './launcherEmbed'
import { getPlayingGame, isGameRunning } from './gameLauncher'
import { getGame, updateGame } from './library'
import { isInside, samePath } from './launchLearning'
import * as wm from './windowManager'

interface GuideHandlers {
  onShortPress: () => void
  onLongPress: () => void
}

/** L'état que le robot vérifie après chaque étape. */
function readState(): Record<string, unknown> {
  const hub = getHub()
  const curtain = getCurtainWindow()
  const playing = getPlayingGame()
  return {
    lancement: isGameRunning(), // un jeu est en cours (lancement compris)
    enJeu: !!playing, // la fenêtre du jeu a été trouvée
    jeu: playing?.game.name ?? null,
    hub: hub
      ? {
          visible: hub.isVisible(),
          aLaMain: hub.isFocused(),
          reduit: hub.isMinimized(),
          pleinEcran: isHubFullscreen(hub),
          opacite: hub.getOpacity()
        }
      : null,
    rideau: { visible: !!curtain, couvre: isCurtainCovering(), opacite: curtain?.getOpacity() ?? 0 },
    menuEnJeu: isOverlayOpen(),
    panneau: { hub: isPanelOpen('hub'), rideau: isPanelOpen('curtain'), ...describePanel() }
  }
}

/** Les programmes d'un jeu qui tournent en ce moment : ceux de son dossier, ou son vrai .exe. */
function gameProcesses(gameId: string): { pid: number; nom: string; chemin: string; demarre: number | null }[] {
  const game = getGame(gameId)
  if (!game) throw new Error('Jeu introuvable.')
  const found: { pid: number; nom: string; chemin: string; demarre: number | null }[] = []
  for (const info of wm.snapshotProcesses().values()) {
    const path = wm.getProcessPath(info.pid)
    if (!path) continue
    const mine = samePath(path, game.realExePath) || (!!game.gameFolder && isInside(path, game.gameFolder))
    if (mine) found.push({ pid: info.pid, nom: info.exeName, chemin: path, demarre: wm.getProcessStartTime(info.pid) })
  }
  return found
}

/** Ouvre la prise de test si GAMER_ROOM_TEST_PORT est donné (sinon ne fait rien). */
export function startTestBridge(guide: GuideHandlers): void {
  const port = Number(process.env['GAMER_ROOM_TEST_PORT'])
  if (!port) return
  const server = createServer((request, response) => {
    const reply = (code: number, body: unknown): void => {
      response.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' })
      response.end(JSON.stringify(body))
    }
    try {
      if (request.method === 'GET' && request.url === '/etat') return reply(200, readState())
      if (request.method === 'POST' && request.url === '/bouton-court') {
        guide.onShortPress()
        return reply(200, { ok: true })
      }
      if (request.method === 'POST' && request.url === '/bouton-long') {
        guide.onLongPress()
        return reply(200, { ok: true })
      }
      if (request.method === 'POST' && request.url === '/hub-devant') {
        bringHubToFront()
        return reply(200, { ok: true })
      }
      const [, action, id] = decodeURIComponent(request.url ?? '').split('/')
      if (request.method === 'GET' && action === 'programmes' && id) return reply(200, gameProcesses(id))
      if (request.method === 'POST' && action === 'oublier' && id) {
        const game = updateGame(id, { realExePath: null, skipLauncher: undefined })
        console.log(`[test] "${game.name}" : vrai .exe oublié, le prochain lancement sera comme le premier`)
        return reply(200, { ok: true })
      }
      reply(404, { erreur: 'inconnu' })
    } catch (error) {
      reply(500, { erreur: String(error) })
    }
  })
  server.on('error', (error) => console.warn('[test] Prise de test indisponible :', error.message))
  server.listen(port, '127.0.0.1', () => console.log(`[test] Prise de test ouverte sur le port ${port}`))
}
