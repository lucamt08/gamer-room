// Jeux Epic Games installés.
//
// Ce que le launcher Epic note sur le PC est lu par epicSources.ts (l'endroit a changé avec le nouveau launcher :
// tous les endroits connus y sont lus ensemble). Ici on en fait des jeux pour Gamer Room : nom, dossier, .exe,
// et le lien officiel d'Epic pour lancer le jeu.
//
// Les jeux Epic se lancent PAR le launcher (connexion au compte, anti-triche…) :
//   com.epicgames.launcher://apps/<namespace>%3A<item>%3A<appName>?action=launch&silent=true
// Gamer Room ouvre ce lien avec « rundll32 url.dll,FileProtocolHandler » (la façon classique de Windows
// d'ouvrir un lien de programme), puis reconnaît le jeu à son dossier (launchKind 'store').
// ⚠️ Pas avec explorer.exe : lancé par un programme, il ignore le lien et ouvre le dossier Documents.

import { existsSync } from 'node:fs'
import { basename, join } from 'node:path'
import type { DetectedGame } from '@shared/types'
import { findMainExe } from './mainExe'
import { readEpicCatalog, readEpicInstalls } from './epicSources'

/** Ce qu'il faut pour ajouter et lancer un jeu Epic. */
export interface EpicGame extends DetectedGame {
  /** Lien qui demande au launcher Epic de lancer le jeu. */
  launchUrl: string
  /** AppName chez Epic (identifiant stable, sert à éviter les doublons). */
  appName: string
}

/** Tous les jeux Epic installés (liste vide si Epic n'est pas installé). */
export function listEpicGames(): EpicGame[] {
  const catalog = new Map(readEpicCatalog().map((item) => [item.appName, item]))
  const games: EpicGame[] = []
  for (const install of readEpicInstalls()) {
    const known = catalog.get(install.appName)
    // Pas un jeu (moteur Unreal, logiciels…). Epic ne le dit nulle part : on le garde (mieux qu'un jeu qui manque)
    if ((install.isGame ?? known?.isGame ?? true) === false) continue
    // Téléchargement pas fini, ou dossier disparu : le jeu n'est pas installé
    if (!install.complete || !existsSync(install.folder)) continue
    // Le nom : celui du fichier d'Epic, sinon celui du catalogue, sinon le nom du dossier
    const name = (install.name || known?.title || basename(install.folder)).replace(/[®™©]/g, '').trim()
    // Le .exe indiqué par Epic, sinon le .exe principal du dossier
    const declared = install.exe ? join(install.folder, install.exe) : ''
    const exePath = declared && existsSync(declared) ? declared : findMainExe(install.folder)
    if (!name || !exePath) continue
    games.push({
      key: `epic:${install.appName}`,
      source: 'epic',
      name,
      folder: install.folder,
      exePath,
      sizeBytes: install.sizeBytes,
      confidence: 'high',
      reasons: ['Epic Games'],
      appName: install.appName,
      launchUrl: epicUrl(install.namespace || known?.namespace || '', install.itemId || known?.itemId || '', install.appName, 'launch')
    })
  }
  return games
}

/** Lien du launcher Epic pour une action ("launch" ou "install") sur un jeu. */
function epicUrl(namespace: string, itemId: string, appName: string, action: 'launch' | 'install'): string {
  const id = [namespace, itemId, appName].map(encodeURIComponent).join('%3A')
  return `com.epicgames.launcher://apps/${id}?action=${action}${action === 'launch' ? '&silent=true' : ''}`
}

/** Le lien Epic contenu dans les arguments d'un jeu, ou null. */
export function epicUrlFromArgs(args: string): string | null {
  return /com\.epicgames\.launcher:\/\/[^\s"]+/.exec(args)?.[0] ?? null
}

/**
 * Lien d'installation à partir du lien de lancement enregistré dans le jeu.
 * Chaque lien est UNIQUE (`&gr=<heure>`, qu'Epic ignore) : Epic refuse un lien identique à un lien qu'il
 * « traite encore » (son journal : « is already being processed … and it is not restartable »). Et il traite
 * longtemps : boîte « Installer » fermée sans réponse, ou jeu confié à Ubisoft Connect (For Honor) qui n'a
 * pas répondu. Le 2e « Installer » ne faisait alors RIEN (chargement infini, ou page d'Epic sans la boîte).
 */
export function epicInstallUrl(launchUrl: string): string {
  return `${launchUrl.replace('action=launch&silent=true', 'action=install')}&gr=${Date.now()}`
}

/** Programme et arguments qui ouvrent un lien Epic (au lieu d'explorer.exe, qui ouvre Documents). */
export function epicLaunchCommand(launchUrl: string): { exePath: string; args: string } {
  return {
    exePath: join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'rundll32.exe'),
    args: `url.dll,FileProtocolHandler ${launchUrl}`
  }
}

/** Programmes du catalogue Epic qui ne sont pas des jeux à proposer. */
const NOT_GAMES = /test branch|audience|dedicated server|offline installers|\bdemo\b/i

/**
 * Jeux de la bibliothèque Epic PAS installés : le catalogue du compte (epicSources.ts, mis à jour par Epic à
 * chaque ouverture du launcher), moins les logiciels, les démos… et les jeux déjà installés.
 */
export function listEpicNotInstalled(installedAppNames: Set<string>): EpicGame[] {
  const games = new Map<string, EpicGame>()
  for (const item of readEpicCatalog()) {
    if (!item.isGame || NOT_GAMES.test(item.title)) continue
    if (installedAppNames.has(item.appName) || games.has(item.appName)) continue
    games.set(item.appName, {
      key: `epic:${item.appName}`,
      source: 'epic',
      name: item.title,
      folder: '',
      exePath: '',
      sizeBytes: null,
      confidence: 'high',
      reasons: ['Epic Games'],
      installed: false,
      appName: item.appName,
      launchUrl: epicUrl(item.namespace, item.itemId, item.appName, 'launch')
    })
  }
  return [...games.values()]
}
