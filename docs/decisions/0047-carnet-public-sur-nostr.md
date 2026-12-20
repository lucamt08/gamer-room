# 0047. Le carnet peut devenir public : des messages durables sur les relais Nostr, au choix du joueur

- **Date :** 20/12/2026
- **Statut :** Acceptée (complète la [décision 0041](./0041-carnet-partage-par-les-amis.md), sans la remplacer)
- **Qui :** Isaac (avec Claude)

## Contexte

Le carnet refait « façon réseau social », Isaac a vu deux limites du partage entre amis (décision 0041) : « faut être
co en même temps », et « on peut pas voir les trucs si on est pas amis ». Les messages des amis sont **éphémères** :
les relais Nostr les transmettent à ceux qui écoutent à ce moment-là, et ne les gardent pas. Un ami qui joue le soir
et un autre le matin ne reçoivent jamais leurs carnets. Et un réseau social où l'on ne voit que ses amis est vite vide.

On avait aussi regardé un serveur à nous (une petite base en ligne) : il faudrait le payer, le tenir, le protéger, et il
verrait tout.

## Décision

Le joueur peut rendre son carnet **public** (éteint au départ). Chaque fiche part alors sur les relais Nostr comme un
**message durable** (« remplaçable par adresse », NIP-01) : signé par sa clé, lisible par tous, et que les relais
gardent. Un relais ne garde que le **dernier** message de chaque adresse (une par jeu) : renvoyer une fiche la
remplace, et une **pierre tombale** (`{"gone":true}`) l'efface.

- Sortes de messages à nous : 31418 (une fiche, adresse = le nom normalisé du jeu), 31419 (le profil : pseudo et jeux
  de chevet), 31420 (un J'aime ou une réaction, adresse = « auteur + jeu »). Vérifié le 20/12/2026 : personne d'autre
  ne les utilise.
- **Ce qui est public** : notes, coups de cœur, avis, statut, humeurs, jeux de chevet, pseudo, et nos J'aime /
  réactions sur les avis **d'autres gens publics**. **Jamais** : conseils, « Merci ! », clips (ils restent entre amis,
  chiffrés).
- **Public oblige à partager** avec ses amis ; arrêter de partager arrête le public.
- **Réagir à un inconnu demande d'être public** (sinon personne ne verrait la réaction).
- Chaque jour, on vérifie que chaque relais a encore tout, et on renvoie le même message (même date) à celui qui l'a
  perdu.
- **Ne pas fâcher les relais** : `relay.damus.io` nous a bloqués pendant l'essai (« banned: too many rate-limit
  violations », après environ 8 messages par minute). Donc un relais qui dit « trop vite » est laissé tranquille 15 min,
  et les messages durables ont un débit par relais (30 par minute, 4 pour un relais qui a déjà dit « trop vite ») ; un
  relais sauté est rattrapé plus tard.

## Alternatives écartées

- **Un serveur à nous** : coût, entretien, sécurité, et il verrait tous les avis. Refusé comme pour les amis
  ([décision 0027](./0027-amis-sans-serveur-par-nostr.md)).
- **Tout public, pour tout le monde** : un joueur qui veut garder son carnet pour ses amis doit pouvoir le faire.
  D'où « éteint au départ » et un calque qui explique avant d'allumer.
- **Des messages chiffrés et durables pour chaque ami** : il faudrait une copie par ami (10 amis = 10 copies de chaque
  fiche sur chaque relais), et ça ne règle pas « voir ceux qui ne sont pas mes amis ».
- **Envoyer chaque changement « en flux »** (sortes normales, non remplaçables) : les relais garderaient tout
  l'historique, on ne pourrait rien effacer, et il faudrait tout relire pour connaître la dernière version.
- **Publier nos réactions sur l'avis d'un ami non public** : ce serait dévoiler qu'il a écrit cet avis. Refusé.

## Conséquences

- ✅ Le carnet d'un ami public arrive même si on n'est jamais en ligne en même temps ; on voit « Tout le monde », les
  autres joueurs sur la fiche d'un jeu, et le profil d'inconnus (qu'on peut ajouter en ami ou masquer).
- ✅ Toujours sans serveur à nous ; la clé secrète ne quitte jamais le PC (elle signe seulement).
- ⚠️ **Public veut dire public** : n'importe qui peut lire et garder ce qui a été publié, même après la pierre tombale.
  Le calque le dit (« Quelqu'un qui l'a déjà lu peut en avoir gardé une copie »).
- ⚠️ **Le pseudo n'est pas une preuve** : n'importe qui peut s'appeler « Luca ». Seule la clé publique compte : un
  inconnu n'a jamais les droits d'un ami. Et la clé publique relie tous les avis d'une même personne.
- ⚠️ Les relais gratuits ne promettent rien : ils peuvent faire le ménage ou fermer (d'où la réparation quotidienne,
  et 5 relais à la fois). Leur débit est limité : jamais plus que le budget par relais (règle dans CLAUDE.md).
- ⚠️ Tout ce qui arrive est vérifié et borné (signature, `sanitizeEntry`, `sanitizePublicProfile`, 20 000
  caractères par message, 300 personnes gardées).

## Liens

- Fichiers concernés : `src/main/carnet/publicCarnet.ts`, `src/main/carnet/publicReader.ts`,
  `src/main/carnet/givenIndex.ts`, `src/main/carnet/carnet.ts`, `src/main/social/nostrLink.ts`, `src/shared/carnet.ts`,
  `src/renderer/src/carnet/PublicBits.tsx`, `src/renderer/src/carnet/FeedView.tsx`
- Page de la doc : [Carnet de jeux](../fonctionnalites/carnet.md)
