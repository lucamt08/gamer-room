// Les FAUX JEUX du robot testeur, et le profil de test (une bibliothèque Gamer Room qui ne contient qu'eux).
//
// Chaque faux jeu est une copie de FauxJeu.exe (voir FauxJeu.cs) rangée dans son propre dossier, avec des options
// qui lui donnent un comportement difficile : fenêtre qui arrive tard, launcher, question, plantage…
// Pour ajouter un cas : une ligne dans FAKE_GAMES, puis un scénario dans scenarios.mjs.

import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROBOT_DIR, compileTools } from './compiler.mjs'

export const GAMES_DIR = join(ROBOT_DIR, 'jeux')
export const PROFILE_DIR = join(ROBOT_DIR, 'profil')
/** Journal commun des faux jeux (voir FauxJeu.Log). */
export const JOURNAL = join(ROBOT_DIR, 'journal.txt')

/** Chemin du .exe d'un faux programme : .robot/jeux/<dossier>/<nom>.exe (tous les noms commencent par « Robot »). */
const exe = (folder, name = folder) => join(GAMES_DIR, folder, `Robot${name}.exe`)

/** Options à passer à un programme démarré par un autre (« --lance-args » : séparées par des « ; »). */
const child = (...options) => options.join(';')

/**
 * La fausse PAGE : la fenêtre d'un AUTRE programme qu'un launcher ouvre pour le joueur (comme Epic qui ouvre une
 * page de connexion dans le navigateur). Rangée à part : elle ne fait partie d'aucun jeu.
 */
export const PAGE_EXE = exe('PageAppelee', 'Page')
/** Où la page s'ouvre (gauche,haut,largeur,hauteur) : le robot vérifie qu'elle y est remise après l'emprunt. */
export const PAGE_PLACE = '140,100,1000,640'
const page = (...more) => child('--page', '--titre', 'PageDeConnexion', '--place', PAGE_PLACE, ...more)

/** Faux launcher ouvert dans le panneau du HUB par la prise de test (voir Robot.openPanel), pas par un lancement. */
export const SHOP_EXE = exe('Boutique', 'Boutique')
/** Ses options : il ouvre la page après 5 s / il redémarre tout seul (comme pour se mettre à jour) / il demande un dossier. */
export const SHOP_ARGS = {
  page: ['--launcher', '--launcher-reste', '--titre', 'Boutique', '--journal', JOURNAL, '--detache', '--apres', '5000', '--lance', PAGE_EXE, '--lance-args', `--journal;${JOURNAL};${page()}`],
  pageAgrandie: ['--launcher', '--launcher-reste', '--titre', 'Boutique', '--journal', JOURNAL, '--detache', '--apres', '5000', '--lance', PAGE_EXE, '--lance-args', `--journal;${JOURNAL};${page('--agrandie')}`],
  redemarre: ['--launcher', '--launcher-reste', '--titre', 'Boutique', '--journal', JOURNAL, '--redemarre', '5000'],
  // (il demande où installer le jeu, avec la fenêtre « Choisir un dossier » de Windows)
  dossier: ['--launcher', '--launcher-reste', '--titre', 'Boutique', '--journal', JOURNAL, '--dossier', '3000'],
  // (il ne fait rien : il attend, comme un launcher qui demande un code reçu par mail)
  attend: ['--launcher', '--launcher-reste', '--titre', 'Boutique', '--journal', JOURNAL]
}
/** Les options de la fausse page quand c'est Gamer Room qui l'ouvre (« Mes mails »), à la place du navigateur. */
export const PAGE_ARGS = ['--journal', JOURNAL, ...page().split(';')]

/**
 * Les faux jeux. `kind` = ce que Gamer Room croit lancer (voir LaunchKind dans src/shared/types.ts).
 * `extra` : les autres champs du jeu (dossier du jeu pour un magasin…).
 */
