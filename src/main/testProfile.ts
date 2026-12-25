// Profil de test : Gamer Room range ses données (bibliothèque, réglages…) dans un AUTRE dossier que d'habitude.
//
// Sert au robot testeur (docs/robot-testeur.md) : il remplit la bibliothèque de faux jeux, et celle du joueur
// (%APPDATA%\Gamer Room) n'est jamais touchée. Activé seulement si la variable d'environnement
// GAMER_ROOM_PROFILE donne un dossier ; sinon ce fichier ne fait rien.
//
// IMPORTANT : importé en TOUT PREMIER par index.ts, avant que quoi que ce soit lise le dossier des données.

import { app } from 'electron'
import { join } from 'node:path'

const folder = process.env['GAMER_ROOM_PROFILE']
if (folder) {
  app.setPath('userData', folder)
  // (et les points de sauvegarde, rangés d'habitude dans Documents\Gamer Room, main/saves/ : jamais mélangés à ceux
  // du joueur)
  app.setPath('documents', join(folder, 'Documents'))
  console.log(`[test] Profil de test : les données sont rangées dans ${folder}`)
}

/**
 * Ne chercher aucune image sur SteamGridDB (donc ni jaquette, ni nom « officiel ») : voir canFetchArt, steamgriddb.ts.
 *
 * Pour les FAUX jeux du robot. « Jeu qui plante » (dossier « Plante ») recevait la jaquette verte de « Plantera », un
 * vrai jeu, et l'espion prenait ce vert pour son fond témoin : fausse alerte « Bureau visible ».
 * Demandé par scripts/robot/lancer-appli.cmd (GAMER_ROOM_NO_ART), et seulement avec un profil de test : jamais chez un
 * joueur, ni avec « lancer-appli.cmd vrais ». Les autres profils de test (scripts/premier-demarrage.cmd) gardent leurs
 * jaquettes : ils montrent l'appli telle qu'un joueur la verrait.
 */
export const artSearchOff = !!folder && process.env['GAMER_ROOM_NO_ART'] === '1'

/**
 * Ne JAMAIS appuyer sur « Installer » dans la boîte d'un magasin (installCard/answerBox.ts) : « Annuler » à la place, tout le
 * reste est pareil. Pour essayer la carte « Installer » sans rien télécharger. Demandé par scripts/robot/lancer-appli.cmd
 * (GAMER_ROOM_SANS_INSTALLER), et seulement avec un profil de test : jamais chez un joueur.
 */
export const neverInstall = !!folder && process.env['GAMER_ROOM_SANS_INSTALLER'] === '1'
