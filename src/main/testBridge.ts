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
//   GET  /elements → où cliquer dans la fenêtre montrée dans le panneau (fenêtre classique de Windows : ses boutons, ses cases et
//                                  ses listes ; des places seulement, jamais ce qui y est écrit)
//   GET  /fenetres[/<id du jeu>] → les fenêtres des launchers (magasins, éditeurs, anti-triche) et du jeu, montrées
//                                  ou cachées derrière Gamer Room : ce qu'un magasin ouvre en démarrant (la tournée,
//                                  scripts/robot/tournee.mjs). Jamais les fenêtres des autres programmes du PC.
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
//   POST /masque/photo, /masque/fini → le masque du panneau apparaît sur les photos de l'écran (jamais, d'habitude)
//   POST /telechargements { liste, fini, aller, annonce } → imite des téléchargements (`liste` : downloads/storeDownload.ts ;
//                                  null = les vrais), sans rien télécharger ; `fini` : ce jeu devient « installé » ; `aller` :
//                                  le hub va sur ce jeu ; `annonce` : sa notification, sans donner la main au hub
//   POST /panneau  { titre, exe, args, reste, seul } → ouvre le panneau sur ce programme, comme le menu « Musique »
//                                  (`reste` : le panneau attend la fenêtre suivante, comme pour une installation ; `seul` : il
//                                  n'emprunte jamais une fenêtre d'un autre programme, comme le navigateur du joueur)

import { app } from 'electron'
import { createServer } from 'node:http'
import { IPC } from '@shared/ipc'
import { bringHubToFront, getHub, isHubFullscreen, sendToHub } from './hub'
import { noteGameUpdated, simulateDownloads } from './downloads/downloads'
import type { StoreDownload } from './downloads/storeDownload'
import { getCurtainWindow, isCurtainCovering } from './curtain'
import { isOverlayOpen, isOverlayReadyForChoice } from './gameOverlay'
import { watchMenuSmoothness } from './testSmoothness'
import { spawn } from 'node:child_process'
import { dirname } from 'node:path'
import { describePanel, getPanelTarget, isPanelOpen, openAppPanel } from './launcherEmbed'
import { showMaskOnPhotos } from './panelMask'
import { openPanelList } from './panelPopups'
import { sendMotionForTests } from './padRelay'
import { closePanelKeyboard, describePanelKeyboard, openPanelKeyboard, testPanelKeyboard } from './panelKeyboard'
import { openPanelMail, setMailOpenerForTests } from './panelMail'
import { getSettings } from './settings'
import { saveAndTell } from './toWindows'
import { getPlayingGame, isGameRunning } from './gameLauncher'
import { clipStatus, freezeClips, resumeClips, saveClip, startClipsForTests } from './clips/clips'
import { clipAdded } from './carnet/carnet'
import { getGame, updateGame } from './library'
import { isInside, samePath } from './launchLearning'
import type { Game } from '@shared/types'
import { isAntiCheatExe, isKnownLauncherExe } from './knownLaunchers'
import { basename } from 'node:path'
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
    pid: process.pid, // (si Gamer Room se fige, le robot enquête sur ce programme : scripts/robot/blocage.mjs)
    lancement: isGameRunning(), // un jeu est en cours (lancement compris)
    enJeu: !!playing, // la fenêtre du jeu a été trouvée
    jeu: playing?.game.name ?? null,
    hub: hub
      ? {
          visible: hub.isVisible(),
          // (isFocused seul ne suffit pas : il répond « oui » quand Windows a refusé de passer le hub devant la fenêtre
          // d'un programme « administrateur », Flawless Widescreen par exemple)
          aLaMain: hub.isFocused() && wm.getForegroundWindow() === wm.hwndFromBuffer(hub.getNativeWindowHandle()),
          reduit: hub.isMinimized(),
          pleinEcran: isHubFullscreen(hub),
          opacite: hub.getOpacity()
        }
      : null,
    rideau: { visible: !!curtain, couvre: isCurtainCovering(), opacite: curtain?.getOpacity() ?? 0 },
    menuEnJeu: isOverlayOpen(),
    menuPret: isOverlayReadyForChoice(), // (dessiné et prêt à recevoir un choix)
    panneau: { hub: isPanelOpen('hub'), rideau: isPanelOpen('curtain'), ...describePanel(), liste: !!openPanelList() }, // (une liste y est ouverte)
    clavier: describePanelKeyboard()
  }
}

/**
 * Où est ce jeu : son dossier et son vrai .exe. Un jeu du PC (« + Ajouter un jeu ») n'a souvent que son .exe : son
 * dossier est alors celui du .exe, sauf un endroit où l'on range de tout (Bureau, Téléchargements, racine d'un disque).
 */
function gamePlace(game: Game): { dossier: string | null; vrai: string | null } {
  const byStore = game.launchKind === 'store' || game.launchKind === 'steam' // (exePath = le magasin, jamais le jeu)
  const vrai = game.realExePath ?? (byStore ? null : game.exePath)
  if (game.gameFolder || byStore) return { dossier: game.gameFolder ?? null, vrai }
  const folder = dirname(game.exePath)
  const shared = [app.getPath('desktop'), app.getPath('downloads'), app.getPath('documents'), app.getPath('home')]
  const tooWide = dirname(folder) === folder || shared.some((path) => samePath(path, folder))
  return { dossier: tooWide ? null : folder, vrai }
}

