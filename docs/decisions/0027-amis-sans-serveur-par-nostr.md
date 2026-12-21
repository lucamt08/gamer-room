# 0027. Amis et partie vocale sans serveur à nous : Nostr pour les messages, WebRTC pour la voix

- **Date :** 06/12/2026
- **Statut :** Acceptée (complétée par la [fiche 0050](./0050-compte-gamer-room.md) : un compte facultatif pour retrouver ses amis sur un autre PC)
- **Qui :** Isaac

## Contexte

On voulait une partie vocale dans Gamer Room, avec une **liste d'amis** et un bouton **Inviter**. Le son
lui-même est facile (Chromium sait déjà envoyer la voix d'un PC à l'autre : WebRTC). Le difficile : pour que deux
PC se trouvent sur Internet, il faut un « annuaire » qui leur fasse passer leurs adresses, et une liste d'amis
demande d'habitude des comptes sur un serveur. Isaac ne voulait **pas de serveur hébergé 24 h/24** à payer et à
surveiller.

## Décision

- **Identité** : une paire de clés créée sur le PC (clé publique = code ami), pas de compte.
- **Messages** (demandes d'ami, présence, invitations, « descriptions de connexion ») : par **Nostr**, un réseau
  public de relais gratuits, en messages **éphémères** et **chiffrés pour un seul ami** (NIP-44). Bibliothèque
  `nostr-tools`.
- **Voix** : **WebRTC** en direct entre les deux PC, avec des serveurs **STUN** publics (Google, Cloudflare).

## Alternatives écartées

- **Notre propre serveur** (ou un service payant comme LiveKit) : marche partout, mais il faut l'héberger,
  le payer, le surveiller, et gérer des comptes. C'est exactement ce qu'Isaac ne voulait pas.
- **Trystero** (bibliothèque qui fait passer les adresses par des réseaux publics, avec un code de salon) :
  pratique pour un salon avec un code, mais pas fait pour une liste d'amis avec présence et invitations. Nostr
  donne directement une identité par personne et des messages adressés à quelqu'un.
- **Codes à échanger à la main à chaque appel** : sans aucun réseau, mais pénible.
- **Un joueur qui fait l'hôte** : il faut souvent ouvrir des réglages sur sa box internet.
- **Intégrer le vocal de Discord** : son interface locale est réservée aux applis approuvées par Discord.

## Conséquences

- ✅ Rien à héberger ni à payer, pas de compte, pas de mot de passe. Les relais ne lisent pas les messages.
- ✅ Les relais sont nombreux et interchangeables : on en utilise 5 à la fois.
- ⚠️ Il faut échanger son code ami une fois (pas de recherche par pseudo : pas d'annuaire).
- ⚠️ L'ami doit avoir Gamer Room ouverte pour recevoir une invitation (messages non gardés).
- ⚠️ Certains réseaux bloquent la connexion directe : il faudra un relais **TURN** de secours (c'est, lui, un
  serveur qui fait passer la voix).
- ⚠️ À deux par appel pour l'instant ; en direct, un groupe reste raisonnable jusqu'à 5 ou 6 personnes.

## Liens

- Fichiers concernés : `src/main/social/`, `src/renderer/src/voice/voiceEngine.ts`
- Page de la doc : [Amis et partie vocale](../fonctionnalites/amis-et-partie-vocale.md)
