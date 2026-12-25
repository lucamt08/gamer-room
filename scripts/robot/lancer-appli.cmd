@echo off
rem Lance Gamer Room pour le ROBOT TESTEUR (voir docs/robot-testeur.md), depuis l'onglet Terminal.
rem  - profil de test : la bibliotheque ne contient que les faux jeux (celle du joueur n'est pas touchee) ;
rem  - prise de test (port 9356) et port de debogage de l'interface (9355) : le robot pilote l'appli par la.
rem  - aucune jaquette cherchee pour les faux jeux (GAMER_ROOM_NO_ART) : une vraie jaquette verte trompait l'espion ;
rem  - jamais de telechargement (GAMER_ROOM_SANS_INSTALLER) : la carte "Installer" appuie sur "Annuler" a la place.
rem A faire avant : node scripts\robot\robot.mjs preparer
rem
rem   lancer-appli.cmd vrais   : meme chose, mais avec la VRAIE bibliotheque du joueur (essais avec de vrais
rem                              jeux Steam, Epic... : node scripts\robot\robot.mjs vrais "nom du jeu")
rem (Node n'est pas toujours dans le PATH de l'onglet Terminal : on ajoute son dossier habituel.)
set "PATH=%ProgramFiles%\nodejs;%PATH%"
cd /d "%~dp0..\.."
set "GAMER_ROOM_PROFILE=%CD%\.robot\profil"
set "GAMER_ROOM_NO_ART=1"
set "GAMER_ROOM_SANS_INSTALLER=1"
if /i "%~1"=="vrais" set "GAMER_ROOM_PROFILE="
if /i "%~1"=="vrais" set "GAMER_ROOM_NO_ART="
set "GAMER_ROOM_TEST_PORT=9356"
npm.cmd run dev -- --remoteDebuggingPort 9355
