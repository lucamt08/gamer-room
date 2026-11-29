// Les launchers connus : programmes des magasins (Steam, Epic, Riot…) qui ne sont jamais « le jeu ».
//
// Utilisé à plusieurs endroits :
//  - la détection des jeux du PC (pcGames/pcGameDetect.ts) : un launcher n'est pas un jeu à proposer ;
//  - le .exe principal d'un dossier de jeu (pcGames/mainExe.ts) : ex. dans le dossier de League of Legends,
//    LeagueClient.exe est le salon (lobby), le vrai jeu est Game\League of Legends.exe ;
//  - le lancement (gameLauncher.ts) : la fenêtre d'un launcher rangé dans le dossier du jeu (le salon de
//    League of Legends) est un launcher, pas le jeu (pas de plein écran forcé dessus) ;
//  - le compteur de temps de jeu (playtimeTracker.ts) : le temps passé dans un launcher ne compte pas.

import { basename } from 'node:path'

/**
 * Noms des .exe des launchers connus.
 * ⚠️ Certains launchers dessinent leurs fenêtres dans un programme à part (une page web intégrée) :
 * la bibliothèque, la connexion et « Lancement… » de Steam appartiennent à steamwebhelper.exe, pas à
 * steam.exe. Pareil pour Epic (EpicWebHelper.exe) et Ubisoft Connect (UplayWebCore.exe). Sans eux,
 * ces fenêtres n'étaient pas remises derrière Gamer Room pendant un lancement.
 * Launcher de Larian (fenêtre « LariLauncher ») : SupportTool.exe pour Divinity: Original Sin 2,
 * LariLauncher.exe pour Baldur's Gate 3. Son nom ne contient pas « launch » : sans lui, Gamer Room le
 * prenait pour le jeu en train de charger, et attendait sans fin derrière l'écran de chargement.
 */
const LAUNCHER_EXES =
  /^(steam|steamwebhelper|epicgameslauncher|epicwebhelper|battle\.net|galaxyclient|riotclientservices|riotclientux|riot client|leagueclient(ux|uxrender)?|upc|uplaywebcore|ubisoftconnect|eadesktop|origin|playnite.*|gog galaxy|redlauncher|redprelauncher|supporttool|larilauncher)\.exe$/i

/**
 * Les magasins eux-mêmes (Steam, Epic, Battle.net…). Les autres launchers connus sont ceux des éditeurs
 * (REDlauncher de CD Projekt pour The Witcher 3 / Cyberpunk, Ubisoft Connect, EA…), que le jeu ouvre AVANT
 * de démarrer : ils sont souvent installés ailleurs que dans le dossier du jeu.
 */
const STORE_CLIENT_EXES =
  /^(steam|steamwebhelper|epicgameslauncher|epicwebhelper|battle\.net|galaxyclient|gog galaxy|riotclientservices|riotclientux|riot client)\.exe$/i

/**
 * Les lanceurs d'ANTI-TRICHE : petits programmes qui démarrent la protection, PUIS le vrai jeu.
 * Ex. ARK : Steam lance ShooterGame_BE.exe (fenêtre « BattlEye Launcher »), qui lance ShooterGame.exe ;
 * Inazuma Eleven : Steam lance EACLauncher.exe (EasyAntiCheat), qui lance nie.exe.
 *  - BattlEye : <jeu>_BE.exe, BEService(_x64).exe, BELauncher.exe, <jeu>battleye.exe (Arma 3) ;
 *  - EasyAntiCheat : EACLauncher.exe, start_protected_game.exe, EasyAntiCheat….exe, <jeu>_EAC(_EOS).exe ;
 *  - EA AntiCheat : EAAntiCheat.GameServiceLauncher.exe… ; nProtect GameGuard : GameGuard.exe, GameMon(64).exe.
 * Ils ne sont JAMAIS « le jeu » (pas de plein écran forcé, jamais appris comme vrai .exe), et on ne les
 * saute JAMAIS (lancer le jeu sans son anti-triche = jeu en ligne refusé, voire compte sanctionné).
 */
const ANTI_CHEAT_EXES =
  /^(.+_be|beservice(_x64)?|belauncher|.*battleye.*|eaclauncher|start_protected_game|easyanticheat.*|.+_eac(_eos)?|eaanticheat\..*|gameguard|gamemon(64)?)\.exe$/i

