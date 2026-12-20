# 0049. Un petit serveur pour les jaquettes des joueurs sans clé

- **Date :** 20/12/2026
- **Statut :** Acceptée
- **Qui :** Isaac (à relire par Luca)

## Contexte

Pour avoir des jaquettes, chaque joueur devait créer un compte SteamGridDB et coller sa clé dans les Paramètres.
Pour les amis qui testent Gamer Room, ce n'est pas « pro » : sans clé, l'étagère reste pleine de boîtes unies.
Winhanced, un autre hub de jeux, montre les jaquettes de SteamGridDB sans rien demander : il passe par ses serveurs.

## Décision

Un petit serveur à nous, chez **Cloudflare** (un « Worker », gratuit pour un petit trafic), garde la clé de Gamer
Room. Un joueur sans clé lui envoie ses demandes, il ajoute la clé et les transmet à SteamGridDB. Il n'accepte que de
lire, et seulement ce dont l'appli a besoin, limite chaque adresse Internet et garde les réponses un jour. Un joueur
qui a SA clé continue d'appeler SteamGridDB directement.

Ça change la règle « la clé SteamGridDB vit uniquement sur le PC de chacun » : la clé de Gamer Room vit aussi sur ce
serveur, comme un **secret** Cloudflare. Toujours jamais dans Git ni dans l'appli.

## Alternatives écartées

- **Mettre notre clé dans l'appli** : elle ne serait plus secrète (le contenu d'une appli Electron se lit comme une
  archive). Si quelqu'un l'abuse, SteamGridDB coupe la clé et TOUS les joueurs perdent leurs jaquettes, jusqu'à une
  nouvelle version de l'appli.
- **Seulement les jaquettes de Steam, sans clé** : rien à héberger, mais rien pour les jeux hors Steam (Fortnite,
  Valorant, Hearthstone…) et une seule jaquette par jeu, sans choix. Proposée en premier, Isaac a préféré le serveur.
  Elle reste une bonne idée pour plus tard, en plus du serveur, pour soulager SteamGridDB.
- **Garder « une clé par joueur »** : rien à faire, mais c'est le problème de départ.

## Conséquences

- ✅ Un ami installe Gamer Room, ajoute ses jeux, et les jaquettes arrivent toutes seules.
- ✅ La clé peut changer sans nouvelle version de l'appli (`npx wrangler secret put`).
- ⚠️ Un serveur à surveiller, sur le compte Cloudflare d'Isaac. Les commandes et les pannes possibles sont dans
  [Le serveur des jaquettes](../fonctionnalites/serveur-des-jaquettes.md).
- ⚠️ Toutes les demandes passent par UNE clé SteamGridDB. Leurs conditions parlent d'un usage personnel et non
  commercial : à leur demander sur leur Discord avant de faire connaître Gamer Room.
- ⚠️ C'est le premier serveur « à nous » (les amis, eux, passent par des relais publics, sans serveur :
  [fiche 0027](./0027-amis-sans-serveur-par-nostr.md)).

## Liens

- Fichiers concernés : `server/jaquettes/`, `src/shared/artServer.ts`, `src/main/steamgriddb.ts`
- Page de la doc : [Le serveur des jaquettes](../fonctionnalites/serveur-des-jaquettes.md)
