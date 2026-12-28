# 0008. Lire les fichiers des launchers sur le PC plutôt que leurs services en ligne

- **Date :** 26/11/2026
- **Statut :** Acceptée
- **Source :** reconstituée le 29/11/2026 à partir du code et de l'historique Git

## Contexte

Pour connaître les jeux du joueur (installés ou non), leur temps de jeu et leurs succès, on pourrait demander aux
services en ligne de Steam, Epic, Battle.net… Mais il faudrait que le joueur connecte ses comptes et crée des clés,
et Gamer Room ne marcherait plus hors ligne.

## Décision

Gamer Room lit ce que les launchers **écrivent déjà sur le PC** : fichiers `appmanifest` et cache `appinfo` de
Steam, fichiers `.item` d'Epic, `product.db` de Battle.net, registre Windows pour GOG et Riot, `localconfig.vdf` pour
le temps de jeu Steam, `appcache\stats` pour les succès Steam. On ne code **jamais** un chemin en dur : on lit **où**
le launcher a rangé ses fichiers (registre, ses propres fichiers de configuration).

## Alternatives écartées

- **Les API en ligne des magasins** : comptes à connecter, clés à créer, Internet obligatoire, limites de demandes.

## Conséquences

- ✅ Aucun compte, aucune clé (sauf SteamGridDB pour les jaquettes), marche hors ligne, et ça marche sur n'importe quel PC.
- ⚠️ Ces fichiers ne sont pas « officiels » : un launcher peut changer leur format lors d'une mise à jour. Il faut
  alors adapter le lecteur. C'est arrivé deux fois en décembre 2026, avec Epic puis Steam : on lit alors l'ancien ET le
  nouveau rangement (voir les pièges de la page ci-dessous).
- ⚠️ Certains launchers ne gardent pas tout sur le PC : Epic ne garde pas le temps de jeu ; Battle.net ne garde pas
  la liste des jeux achetés (d'où la liste `CATALOG` écrite à la main).
- Les **téléchargements** sont suivis de la même façon (journaux de Steam, d'Epic et de Riot, `product.db` de Battle.net).
  Seule la boîte « Installer » est lue à l'écran : ce qu'elle propose n'est écrit nulle part
  ([0070](./0070-carte-installer-miroir-du-magasin.md)).

## Liens

- Fichiers : `src/main/pcGames/`, `src/main/steamLibrary.ts`, `src/main/steamAppInfo.ts`,
  `src/main/steamAppInfoShards.ts`, `src/main/steamPlaytime.ts`
- Page : [Détection des jeux du PC](../fonctionnalites/detection-des-jeux-du-pc.md)
