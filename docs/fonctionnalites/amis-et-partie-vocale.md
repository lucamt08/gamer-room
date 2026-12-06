# Amis et partie vocale : une liste d'amis et des appels vocaux, sans serveur

**Mots-clés :** amis, liste d'amis, code ami, demande d'ami, en ligne, joue à, partie vocale, vocal, appel,
invitation, inviter, jaquette de l'ami, micro, couper le micro, raccrocher, Nostr, relais, WebRTC, STUN, clé publique, clé secrète,
npub, chiffrement, NIP-44, pair à pair, notification

**Fichiers :**
[friends.ts](../../src/main/social/friends.ts) ·
[friendsStore.ts](../../src/main/social/friendsStore.ts) ·
[identity.ts](../../src/main/social/identity.ts) ·
[nostrLink.ts](../../src/main/social/nostrLink.ts) ·
[voiceWindow.ts](../../src/main/social/voiceWindow.ts) ·
[voiceEngine.ts](../../src/renderer/src/voice/voiceEngine.ts) ·
[FriendsPanel.tsx](../../src/renderer/src/components/FriendsPanel.tsx) ·
[VoiceBadge.tsx](../../src/renderer/src/components/VoiceBadge.tsx) ·
[QuickMenu.tsx](../../src/renderer/src/components/QuickMenu.tsx) ·
[TopBar.tsx](../../src/renderer/src/components/TopBar.tsx) ·
[App.tsx](../../src/renderer/src/App.tsx) ·
[main.tsx](../../src/renderer/src/main.tsx)

## En une phrase

Une ligne **🎧 Amis et vocal** du menu rapide ouvre la liste d'amis Gamer Room : on s'ajoute une fois avec un
**code ami**, puis on voit qui est en ligne et à quoi il joue, et un clic sur **Inviter** lance une **partie
vocale**. Tout ça **sans serveur à nous** et sans compte.

## Ce que voit le joueur

- **Moi** (en bas de la fenêtre) : son pseudo (le nom de la session Windows au départ, modifiable) et son
  **code ami** (« npub1… »), avec un bouton **Copier mon code** pour l'envoyer à un ami (Discord, SMS…).
- **Ajouter un ami** : on colle le code ami de l'autre → il apparaît « En attente : il doit accepter ta demande ».
- Chez l'autre : une **demande d'ami** (« Isaac veut devenir ton ami », Accepter / Refuser), et un petit message
  en bas de l'écran. S'il accepte, on est amis des deux côtés.
