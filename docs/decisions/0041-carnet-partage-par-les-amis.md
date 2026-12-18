# 0041. Le carnet de jeux se partage entre amis, par copies entières envoyées en morceaux

- **Date :** 18/12/2026
- **Statut :** Acceptée
- **Qui :** Isaac (avec Claude)

## Contexte

Isaac voulait « une sorte de Letterboxd pour les jeux vidéo, assez social » : noter ses jeux, écrire des avis, et voir
ceux de ses amis. Le côté social pose une question : **comment les avis d'un joueur arrivent-ils chez ses amis**, alors
que Gamer Room n'a pas de serveur à elle ([décision 0027](./0027-amis-sans-serveur-par-nostr.md)) et que les messages
Nostr sont éphémères (les relais ne les gardent pas) ?

## Décision

Chaque PC garde une **copie entière du carnet de chacun de ses amis** (`carnet-amis.json`). Pour la tenir à jour :

1. la **présence** des amis (envoyée toutes les minutes) dit la **version** du carnet (le moment de son dernier
   changement ; -1 s'il n'est pas partagé) ;
2. une version plus récente que notre copie → on demande le carnet (`carnet-get`) ;
3. l'ami l'envoie **en morceaux** (`carnet-data`, ~22 000 caractères chacun : un message chiffré ne peut pas dépasser
   64 Ko), et la copie est **remplacée en entier** quand tous les morceaux sont arrivés.

Les « J'aime » font partie du carnet de celui qui aime : ils voyagent avec lui. Un jeu est reconnu entre deux PC à son
**nom normalisé** (`gameKey`), le seul repère commun (Steam chez l'un, Epic chez l'autre).

## Alternatives écartées

- **Envoyer chaque changement à part** (« Isaac a noté Hades ») : plus léger, mais un ami absent à ce moment-là le
  perdrait pour toujours (messages éphémères), et il faudrait fusionner des morceaux d'historique dans le bon ordre.
  Avec la copie entière, il suffit d'être allumés en même temps UNE fois pour être à jour.
- **Un serveur à nous ou une base en ligne** : il faudrait l'héberger, le payer, le protéger, et il verrait tous les
  avis. Refusé pour les mêmes raisons que pour les amis (décision 0027).
- **Garder les carnets sur les relais Nostr** (messages « durables ») : les relais publics ne promettent pas de les
  garder, et les avis y seraient lisibles par tous (pas chiffrés pour un seul ami).
- **Reconnaître un jeu à son numéro Steam** : beaucoup de jeux n'en ont pas (Epic, Battle.net, Riot, jeux ajoutés à la
  main). Le numéro Steam sert seulement à trouver une jaquette.

## Conséquences

- ✅ Pas de serveur ; le carnet d'un ami s'affiche même quand il n'est pas connecté ; rien à fusionner.
- ✅ La case « Mes amis voient mon carnet » coupe tout (`carnet-off` : les amis oublient leur copie).
- ⚠️ Un gros carnet part en plusieurs messages (404 fiches = 23 morceaux) : le renvoi n'a lieu que si la version a
  changé, et la demande est limitée à une fois toutes les 30 s.
- ⚠️ Deux noms trop différents pour le même jeu (« The Witcher 3 » et « The Witcher 3: Wild Hunt — Remastered ») ne
  se rapprochent pas : c'est voulu, pour ne jamais mélanger deux jeux.
- ⚠️ Tout ce qui arrive d'un ami est vérifié (`sanitizeEntry`) : textes coupés, notes impossibles retirées.

## Liens

- Fichiers concernés : `src/main/carnet/friendCarnets.ts`, `src/main/carnet/carnetStore.ts`,
  `src/main/social/friends.ts`, `src/shared/carnet.ts`
- Page de la doc : [Carnet de jeux](../fonctionnalites/carnet.md)