export const FAKE_GAMES = [
  { id: 'normal', name: 'Jeu normal', exe: exe('Normal'), args: '--delai 1500' },
  { id: 'lent', name: 'Jeu lent', exe: exe('Lent'), args: '--delai 9000' },
  { id: 'plein-ecran', name: 'Jeu plein écran', exe: exe('PleinEcran'), args: '--delai 1500 --plein-ecran' },
  { id: 'fenetre', name: 'Jeu en fenêtre', exe: exe('Fenetre'), args: '--delai 1500', extra: { forceFullscreen: false } },
  { id: 'accueil', name: 'Jeu avec écran d’accueil', exe: exe('Accueil'), args: '--accueil 2500 --delai 500' },
  { id: 'question', name: 'Jeu qui pose une question', exe: exe('Question'), args: '--question --delai 500' },
  {
    // Comme la démo d'Attack on Titan 2 (Steam) : un petit « Launcher.exe » demande d'abord la langue et la résolution (deux
    // listes déroulantes, Échap ignoré), puis démarre le jeu
    id: 'reglages',
    name: 'Jeu qui demande ses réglages',
    exe: exe('Reglages', 'Magasin'),
    kind: 'store',
    args: `--magasin --detache --apres 1500 --lance ${exe('ReglagesJeu', 'Launcher')} --lance-args ${child('--titre', 'ReglagesDuJeu', '--reglages', '--suite', exe('ReglagesJeu', 'LeJeu'))}`,
    copies: [exe('ReglagesJeu', 'Launcher'), exe('ReglagesJeu', 'LeJeu')],
    extra: { gameFolder: join(GAMES_DIR, 'ReglagesJeu') }
  },
  { id: 'plante', name: 'Jeu qui plante', exe: exe('Plante'), args: '--meurt 2500' },
  { id: 'ephemere', name: 'Jeu qui se ferme seul', exe: exe('Ephemere'), args: '--delai 1000 --quitte-apres 4000' },
  { id: 'redimensionne', name: 'Jeu qui se redimensionne', exe: exe('Redimensionne'), args: '--delai 1000 --redimensionne 2500' },
  { id: 'fige', name: 'Jeu qui charge longtemps', exe: exe('Fige'), args: '--delai 1000 --fige 4000' },
  { id: 'confirme', name: 'Jeu qui demande confirmation', exe: exe('Confirme'), args: '--delai 1000 --refuse-fermeture' },
  { id: 'tetu', name: 'Jeu têtu', exe: exe('Tetu'), args: '--delai 1000 --ignore-fermeture' },
  { id: 'traine', name: 'Jeu qui traîne à la fermeture', exe: exe('Traine'), args: '--delai 1000 --fermeture-lente 5000' },
  // (son programme reste ouvert 40 s après sa fenêtre, sans rien montrer : envoi d'un rapport, service en arrière-plan…)
  { id: 'reste', name: 'Jeu dont le programme reste', exe: exe('Reste'), args: '--delai 1000 --reste-apres 40000' },
  // (le même, qui ferme sa fenêtre tout seul après 15 s : le joueur a quitté par le menu du jeu. Pas plus tôt : dans
  //  ses premières secondes, la fenêtre d'un jeu est encore surveillée et Gamer Room attend plus longtemps, exprès)
  { id: 'reste-seul', name: 'Jeu fermé dont le programme reste', exe: exe('ResteSeul'), args: '--delai 1000 --quitte-apres 15000 --reste-apres 40000' },
  // (comme Elden Ring : fenêtre toute blanche et figée au démarrage ; fenêtre figée 12 s à la fermeture)
  { id: 'blanc', name: 'Jeu à fenêtre blanche', exe: exe('Blanc'), args: '--delai 1000 --plein-ecran --fige 2000 --blanc 1500' },
  { id: 'ferme-lentement', name: 'Jeu lent à se fermer', exe: exe('FermeLentement'), args: '--delai 1000 --fermeture-figee 12000' },
  // (comme Divinity: Original Sin 2 en plein écran exclusif : fenêtre « toujours au-dessus » tant qu'il a la main.
  //  Le « têtu » ne la range jamais, même après avoir perdu la main.)
  { id: 'exclusif', name: 'Jeu en plein écran exclusif', exe: exe('Exclusif'), args: '--delai 1500 --plein-ecran --exclusif' },
  { id: 'exclusif-tetu', name: 'Jeu exclusif têtu', exe: exe('ExclusifTetu'), args: '--delai 1500 --plein-ecran --exclusif-tetu' },
  // (« toujours au-dessus » lui aussi, et il se réduit dès qu'il apprend qu'il n'a plus la main : Baldur's Gate 3 chez Isaac)
  { id: 'dessus-reduit', name: 'Jeu toujours au-dessus qui se réduit', exe: exe('DessusReduit'), args: '--delai 1500 --plein-ecran --exclusif --reduit-apres 30' },
  // (en plein écran exclusif : il se réduit tout seul un instant après avoir perdu la main, et met un moment à reprendre l'écran)
  { id: 'exclusif-reduit', name: 'Jeu exclusif qui se réduit', exe: exe('ExclusifReduit'), args: '--delai 1500 --plein-ecran --tient-ecran 120' },
  // (le même, plus lent : on le croit rangé, et il se réduit encore après)
  { id: 'exclusif-lent', name: 'Jeu exclusif qui se réduit tard', exe: exe('ExclusifLent'), args: '--delai 1500 --plein-ecran --tient-ecran 120 --reduit-apres 600' },
  // (Baldur's Gate 3 tel qu'on l'a vu chez Isaac le 25/12/2026 : normal, jusqu'à ce qu'il se soit réduit une fois ; ensuite il s'en va
  //  dès qu'une fenêtre bouge. Gamer Room ne doit JAMAIS l'amener dans cet état, et doit s'en sortir quand il y est quand même)
  { id: 'susceptible', name: 'Jeu susceptible', exe: exe('Susceptible'), args: '--delai 1500 --plein-ecran --susceptible --bordure --entre-deux 450' },
  // (il répond pendant qu'il se range : rien ne dit, de l'extérieur, qu'il n'a pas fini)
  { id: 'susceptible-repond', name: 'Jeu susceptible qui répond', exe: exe('SusceptibleRepond'), args: '--delai 1500 --plein-ecran --susceptible --bordure --entre-deux 450 --repond' },
  // (Windows lui refuse l'écran s'il est couvert : notre image doit s'écarter)
  { id: 'susceptible-refuse', name: 'Jeu susceptible à qui on refuse l’écran', exe: exe('SusceptibleRefuse'), args: '--delai 1500 --plein-ecran --susceptible --bordure --entre-deux 450 --refuse-couvert' },
  // (il ne reprend plus l'écran pour lui, et reste dans une fenêtre à bordures : c'est redevenu un jeu comme les autres)
  { id: 'susceptible-renonce', name: 'Jeu susceptible qui renonce', exe: exe('SusceptibleRenonce'), args: '--delai 1500 --plein-ecran --susceptible --bordure --entre-deux 450 --renonce 1' },
  // (il prend l'écran pour lui pendant qu'il charge : l'ordre « plein écran » de Gamer Room n'arrive qu'après, au pire moment)
  { id: 'susceptible-charge', name: 'Jeu susceptible qui charge', exe: exe('SusceptibleCharge'), args: '--delai 800 --susceptible --bordure --entre-deux 450 --prend-en-chargeant 3800 --fige 5000' },
  // (ceux d'avant IMITENT ; ceux-ci prennent VRAIMENT l'écran, avec Direct3D 11 : comme Windows le donne d'habitude, puis pour de bon)
  { id: 'direct3d', name: 'Jeu Direct3D exclusif', exe: exe('Direct3D'), args: '--delai 1500 --plein-ecran --direct3d' },
  { id: 'direct3d-seul', name: 'Jeu Direct3D seul à l’écran', exe: exe('Direct3DSeul'), args: '--delai 1500 --plein-ecran --direct3d --sans-optimisation' },
  {
    // Launcher qui démarre le jeu tout seul après 1,5 s, puis se ferme. (Moins de 2 s : au-delà, Gamer Room pense
    // qu'il attend le joueur et le montre dans le panneau, voir WAITING_WINDOW_DELAY dans gameLauncher.ts.)
    id: 'launcher',
    name: 'Jeu avec launcher',
    exe: exe('Launcher', 'Launcher'),
    kind: 'launcher',
    args: `--launcher --apres 1500 --lance ${exe('Launcher', 'LeJeu')} --lance-args ${child('--titre', 'JeuDuLauncher', '--delai', '1500')}`,
    copies: [exe('Launcher', 'LeJeu')]
  },
  {
    // Launcher lent : il démarre le jeu tout seul, mais après 3 s. Gamer Room l'a montré dans le panneau entre-temps.
    id: 'launcher-lent',
    name: 'Jeu avec launcher lent',
    exe: exe('LauncherLent', 'Launcher'),
    kind: 'launcher',
    args: `--launcher --apres 3000 --lance ${exe('LauncherLent', 'LeJeu')} --lance-args ${child('--titre', 'JeuDuLauncherLent', '--delai', '1500')}`,
    copies: [exe('LauncherLent', 'LeJeu')]
  },
  {
    // Launcher qui attend un clic sur « Jouer » : Gamer Room doit le montrer au joueur
    id: 'launcher-attend',
    name: 'Jeu avec launcher qui attend',
    exe: exe('LauncherAttend', 'Launcher'),
    kind: 'launcher',
    args: `--launcher --lance ${exe('LauncherAttend', 'LeJeu')} --lance-args ${child('--titre', 'JeuApresClic', '--delai', '1000')}`,
    copies: [exe('LauncherAttend', 'LeJeu')]
  },
  {
    // Relais : un .exe sans fenêtre qui démarre le vrai jeu et se ferme aussitôt
    id: 'relais',
    name: 'Jeu avec relais',
    exe: exe('Relais', 'Relais'),
    kind: 'relay',
    args: `--relais --lance ${exe('Relais', 'LeJeu')} --lance-args ${child('--titre', 'JeuDuRelais', '--delai', '6000')}`,
    copies: [exe('Relais', 'LeJeu')]
  },
  {
    // Magasin (façon Steam / Epic) : il reste ouvert et démarre le jeu 4 s plus tard, sans lien de famille
    id: 'magasin',
    name: 'Jeu de magasin',
    exe: exe('Magasin', 'Magasin'),
    kind: 'store',
    args: `--magasin --detache --apres 4000 --lance ${exe('MagasinJeu', 'LeJeu')} --lance-args ${child('--titre', 'JeuDuMagasin', '--delai', '1500')}`,
    copies: [exe('MagasinJeu', 'LeJeu')],
    extra: { gameFolder: join(GAMES_DIR, 'MagasinJeu') }
  },
  {
    // Comme Inazuma Eleven (Steam) : le magasin démarre l'ANTI-TRICHE du jeu, dont la fenêtre ne répond plus (son fil
    // attend que le jeu démarre). « Annuler » le ferme : Gamer Room ne doit jamais attendre cette fenêtre (il restait
    // figé avec elle, le 22/12/2026). Nom en « _EAC » : reconnu comme un anti-triche (isAntiCheatExe).
    id: 'anti-triche-fige',
    name: 'Jeu avec anti-triche figé',
    exe: exe('AntiTricheFige', 'Magasin'),
    kind: 'store',
    args: `--magasin --detache --apres 1000 --lance ${exe('AntiTricheFigeJeu', '_EAC')} --lance-args ${child('--titre', 'AntiTricheFige', '--delai', '300', '--taille', '800x450', '--fige', '20000')}`,
    copies: [exe('AntiTricheFigeJeu', '_EAC')],
    extra: { gameFolder: join(GAMES_DIR, 'AntiTricheFigeJeu') }
  },
  {
    // Magasin en erreur (façon Battle.net déconnecté) : sa grande fenêtre, une boîte de message, et jamais de jeu
    id: 'magasin-erreur',
    name: 'Jeu de magasin en erreur',
    exe: exe('MagasinErreur', 'Magasin'),
    kind: 'store',
    args: '--magasin --fenetre --erreur --titre MagasinErreur',
    copies: [exe('MagasinErreurJeu', 'LeJeu')],
    extra: { gameFolder: join(GAMES_DIR, 'MagasinErreurJeu') }
  },
  {
    // Launcher qui ouvre la fenêtre d'un AUTRE programme 7 s après (comme Epic qui ouvre une page de connexion
    // dans le navigateur), et ne démarre jamais le jeu tout seul
    id: 'launcher-appelle',
    name: 'Jeu avec launcher qui ouvre une page',
    exe: exe('LauncherAppelle', 'Launcher'),
    kind: 'launcher',
    args: `--launcher --launcher-reste --detache --apres 7000 --lance ${PAGE_EXE} --lance-args ${page()}`,
    copies: [PAGE_EXE]
  },
  {
    // Magasin sans fenêtre qui ouvre la page 3,5 s après l'ordre (le joueur ne voit que l'écran de chargement)
    id: 'magasin-appelle',
    name: 'Jeu de magasin qui ouvre une page',
    exe: exe('MagasinAppelle', 'Magasin'),
    kind: 'store',
    args: `--magasin --detache --apres 3500 --lance ${PAGE_EXE} --lance-args ${page()}`,
    copies: [exe('MagasinAppelleJeu', 'LeJeu'), SHOP_EXE],
    extra: { gameFolder: join(GAMES_DIR, 'MagasinAppelleJeu') }
  },
  {
    // Magasin sans fenêtre qui ouvre une page dans le VRAI navigateur du joueur 3,5 s après l'ordre, comme un jeu
    // Epic qui demande « autoriser l'accès à ton compte » (https://example.com : une page d'essai publique).
    // Seulement pour le scénario « magasin-ouvre-navigateur-reel », joué à la demande.
    id: 'magasin-navigateur',
    name: 'Jeu de magasin qui ouvre le navigateur',
    exe: exe('MagasinNavigateur', 'Magasin'),
    kind: 'store',
    args: '--magasin --apres 3500 --ouvre https://example.com/',
    copies: [exe('MagasinNavigateurJeu', 'LeJeu'), SHOP_EXE],
    extra: { gameFolder: join(GAMES_DIR, 'MagasinNavigateurJeu') }
  },
  {
    // Launcher qui se ferme et se relance tout seul (comme un launcher qui se met à jour) : sa nouvelle fenêtre
    // arrive 5 s après
    id: 'launcher-redemarre',
    name: 'Jeu avec launcher qui redémarre',
    exe: exe('LauncherRedemarre', 'Launcher'),
    kind: 'launcher',
    args: '--launcher --launcher-reste --redemarre 5000'
  },
  {
    // Magasin lent : le jeu ne démarre que 12 s après l'ordre (comme Steam qui synchronise ou met à jour)
    id: 'magasin-lent',
    name: 'Jeu de magasin lent',
    exe: exe('MagasinLent', 'Magasin'),
    kind: 'store',
    args: `--magasin --detache --apres 12000 --lance ${exe('MagasinLentJeu', 'LeJeu')} --lance-args ${child('--titre', 'JeuTardif', '--delai', '1000')}`,
    copies: [exe('MagasinLentJeu', 'LeJeu')],
    extra: { gameFolder: join(GAMES_DIR, 'MagasinLentJeu') }
  }
]