- **Mes amis** : un point vert quand il a Gamer Room ouverte, « Joue à Hades » quand il joue, sinon « Hors ligne ».
  Quand il joue, la **jaquette du jeu** s'affiche à gauche de son nom (seulement dans cette fenêtre, jamais sur le
  hub : trop envahissant). Bouton **🎧 Inviter** (seulement s'il est en ligne) et **✕** pour le retirer (il faut cliquer deux fois).
- **Invitation reçue** : une carte de verre en haut à droite, « Luca t'invite en partie vocale », Accepter / Refuser
  à la souris. À la manette, le bouton Menu ☰ ouvre « Amis et vocal » pour répondre. Hub caché (en jeu…) : une
  notification de Windows prévient. Sans réponse en 35 s, l'invitation disparaît.
- **Pendant l'appel** : la carte en haut à droite dit avec qui on parle (halo quand il parle). Dans la fenêtre :
  les deux pseudos avec leur voyant « parle », **Couper mon micro** et **Raccrocher**.
- L'appel **continue** quand on ferme la fenêtre, pendant qu'on joue, et même si le hub est fermé.
- Messages : « Luca a refusé l'invitation », « Luca ne répond pas », « Luca a raccroché », « Impossible de se
  connecter à Luca… ».

## Comment ça marche

1. **L'identité** (`identity.ts`) : à la première ouverture, Gamer Room tire au hasard une **clé secrète**
   (rangée dans `%APPDATA%\Gamer Room\social-identity.json`) et en calcule la **clé publique** : c'est
   notre identité, écrite en « npub1… » = le code ami. La clé secrète signe nos messages (personne ne peut se faire
   passer pour nous) et sert à les chiffrer.
2. **La boîte aux lettres** (`nostrLink.ts`) : les messages passent par **Nostr**, un réseau public de
   **relais** (des serveurs gratuits tenus par des bénévoles). On en utilise 5 en même temps. Chaque message est
   **chiffré pour un seul ami** (NIP-44) : les relais ne voient que du charabia. Ce sont des messages
   **éphémères** (sorte 25418) : le relais les transmet à ceux qui écoutent en ce moment et ne les garde pas.
3. **Les amis** (`friends.ts`, liste dans `friends.json`) :
   - ajouter un code = envoyer un « bonjour » (`hello`) ; l'autre accepte = il répond « d'accord » (`hello-ok`).
     Le « bonjour » est renvoyé toutes les minutes tant qu'il n'a pas répondu (il était peut-être hors ligne) ;
   - **présence** : toutes les minutes, on dit à chaque ami « je suis là » (avec le jeu en cours, et tout de suite
     et son numéro Steam s'il en a un, tout de suite quand on lance ou quitte un jeu). Sans nouvelles depuis 2 min 30 : hors ligne. Au démarrage, on demande aux
     amis de répondre tout de suite (`ask`).
4. **La jaquette** du jeu d'un ami (`coverOf`, `FriendsPanel.tsx`) : le même jeu dans NOTRE bibliothèque (même
   numéro Steam, ou même nom) → notre jaquette ; sinon, un jeu Steam → sa jaquette chez Steam (même si on ne l'a
   pas) ; sinon (ou image introuvable) → un pictogramme 🎮.
5. **L'appel** : `invite` → l'ami répond `accept` ou `decline`. Ensuite, les deux **fenêtres cachées de la voix**
   (`voiceWindow.ts`, page `#voice` → `voiceEngine.ts`) prennent le micro et utilisent **WebRTC** (intégré à
   Chromium) : celui qui a invité écrit une **offre** (« voici le son que j'envoie et mes adresses »), l'autre une
   **réponse**. Elles passent par la même boîte aux lettres (`signal`). Pour connaître son adresse vue d'Internet,
   chaque PC demande à un serveur **STUN** public (Google, Cloudflare) : une simple question, aucune voix n'y passe.
6. **La voix** passe ensuite **en direct** d'un PC à l'autre, toujours chiffrée (WebRTC l'impose), avec la
   suppression du bruit et de l'écho de Chromium.
7. **Raccrocher** ferme la fenêtre de la voix (micro relâché) et prévient l'autre (`hangup`). Connexion perdue
   plus de 10 s, ou pas connectés en 25 s : l'appel s'arrête avec un message.

## Pièges et choses à savoir

- **La clé secrète ne quitte jamais le PC** : jamais dans Git (règle 1), jamais envoyée. Si on la perd
  (réinstallation de Windows sans sauvegarder `%APPDATA%\Gamer Room`), on a une nouvelle identité : il faut se
  réajouter en amis.
- **Seulement nos amis** sont écoutés : un message d'un inconnu est ignoré, sauf un « bonjour » (qui devient une
  demande d'ami, 20 au plus). Les messages d'un appel ne comptent que s'ils viennent de l'ami de CET appel.
- **L'ami doit avoir Gamer Room ouverte** (même près de l'horloge) pour recevoir une invitation : les messages
  éphémères ne sont pas gardés.
- **Certains réseaux bloquent la connexion directe** (école, entreprise, certains partages de connexion 4G/5G) :
  « Impossible de se connecter ». Il faudrait un relais pour la voix (serveur **TURN**), pas encore fait.
- **Le micro n'est autorisé que dans la fenêtre de la voix** (partition `voice`, `voiceWindow.ts`) : aucune autre
  fenêtre de Gamer Room ne peut l'utiliser. Micro absent ou bloqué par Windows (Paramètres → Confidentialité →
  Microphone) : message, l'appel s'arrête.
- **Les PC d'un appel connaissent l'adresse internet l'un de l'autre** (c'est le principe d'une connexion directe).
  Entre amis, ce n'est pas un problème.
- Un relais peut répondre « ephemeral: will not be stored » : c'est normal, il transmet quand même.
- Un seul appel à la fois, **à deux** pour l'instant. Un ami déjà en appel répond « occupé » (`busy`).
- Les relais publics peuvent changer ou fermer : la liste est en haut de `nostrLink.ts` (testés le 06/12/2026).

## Pour aller plus loin

- À faire : couper son micro depuis le **menu en jeu** (appui long sur le bouton Xbox / PS), répondre à une
  invitation **en jeu** (pour l'instant : notification de Windows, puis bouton Xbox / PS pour ouvrir le hub),
  appuyer sur un bouton de la manette pour parler, les **groupes** à plus de deux, choisir son micro, sauvegarder
  son identité, un relais TURN de secours.
- Le choix de Nostr plutôt qu'un serveur à nous : [décision 0020](../decisions/0020-amis-sans-serveur-par-nostr.md).
- Discord reste disponible dans [Musique et vocal](./musique-et-vocal.md).
