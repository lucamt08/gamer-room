@echo off
rem Lance Gamer Room COMME SI on venait de l'installer : un profil tout neuf (premier demarrage, bibliotheque vide,
rem pas d'amis, pas de compte), range a part dans .robot\profil-neuf. Les vraies donnees du joueur ne sont pas touchees.
rem A lancer depuis l'onglet Terminal :
rem
rem   scripts\premier-demarrage.cmd            : repart de zero (le profil d'essai d'avant est efface)
rem   scripts\premier-demarrage.cmd reprendre  : garde le profil d'essai (ex. apres le redemarrage qui suit la
rem                                              connexion a un compte : le premier demarrage reprend ou il en etait)
rem
rem Le compte passe par le VRAI serveur des comptes (vrais mails). Le materiel, les launchers et les jeux sont ceux
rem de ce PC : c'est ce que verrait un nouveau joueur.
rem (Node et PowerShell ne sont pas toujours dans le PATH de l'onglet Terminal : on ajoute leurs dossiers habituels.)
set "PATH=%ProgramFiles%\nodejs;%SystemRoot%\system32;%SystemRoot%;%SystemRoot%\System32\Wbem;%SystemRoot%\System32\WindowsPowerShell\v1.0;%PATH%"
cd /d "%~dp0.."
set "GAMER_ROOM_PROFILE=%CD%\.robot\profil-neuf"
if /i not "%~1"=="reprendre" if exist "%GAMER_ROOM_PROFILE%" rmdir /s /q "%GAMER_ROOM_PROFILE%"
rem (port de debogage 9355 : Claude peut regarder l'ecran de l'appli si quelque chose cloche)
npm.cmd run dev -- --remoteDebuggingPort 9355
