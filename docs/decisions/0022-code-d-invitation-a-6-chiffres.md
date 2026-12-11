# 0022. S'ajouter en amis avec un code à 6 chiffres

- **Date :** 11/12/2026
- **Statut :** Acceptée
- **Qui :** Isaac

## Contexte

Pour devenir amis, il fallait s'envoyer son **code ami** : la clé publique écrite en « npub1… », 63 caractères.
Impossible à dicter, pénible à taper à la manette, et il fallait encore que l'autre accepte la demande.
On voulait quelque chose de « digeste », comme le code qu'on tape pour relier une télé à un compte.

Difficulté : il n'y a **pas de serveur à nous** ([décision 0020](./0020-amis-sans-serveur-par-nostr.md)) pour
faire correspondre un petit code à une identité.

## Décision

Un **code à 6 chiffres**, valable **10 minutes**, que l'un crée et que l'autre tape. Les deux deviennent amis
tout de suite, sans demande à accepter.

Comment, sans serveur : le code sert de **lieu de rendez-vous**. Les six chiffres et la tranche de 10 minutes en
cours passent dans **scrypt** (un calcul volontairement lent et gourmand en mémoire) ; le résultat est une clé
secrète, donc une **identité de passage** sur Nostr. Le créateur écoute les messages envoyés à cette identité ;
celui qui tape le code la recalcule et y envoie son pseudo (`pair`, chiffré) ; le créateur répond depuis sa vraie
identité (`pair-ok`). Celui qui tape essaie la tranche d'avant, la tranche en cours et la suivante (horloges
décalées, code créé juste avant un changement de tranche).

Le long code reste, sous le nom de **code permanent**, pour un ami qui n'est pas connecté au même moment.

## Alternatives écartées

- **Un petit serveur à nous** qui range « code → identité » : simple, mais c'est justement ce qu'on a refusé en 0020
  (coût, entretien, panne = plus d'amis).
- **Un code plus long avec des lettres** (8 caractères) : plus sûr, mais pénible à la manette et à dicter
  (« b comme… »). Six chiffres se tapent sur un pavé.
- **Un QR code** : il faut une caméra, les deux joueurs ne sont pas dans la même pièce.
- **Chercher un ami par son pseudo** : sans serveur, rien ne garantit qu'un pseudo est unique ni qu'il est à lui.
- **Garder seulement le long code**, envoyé par Discord ou SMS : c'était le problème de départ.

## Conséquences

- ✅ Six chiffres à dire à voix haute ; amis des deux côtés en moins d'une seconde ; marche à la manette.
- ✅ Toujours aucun serveur à nous, et les relais ne voient ni le code ni les pseudos (messages chiffrés).
- ⚠️ **Six chiffres, c'est un petit secret** : un million de possibilités. Quelqu'un qui essaierait tous les codes
  pourrait tomber sur un code en cours et devenir « ami » d'un inconnu. Ce qui limite ce risque :
  - scrypt rend chaque essai lent (une fraction de seconde de calcul et 32 Mo de mémoire) ;
  - la **tranche de 10 minutes** entre dans le calcul : impossible de tout calculer une fois pour toutes, il
    faudrait recommencer le million d'essais toutes les 10 minutes ;
  - le code dure 10 minutes, s'annule d'un bouton, et sert à 12 personnes au plus ;
  - chaque ami ajouté est **annoncé** au joueur, et se retire en deux clics ;
  - être ami ne donne que peu de choses : voir « en ligne / joue à… » et pouvoir inviter (que l'on peut refuser).
  Ce n'est donc pas fait pour protéger un secret important, seulement pour se retrouver entre amis.
- ⚠️ Les deux doivent avoir Gamer Room ouverte pendant ces 10 minutes (messages éphémères).
- ⚠️ Ne pas baisser les réglages de scrypt ni retirer la tranche de temps « pour aller plus vite ».

## Liens

- Fichiers concernés : `src/main/social/inviteCode.ts`, `src/main/social/nostrLink.ts` (`listenAs`),
  `src/main/social/friends.ts`, `src/renderer/src/party/PartyPanel.tsx`
- Page de la doc : [Amis et partie vocale](../fonctionnalites/amis-et-partie-vocale.md)
