// Volume de la MUSIQUE (menu « Musique et vocal »), à part du volume général de Windows :
//   - un curseur « Musique » (0 à 100 %, retenu dans music.json) ;
//   - une seule baisse automatique, douce : pendant une bande-annonce avec du son sur la fiche d'un jeu (TRAILER_LEVEL).
//     Partout ailleurs (hub, jeu, panneau), la musique est au niveau du curseur : PAS de baisse dans le hub (choix
//     d'Isaac, 17/12/2026 : « je règle moi-même avec le curseur » ; elle y était à 55 %, trop basse à côté du reste).
//     Le volume glisse vers sa cible (fondu) : plus vite en descendant (DOWN_MS) qu'en remontant (UP_MS).
//
// Ce qui est réglé : les applis de musique (Spotify, Deezer, Apple Music… : leur volume dans le « Mélangeur de
// volume » de Windows, audioDevices.ts), Spotify et Apple Music sur le web (le navigateur À PART que Gamer Room
// démarre pour eux, webPlayers.ts : jamais le navigateur du joueur), la radio (radio.ts) et YouTube Music (ytMusic.ts). Jamais Discord, le
// jeu ni le reste de Windows. Le volume d'avant de chaque appli est remis quand Gamer Room se ferme.

import { readJson, writeJson } from './jsonStore'
import { getHub } from './hub'
import { isPanelOpen } from './launcherEmbed'
import { restoreProgramVolumes, setProgramVolumes } from './audioDevices'
import { isMusicExe } from './mediaApps'
import { setRadioVolume } from './radio'
import { reapplyYtMusicVolume, setYtMusicVolume } from './ytMusic'
import { webPlayerPids } from './webPlayers'
import * as wm from './windowManager'

/** Musique pendant une bande-annonce avec du son (fraction du curseur Musique). */
const TRAILER_LEVEL = 0.12
/** Durée d'un fondu complet (ms) : la musique s'efface vite devant un son, et revient doucement. */
const DOWN_MS = 700
const UP_MS = 1800
/** Pas du fondu (ms) */
const STEP_MS = 40
/** Sans fondu en cours : on regarde la situation (hub, panneau…) et on réapplique (nouvelle appli…) à ce rythme */
const IDLE_MS = 500
const REAPPLY_MS = 2500

const FILE = 'music.json'

/** Curseur Musique (0 à 1) */
let userLevel = 0.8
/** Bande-annonce avec du son en ce moment (envoyé par la fiche du jeu, GameDetails.tsx) */
let trailerAudible = false
/** Volume appliqué en ce moment (0 à 1, curseur compris) */
let current = -1
let timer: NodeJS.Timeout | null = null
let lastApply = 0

/** Où devrait être le volume, d'après la situation. */
function target(): number {
  const hub = getHub()
  const hubShown = !!hub && !hub.isDestroyed() && hub.isVisible() && !hub.isMinimized()
  // Bande-annonce qui fait du son, sur la fiche d'un jeu (pas quand une appli est ouverte dans le panneau : on y
  // choisit sa musique, on veut l'entendre)
  const duck = hubShown && !isPanelOpen('hub') && trailerAudible ? TRAILER_LEVEL : 1
  return userLevel * duck
}

/** Les programmes de musique (photo des processus gardée quelques secondes) ; `own` : ceux du navigateur à part de
 * Gamer Room (musique sur le web), dont le volume est tout à nous (audioDevices.ts). */
let musicPids: { at: number; pids: Set<number>; own: Set<number> } | null = null
function currentMusicPids(): { pids: Set<number>; own: Set<number> } {
  if (!musicPids || Date.now() - musicPids.at > REAPPLY_MS) {
    const processes = wm.snapshotProcesses()
    const own = webPlayerPids(processes)
    const pids = new Set(own)
    for (const process of processes.values()) if (isMusicExe(process.exeName)) pids.add(process.pid)
    musicPids = { at: Date.now(), pids, own }
  }
  return musicPids
}
const isMusicPid = (pid: number): boolean => currentMusicPids().pids.has(pid)
const isOwnPlayerPid = (pid: number): boolean => currentMusicPids().own.has(pid)

/** Donne le volume `level` à tout ce qui joue de la musique. */
function apply(level: number): void {
  lastApply = Date.now()
  try {
    setProgramVolumes(isMusicPid, level, isOwnPlayerPid)
  } catch (error) {
    console.warn('[musique] Volume des applis impossible à régler :', (error as Error).message)
  }
  setRadioVolume(level)
  setYtMusicVolume(level)
}

function tick(): void {
  const goal = target()
  if (Math.abs(goal - current) < 0.004) {
    // Rien ne bouge : de temps en temps, on réapplique (une appli ouverte entre-temps, YouTube Music qui a
    // remis son volume à un nouveau morceau)
    if (Date.now() - lastApply > REAPPLY_MS) {
      apply(goal)
      reapplyYtMusicVolume()
    }
    current = goal
    schedule(IDLE_MS)
    return
  }
  // Un pas du fondu : la plus grande distance (0 → 1) prend DOWN_MS ou UP_MS
  const step = STEP_MS / (goal < current ? DOWN_MS : UP_MS)
  current = goal < current ? Math.max(goal, current - step) : Math.min(goal, current + step)
  apply(current)
  schedule(STEP_MS)
}

function schedule(ms: number): void {
  if (timer) clearTimeout(timer)
  timer = setTimeout(tick, ms)
}

/** Démarre le suivi (index.ts, au démarrage). */
export function startMusicVolume(): void {
  const saved = readJson<{ level?: number }>(FILE, {}).level
  if (typeof saved === 'number' && saved >= 0 && saved <= 1) userLevel = saved
  current = target()
  apply(current)
  schedule(IDLE_MS)
}

/** Curseur Musique (0 à 100). */
export function getMusicVolume(): number {
  return Math.round(userLevel * 100)
}

export function setMusicVolume(level: number): number {
  userLevel = Math.max(0, Math.min(100, Math.round(level))) / 100
  writeJson(FILE, { level: userLevel })
  // Le curseur bouge : on suit tout de suite, sans fondu (c'est le joueur qui règle)
  current = target()
  apply(current)
  schedule(IDLE_MS)
  return getMusicVolume()
}

/** La fiche d'un jeu dit si sa bande-annonce fait du son (la musique s'efface alors devant elle). */
export function setTrailerAudible(audible: boolean): void {
  if (trailerAudible === audible) return
  trailerAudible = audible
  schedule(0)
}

/** Gamer Room se ferme : chaque appli retrouve son volume d'avant. */
export function stopMusicVolume(): void {
  if (timer) clearTimeout(timer)
  timer = null
  try {
    restoreProgramVolumes()
  } catch {
    // Pas de sortie du son : rien à remettre
  }
}
