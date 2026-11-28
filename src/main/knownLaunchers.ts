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
 */
const LAUNCHER_EXES =
  /^(steam|steamwebhelper|epicgameslauncher|epicwebhelper|battle\.net|galaxyclient|riotclientservices|riotclientux|riot client|leagueclient(ux|uxrender)?|upc|uplaywebcore|ubisoftconnect|eadesktop|origin|playnite.*|gog galaxy|redlauncher|redprelauncher)\.exe$/i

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

/** Ce .exe (nom ou chemin complet) est-il un launcher connu (magasin, éditeur ou anti-triche) ? */
export function isKnownLauncherExe(exe: string | null | undefined): boolean {
  return !!exe && (LAUNCHER_EXES.test(basename(exe)) || isAntiCheatExe(exe))
}