/** Le jeu tel que Gamer Room le range dans library.json (voir Game dans src/shared/types.ts). */
function libraryEntry(game) {
  const folder = join(game.exe, '..')
  return {
    id: `robot-${game.id}`,
    name: game.name,
    exePath: game.exe,
    args: `--titre "${game.name}" --journal ${JOURNAL} ${game.args.replaceAll('--lance-args ', `--lance-args --journal;${JOURNAL};`)}`,
    workingDir: folder,
    coverFile: null,
    steamGridDbId: null,
    forceFullscreen: true,
    addedAt: '2026-01-01T00:00:00.000Z',
    lastPlayedAt: null,
    launchKind: game.kind ?? 'game',
    realExePath: null,
    gameFolder: game.kind ? null : folder,
    // Launcher : jamais sauté. Sinon Gamer Room retient le vrai jeu au 1er lancement et le lance directement
    // ensuite : le même scénario ne ferait plus la même chose la 2e fois.
    ...(game.kind === 'launcher' ? { skipLauncher: false } : {}),
    ...game.extra
  }
}

/**
 * Les images que Gamer Room garde dans son profil. Avant le 22/12/2026, il en trouvait pour les faux jeux (« Jeu qui
 * plante » devenait « Plantera », avec sa jaquette verte) : un profil de cette époque les a encore. L'appli n'en
 * cherche plus (GAMER_ROOM_NO_ART, lancer-appli.cmd).
 */