/** Les programmes d'un jeu qui tournent en ce moment : ceux de son dossier, ou son vrai .exe. */
function gameProcesses(gameId: string): { pid: number; nom: string; chemin: string; demarre: number | null }[] {
  const game = getGame(gameId)
  if (!game) throw new Error('Jeu introuvable.') // pas-a-traduire
  const { dossier, vrai } = gamePlace(game)
  const found: { pid: number; nom: string; chemin: string; demarre: number | null }[] = []
  for (const info of wm.snapshotProcesses().values()) {
    const path = wm.getProcessPath(info.pid)
    if (!path) continue
    const mine = samePath(path, vrai) || (!!dossier && isInside(path, dossier))
    if (mine) found.push({ pid: info.pid, nom: info.exeName, chemin: path, demarre: wm.getProcessStartTime(info.pid) })
  }
  return found
}

/**
 * Les fenêtres affichées des launchers (Steam, Epic, éditeurs, anti-triche…) et, si `gameId` est donné, des
 * programmes du jeu. `devant` : au-dessus de toutes les fenêtres de Gamer Room (hub, rideau) dans la pile de
 * Windows, donc visible ; `jeu` : un programme du jeu. Seulement ces programmes-là : jamais le titre d'une autre
 * fenêtre du PC.
 */
function launcherWindows(
  gameId?: string
): { hwnd: string; exe: string; titre: string; taille: number[]; devant: boolean; jeu: boolean }[] {
  const game = gameId ? getGame(gameId) : null
  const place = game ? gamePlace(game) : null
  const order = wm.listAllWindowHandles().map((h) => BigInt(h))
  // (La plus haute des fenêtres de Gamer Room à l'écran : ce qui est au-dessus d'elle se voit)
  const ours = [getHub(), getCurtainWindow()]
    .filter((w): w is NonNullable<typeof w> => !!w && !w.isDestroyed() && w.isVisible())
    .map((w) => order.indexOf(BigInt(wm.hwndFromBuffer(w.getNativeWindowHandle()))))
    .filter((i) => i >= 0)
  const topOfOurs = ours.length ? Math.min(...ours) : Infinity
  const found: { hwnd: string; exe: string; titre: string; taille: number[]; devant: boolean; jeu: boolean }[] = []
  for (const w of wm.listAppWindows(true)) {
    if (w.pid === process.pid) continue
    const path = wm.getProcessPath(w.pid)
    if (!path) continue
    const ofGame = !!place && (samePath(path, place.vrai) || (!!place.dossier && isInside(path, place.dossier)))
    if (!ofGame && !isKnownLauncherExe(path) && !isAntiCheatExe(path)) continue
    found.push({
      hwnd: String(w.hwnd),
      exe: basename(path),
      titre: w.title,
      taille: [w.rect.right - w.rect.left, w.rect.bottom - w.rect.top],
      devant: order.indexOf(BigInt(w.hwnd)) < topOfOurs,
      jeu: ofGame
    })
  }
  return found
}

/** Ouvre la prise de test si GAMER_ROOM_TEST_PORT est donné (sinon ne fait rien). */
export function startTestBridge(guide: GuideHandlers): void {
  const port = Number(process.env['GAMER_ROOM_TEST_PORT'])
  if (!port) return
  watchMenuSmoothness()
  const server = createServer((request, response) => {
    const reply = (code: number, body: unknown): void => {
      response.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' })
      response.end(JSON.stringify(body))
    }
    try {
      if (request.method === 'GET' && request.url === '/etat') return reply(200, readState())
      if (request.method === 'POST' && request.url === '/quitter') {
        // (la tournée autonome ferme Gamer Room proprement : barre des tâches remise, réglages enregistrés)
        reply(200, { ok: true })
        setTimeout(() => app.quit(), 100)
        return
      }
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
            if (url !== undefined) saveAndTell({ mailUrl: url })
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
      if (request.method === 'POST' && request.url === '/telechargements') {
        let body = ''
        request.on('data', (chunk) => (body += chunk))
        request.on('end', () => {
          try {
            const { liste, fini, aller, annonce } = JSON.parse(body) as {
              liste?: StoreDownload[] | null
              fini?: string
              aller?: string
              annonce?: string
            }
            if (aller) sendToHub(IPC.goToGame, aller)
            // (la notification du hub, sans lui donner la main)
            if (annonce) sendToHub(IPC.gameReady, { game: getGame(annonce), update: false })
            if (fini && getGame(fini)) {
              const game = updateGame(fini, { installed: true })
              sendToHub(IPC.gameUpdated, game)
              noteGameUpdated(game)
            }
            if (liste !== undefined) simulateDownloads(liste)
            reply(200, { ok: true })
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
              if (!target) return reply(200, { ok: false, erreur: 'aucune fenêtre pilotable dans le panneau' }) // pas-a-traduire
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
            type Ask = { titre: string; exe: string; args: string[]; reste?: boolean; seul?: boolean }
            const { titre, exe, args, reste, seul } = JSON.parse(body) as Ask
            void openAppPanel(
              titre,
              (path) => samePath(path, exe),
              async () => {
                spawn(exe, args, { cwd: dirname(exe), detached: true, stdio: 'ignore' }).unref()
              },
              { staysOpen: reste === true, noSummons: seul === true }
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
      if (request.method === 'GET' && action === 'dossier' && id) {
        const game = getGame(id) // (où est le jeu : pour le fermer si Gamer Room se fige)
        return reply(200, game ? gamePlace(game) : { dossier: null, vrai: null })
      }
      if (request.method === 'POST' && action === 'masque') {
        showMaskOnPhotos(id === 'photo')
        return reply(200, { ok: true })
      }
      if (request.method === 'GET' && action === 'fenetres') return reply(200, launcherWindows(id || undefined))
      if (request.method === 'GET' && action === 'elements') {
        const target = getPanelTarget()
        return reply(200, target ? wm.listNativeControls(target.hwnd).map((c) => ({ ...c.aim, liste: c.list })) : [])
      }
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
