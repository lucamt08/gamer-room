@echo off
rem La TOURNEE AUTONOME du robot testeur (voir autonome.mjs) : le joueur est parti pour des heures.
rem TOUJOURS depuis l onglet Terminal. Arret d urgence : Ctrl + Alt + S, tenu une seconde.
set "PATH=%ProgramFiles%\nodejs;%PATH%"
cd /d "%~dp0..\.."
node scripts\robot\autonome.mjs %*
