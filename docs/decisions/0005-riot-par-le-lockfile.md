# 0005. Lancer les jeux Riot par l'interface locale du Riot Client

- **Date :** 27/11/2026
- **Statut :** Acceptée
- **Source :** reconstituée le 29/11/2026 à partir du code et de l'historique Git

## Contexte

La commande des raccourcis Riot (`RiotClientServices.exe --launch-product=valorant --launch-patchline=live`) lançait
le jeu tout seul. Riot a **désactivé** ce lancement automatique de son côté (réglage `autoLaunch.disabled` envoyé par
ses serveurs) : la commande ouvre seulement le Riot Client sur la page du jeu, et il faut cliquer sur « Jouer ».

## Décision

Le Riot Client a une petite **interface locale** (accessible seulement depuis ce PC), celle que sa propre fenêtre
utilise quand on clique sur « Jouer ». Son port et un mot de passe temporaire sont dans le fichier
`%LOCALAPPDATA%\Riot Games\Riot Client\Config\lockfile`. Gamer Room lui envoie **une seule** demande :

`POST /product-launcher/v1/products/<produit>/patchlines/<version>`

Il réessaie toutes les 2 s (le temps que le Riot Client démarre et se connecte), 90 s maximum.

## Alternatives écartées

- **Laisser le joueur cliquer sur « Jouer »** : possible (bouton « Afficher le launcher »), mais on perd le lancement
  en un clic.
- **Simuler un clic** dans la fenêtre du Riot Client : fragile (la page change selon la langue, les mises à jour).

## Conséquences

- ✅ Les jeux Riot se lancent en un clic, comme les autres. Rien ne sort du PC ; le Riot Client fait comme d'habitude
  la connexion au compte et l'anti-triche Vanguard.
- ⚠️ **Règle** : n'utiliser **que** cette demande de lancement, jamais rien d'autre de cette interface (rien qui
  touche au compte).
- ⚠️ Si Riot change son interface, rien de grave : le Riot Client reste ouvert sur la page du jeu et on clique sur
  « Jouer » comme avant.

## Liens

- Fichiers : `src/main/pcGames/riotLaunch.ts`, `src/main/pcGames/riotGames.ts`
- Page : [Lancement d'un jeu](../fonctionnalites/lancement-d-un-jeu.md)