/**
 * Les INSTALLATEURS : programmes d'installation, désinstalleurs et « redistribuables » (.NET, Visual C++,
 * DirectX…) que beaucoup de jeux rangent dans leur propre dossier (ex. Divinity: Original Sin 2 :
 * DotNetCore\windowsdesktop-runtime-3.1.8-win-x64.exe). Ils ne sont JAMAIS le jeu : ni devinés, ni appris
 * comme vrai .exe, ni pris pour la fenêtre du jeu. Gamer Room avait lancé l'installateur de .NET à la place
 * de Divinity.
 */
const INSTALLER_EXES =
  /setup|unins|install|redist|dotnet|ndp\d|runtime|prereq|ue4prereq|dxweb|vc_?redist|msiexec/i

/** Ce .exe (nom ou chemin complet) est-il un installateur / redistribuable (jamais le jeu) ? */
export function isInstallerExe(exe: string | null | undefined): boolean {
  return !!exe && INSTALLER_EXES.test(basename(exe))
}

/** Ce .exe (nom ou chemin complet) est-il le lanceur d'un anti-triche ? */
export function isAntiCheatExe(exe: string | null | undefined): boolean {
  return !!exe && ANTI_CHEAT_EXES.test(basename(exe))
}

/**
 * Ce .exe est-il le launcher d'un éditeur (pas un magasin, pas un anti-triche) ? Ex. REDlauncher.exe.
 * Ce sont les seuls launchers que Gamer Room peut sauter (voir steamLauncherSkip.ts).
 */
export function isPublisherLauncherExe(exe: string | null | undefined): boolean {
  return isKnownLauncherExe(exe) && !STORE_CLIENT_EXES.test(basename(exe!)) && !isAntiCheatExe(exe)
}

/** Ce .exe est-il Steam lui-même (steam.exe, ou steamwebhelper.exe qui dessine ses fenêtres) ? */
export function isSteamClientExe(exe: string | null | undefined): boolean {
  return !!exe && /^(steam|steamwebhelper)\.exe$/i.test(basename(exe))
}

/**
 * Les programmes de chaque magasin : ceux qui dessinent ses fenêtres, et ceux qui téléchargent ses jeux.
 *  - Steam : steam.exe télécharge, steamwebhelper.exe dessine ;
 *  - Epic : EpicGamesLauncher.exe télécharge, EpicWebHelper.exe dessine ;
 *  - Battle.net : Battle.net.exe dessine, Agent.exe (rangé dans …\Battle.net\Agent\) télécharge ;
 *  - Riot : « Riot Client.exe » / RiotClientUx.exe dessinent, RiotClientServices.exe télécharge.
 * `downloader` regarde le chemin COMPLET (« Agent.exe » tout court pourrait être n'importe quel programme).
 */
const STORE_PROGRAMS = [
  { store: 'Steam', windows: /^(steam|steamwebhelper)\.exe$/i, downloader: /(^|[\\/])steam\.exe$/i },
  {
    store: 'Epic Games',
    windows: /^(epicgameslauncher|epicwebhelper)\.exe$/i,
    downloader: /(^|[\\/])epicgameslauncher\.exe$/i
  },
  { store: 'Battle.net', windows: /^battle\.net\.exe$/i, downloader: /battle\.net[\\/]agent[\\/](.+[\\/])?agent\.exe$/i },
  {
    store: 'Riot Client',
    windows: /^(riot client|riotclientux|riotclientservices)\.exe$/i,
    downloader: /(^|[\\/])riotclientservices\.exe$/i
  }
] as const

/** Le magasin dont ce .exe dessine les fenêtres (même nom que storeName(), shared/launch.ts), ou null. */
export function storeOfWindowExe(exe: string | null | undefined): string | null {
  if (!exe) return null
  const name = basename(exe)
  return STORE_PROGRAMS.find((p) => p.windows.test(name))?.store ?? null
}

/** Ce .exe dessine-t-il les fenêtres de ce magasin (nom donné par storeName(), shared/launch.ts) ? */
export function isWindowExeOfStore(store: string, exe: string | null | undefined): boolean {
  return !!exe && storeOfWindowExe(exe) === store
}

/** Ce programme (chemin complet) télécharge-t-il les jeux de ce magasin ? */
export function isDownloaderOfStore(store: string, exePath: string | null | undefined): boolean {
  return !!exePath && !!STORE_PROGRAMS.find((p) => p.store === store)?.downloader.test(exePath)
}

/** Ce .exe (nom ou chemin complet) est-il un launcher connu (magasin, éditeur ou anti-triche) ? */
export function isKnownLauncherExe(exe: string | null | undefined): boolean {
  return !!exe && (LAUNCHER_EXES.test(basename(exe)) || isAntiCheatExe(exe))
}
