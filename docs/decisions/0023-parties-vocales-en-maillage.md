# 0023. Parties vocales à plusieurs : chacun relié à chacun, dans le menu du bouton Xbox / PS

- **Date :** 11/12/2026
- **Statut :** Acceptée
- **Qui :** Isaac

## Contexte

La première version ([décision 0027](./0027-amis-sans-serveur-par-nostr.md)) ne savait faire qu'un **appel à
deux**, lancé depuis une fenêtre « Amis et vocal » du hub. En jeu, on ne pouvait ni répondre à une invitation ni
couper son micro, et la notification de Windows réduisait parfois le jeu.

On voulait une vraie **partie vocale** comme sur une console : un groupe qu'on rejoint et qu'on quitte, visible et
réglable **depuis le jeu**, par l'appui long sur le bouton Xbox / PS.

## Décision

1. **Un maillage** : chaque membre est relié en direct (WebRTC) à chacun des autres, **6 au plus**. Une partie
   n'est qu'un numéro tiré au hasard ; il n'y a ni chef ni serveur. Les membres se redisent la liste toutes les
   30 s, et pour chaque paire c'est la **plus petite clé publique** qui écrit l'offre.
2. **Tout dans le menu sur le côté** (appui long), le même en jeu et dans le hub. La fenêtre « Amis et vocal » du
   hub disparaît : une seule page à apprendre, une seule à entretenir.
3. **Notre propre notification** par-dessus le jeu (petite fenêtre transparente qui ne prend jamais le clavier),
   à la place de celle de Windows.

## Alternatives écartées

- **Un « hôte » qui mélange les voix et les renvoie** : une seule liaison par joueur, mais si l'hôte quitte ou
  plante, tout le monde est coupé, et sa connexion porte toute la partie.
- **Un serveur qui mélange les voix (SFU)** : c'est ce que fait Discord ; il faut un serveur à nous (refusé en 0020).
- **Garder la fenêtre du hub en plus du menu** : deux écrans pour la même chose, et en jeu on n'a que le menu.
- **Ouvrir le hub (appui court) pour gérer la partie** : cela fait sortir du jeu pour couper un micro.
- **La notification de Windows** : pas de boutons à la manette, peut réduire un jeu en plein écran, et son style
  n'est pas celui de Gamer Room.

## Conséquences

- ✅ Personne n'est indispensable : un membre qui part ne coupe pas les autres.
- ✅ On peut rejoindre la partie d'un ami sans invitation, et l'ami d'un ami peut être dans la partie.
- ✅ Micro, volume de chacun, invitations : tout se fait sans quitter le jeu.
- ⚠️ À 6, chaque PC tient 5 liaisons (envoi de sa voix 5 fois) : d'où la limite. Ne pas la monter sans mesurer.
- ⚠️ Deux membres dont les réseaux refusent la connexion directe ne s'entendent pas entre eux, même s'ils
  entendent les autres (« Injoignable »). Un relais TURN réglerait ça.
- ⚠️ Le numéro de la partie sert de ticket d'entrée : il ne circule que dans des messages chiffrés, entre amis.
- ⚠️ Le menu a maintenant deux usages (jeu, hub) : en mode hub il ne doit jamais toucher à la pause d'un jeu.

## Liens

- Fichiers concernés : `src/main/social/party.ts`, `src/main/social/partyToast.ts`,
  `src/renderer/src/voice/voiceEngine.ts`, `src/main/gameOverlay.ts`,
  `src/renderer/src/components/OverlayPanel.tsx` (`GameOverlay.tsx` à l'époque), `src/renderer/src/party/PartyPanel.tsx`
- Pages de la doc : [Amis et partie vocale](../fonctionnalites/amis-et-partie-vocale.md),
  [Bouton Xbox / PS et menu en jeu](../fonctionnalites/bouton-xbox-ps-et-menu-en-jeu.md)
