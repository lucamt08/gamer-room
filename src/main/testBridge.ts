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
// Pour le panneau du HUB avec un faux launcher (fenêtre appelée, launcher qui redémarre…) :
//   POST /mails    { url, exe, args } → « Mes mails » : `url` = la messagerie réglée ('' = pas choisie) ; `exe` + `args` =
//                                  le programme ouvert À LA PLACE du vrai navigateur (jamais la vraie boîte du joueur) ;
//                                  { reel: true } remet le vrai navigateur (avec une `url` d'essai, jamais une boîte mail)
//   POST /clavier  { ouvrir } / { touche } / { fermer } → le clavier virtuel de la manette dans le panneau
//                                  (le robot n'a pas de manette : il fait comme si on avait appuyé)
//   POST /gyro     { droite, haut } → comme si la manette PlayStation avait tourné de ces degrés (pointeur du clavier
//                                  virtuel du hub, input/useGyroPointer.ts ; seulement s'il est ouvert)
//   POST /clips    { filmer } / { geler } / { reprendre } / { enregistrer: "nom du jeu" } → les clips sans vrai jeu :
//                                  filme l'écran principal, gèle comme à l'ouverture du menu en jeu, enregistre
//   POST /panneau  { titre, exe, args, reste } → ouvre le panneau sur ce programme, comme le menu « Musique »
//                                  (`reste` : le panneau attend la fenêtre suivante, comme pour une installation)

import { createServer } from 'node:http'
import { bringHubToFront, getHub, isHubFullscreen } from './hub'
import { getCurtainWindow, isCurtainCovering } from './curtain'
import { isOverlayOpen, isOverlayReadyForChoice } from './gameOverlay'
import { spawn } from 'node:child_process'
import { dirname } from 'node:path'
import { describePanel, getPanelTarget, isPanelOpen, openAppPanel } from './launcherEmbed'
import { sendMotionForTests } from './padRelay'
import { closePanelKeyboard, describePanelKeyboard, openPanelKeyboard, testPanelKeyboard } from './panelKeyboard'
import { openPanelMail, setMailOpenerForTests } from './panelMail'
import { getSettings, saveSettings } from './settings'
import { getPlayingGame, isGameRunning } from './gameLauncher'
import { clipStatus, freezeClips, resumeClips, saveClip, startClipsForTests } from './clips/clips'
import { clipAdded } from './carnet/carnet'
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
    menuPret: isOverlayReadyForChoice(), // (dessiné et prêt à recevoir un choix)
    panneau: { hub: isPanelOpen('hub'), rideau: isPanelOpen('curtain'), ...describePanel() },
    clavier: describePanelKeyboard()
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
      if (request.method === 'POST' && request.url === '/mails') {
        let body = ''
        request.on('data', (chunk) => (body += chunk))
        request.on('end', () => {
          try {
            const { url, exe, args, reel, ouvrir } = JSON.parse(body) as {
              url?: string
              exe?: string
              args?: string[]
              reel?: boolean
              ouvrir?: boolean
            }
            if (url !== undefined) saveSettings({ mailUrl: url })
            if (reel) setMailOpenerForTests(null) // (le vrai navigateur du joueur, pour « mes-mails-navigateur-reel »)
            if (exe) {
              setMailOpenerForTests(() => {
                spawn(exe, args ?? [], { cwd: dirname(exe), detached: true, stdio: 'ignore' }).unref()
              })
            }
            // (comme le bouton Menu de la manette : la fenêtre du launcher garde la main, pas le hub)
            if (ouvrir) openPanelMail()
            reply(200, { ok: true, messagerie: getSettings().mailUrl })
          } catch (error) {
            reply(500, { erreur: String(error) })
          }
        })
        return
      }
      if (request.method === 'POST' && request.url === '/clips') {
        let body = ''
        request.on('data', (chunk) => (body += chunk))
        request.on('end', () => {
          void (async () => {
            try {
              const order = JSON.parse(body) as { filmer?: boolean; geler?: boolean; reprendre?: boolean; enregistrer?: string }
              if (order.filmer) startClipsForTests()
              if (order.geler) freezeClips()
              if (order.reprendre) resumeClips()
              let clip: unknown = null
              if (order.enregistrer) {
                const saved = await saveClip({ name: order.enregistrer })
                if (saved) clipAdded()
                clip = saved ? { ...saved.clip, secondes: saved.seconds } : null
              }
              reply(200, { ok: true, etat: clipStatus(), clip })
            } catch (error) {
              reply(500, { erreur: String(error) })
            }
          })()
        })
        return
      }
      if (request.method === 'POST' && request.url === '/gyro') {
        let body = ''
        request.on('data', (chunk) => (body += chunk))
        request.on('end', () => {
          try {
            const { droite, haut } = JSON.parse(body) as { droite?: number; haut?: number }
            const right = Number(droite) || 0
            const up = Number(haut) || 0
            reply(200, { ok: true, fenetres: sendMotionForTests({ right, up }) })
          } catch (error) {
            reply(500, { erreur: String(error) })
          }
        })
        return
      }
      if (request.method === 'POST' && request.url === '/clavier') {
        let body = ''
        request.on('data', (chunk) => (body += chunk))
        request.on('end', () => {
          try {
            const { ouvrir, touche, fermer } = JSON.parse(body) as { ouvrir?: boolean; touche?: string; fermer?: boolean }
            const target = getPanelTarget()
            if (ouvrir) {
              if (!target) return reply(200, { ok: false, erreur: 'aucune fenêtre pilotable dans le panneau' })
              openPanelKeyboard(target.hwnd, target.store, null)
            }
            if (fermer) closePanelKeyboard()
            reply(200, { ok: touche === undefined ? true : testPanelKeyboard(touche) })
          } catch (error) {
            reply(500, { erreur: String(error) })
          }
        })
        return
      }
      if (request.method === 'POST' && request.url === '/panneau') {
        let body = ''
        request.on('data', (chunk) => (body += chunk))
        request.on('end', () => {
          try {
            const { titre, exe, args, reste } = JSON.parse(body) as { titre: string; exe: string; args: string[]; reste?: boolean }
            void openAppPanel(
              titre,
              (path) => samePath(path, exe),
              async () => {
                spawn(exe, args, { cwd: dirname(exe), detached: true, stdio: 'ignore' }).unref()
              },
              { staysOpen: reste === true }
            )
            reply(200, { ok: true })
          } catch (error) {
            reply(500, { erreur: String(error) })
          }
        })
        return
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
