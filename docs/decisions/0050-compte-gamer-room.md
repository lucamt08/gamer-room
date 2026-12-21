# 0050. Un compte Gamer Room facultatif, sur un serveur à nous, qui ne voit jamais la clé des amis

- **Date :** 21/12/2026
- **Statut :** Acceptée (complète la [fiche 0027](./0027-amis-sans-serveur-par-nostr.md) : les amis restent sans serveur)
- **Qui :** Isaac

## Contexte

L'identité des amis est une clé secrète créée sur le PC ([fiche 0027](./0027-amis-sans-serveur-par-nostr.md)). Si on
réinstalle Windows ou qu'on change de PC, on la perd : il faut se réajouter en amis, un par un. Dans la maquette du
premier démarrage (`maquettes/premier-demarrage`), Isaac a comparé deux sortes de compte : « sans mot de passe »
(un pseudo et un code de secours, sans serveur) et « e-mail et mot de passe ». Il a choisi **e-mail et mot de passe** :
c'est ce que les joueurs connaissent, et on peut récupérer un compte par mail.

## Décision

Un **serveur des comptes** à nous (Worker Cloudflare + base D1 en Europe, `server/comptes/`), avec 4 choix :

1. **Le compte ne garde que le profil (e-mail, pseudo) et un coffre.** Les amis, la voix et le Carnet passent toujours
   par Nostr, sans lui.
2. **La clé des amis est dans un coffre fermé SUR LE PC**, par le mot de passe et par un **code de secours** (deuxième
   clé, si le mot de passe est oublié). Le mot de passe ne part jamais : le serveur ne reçoit qu'une « preuve » tirée
   de lui (scrypt puis HKDF). Volée, la base ne permet ni de se connecter ni d'ouvrir un coffre.
3. **Les mails passent par notre nom de domaine `gamer-room.com` et Resend** (gratuit jusqu'à 100 mails par jour).
4. **Le compte est facultatif** : « Plus tard » au premier démarrage, et tout marche sans lui.

## Alternatives écartées

- **Compte sans mot de passe** (pseudo + code de secours, sans serveur) : rien à héberger, mais un code perdu = tout
  perdu, et aucun moyen de récupérer par mail. Isaac a préféré l'e-mail.
- **Un service de comptes tout fait** (Firebase, Supabase…) : il recevrait le mot de passe, et il faudrait suivre ses
  règles et ses prix. Avec notre Worker, le mot de passe reste sur le PC et tout tient dans la version gratuite.
- **Garder la clé des amis en clair sur le serveur** : plus simple, mais qui lit la base peut se faire passer pour
  n'importe quel joueur auprès de ses amis. Refusé.
- **Mails par Gmail** : un Worker ne peut pas parler à un serveur de mails classique, et Gmail limite et bloque vite.
- **Seulement un lien par mail à chaque connexion** (sans mot de passe) : il faudrait ouvrir ses mails sur chaque PC,
  et le mail seul ne pourrait pas ouvrir le coffre.

## Conséquences

- ✅ On retrouve ses amis sur un autre PC ou après une réinstallation : e-mail + mot de passe, et c'est tout.
- ✅ Le serveur ne peut ni lire ni utiliser la clé des amis ; il ne voit ni messages, ni avis, ni parties.
- ⚠️ Un serveur à surveiller (compte Cloudflare d'Isaac) et un nom de domaine à renouveler chaque année.
- ⚠️ 90 mails par jour au plus (marge sous la limite gratuite de Resend) : au-delà, « réessaie demain ».
- ⚠️ Mot de passe ET code de secours perdus : le compte se récupère par mail, mais pas les amis du coffre.
- ⚠️ Le « contrat » des calculs (scrypt, HKDF, format du coffre) ne doit plus changer sans prévoir les comptes déjà
  créés.

## Liens

- Fichiers concernés : `server/comptes/`, `src/main/account/`, `src/shared/accountServer.ts`,
  `src/renderer/src/components/GamerRoomAccount.tsx`, `src/renderer/src/firstRun/AccountStep.tsx`
- Page de la doc : [Le compte Gamer Room](../fonctionnalites/compte-gamer-room.md)
