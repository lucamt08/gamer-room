// Profil de test : Gamer Room range ses données (bibliothèque, réglages…) dans un AUTRE dossier que d'habitude.
//
// Sert au robot testeur (docs/robot-testeur.md) : il remplit la bibliothèque de faux jeux, et celle du joueur
// (%APPDATA%\Gamer Room) n'est jamais touchée. Activé seulement si la variable d'environnement
// GAMER_ROOM_PROFILE donne un dossier ; sinon ce fichier ne fait rien.
//
// IMPORTANT : importé en TOUT PREMIER par index.ts, avant que quoi que ce soit lise le dossier des données.

import { app } from 'electron'

const folder = process.env['GAMER_ROOM_PROFILE']
if (folder) {
  app.setPath('userData', folder)
  console.log(`[test] Profil de test : les données sont rangées dans ${folder}`)
}