const FOUND_ART = ['covers', 'square-covers.json', 'art-cache.json', 'anim-hero-cache.json']

/**
 * Prépare tout : compile les outils, copie FauxJeu.exe sous chaque nom, écrit la bibliothèque et les réglages
 * du profil de test. Les faux jeux y retrouvent leur nom, sans jaquette. Renvoie les chemins utiles.
 */
export function prepare() {
  const tools = compileTools()
  for (const game of FAKE_GAMES) {
    for (const target of [game.exe, ...(game.copies ?? [])]) {
      mkdirSync(join(target, '..'), { recursive: true })
      copyFileSync(tools.fakeGame, target)
    }
  }
  mkdirSync(PROFILE_DIR, { recursive: true })
  for (const name of FOUND_ART) rmSync(join(PROFILE_DIR, name), { recursive: true, force: true, maxRetries: 3 })
  writeFileSync(join(PROFILE_DIR, 'library.json'), JSON.stringify({ games: FAKE_GAMES.map(libraryEntry) }, null, 2))
  // Réglages : hub en plein écran dès le départ (comme sur une console). Le reste garde les valeurs par défaut.
  const settings = join(PROFILE_DIR, 'settings.json')
  if (!existsSync(settings)) writeFileSync(settings, JSON.stringify({ startFullscreen: true, language: 'fr' }, null, 2))
  return tools
}
