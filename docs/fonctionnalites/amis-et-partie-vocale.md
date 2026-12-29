# Amis et partie vocale : des amis et des parties vocales à plusieurs, sans serveur

**Mots-clés :** amis, page Amis, liste d'amis, ajouter un ami, code à 6 chiffres, code d'invitation, code permanent, code ami,
demande d'ami, Toi, mon nom, pseudo, en ligne, joue à, partie vocale, party, vocal, appel, appeler, répondre, raccrocher,
invitation, inviter, rejoindre, groupe, à plusieurs, maillage, micro, couper le micro, volume d'un ami, voir son carnet, avec
une autre appli, Discord, notification, menu sur le côté, bouton Xbox / PS, Nostr, relais, WebRTC, STUN, clé publique, clé
secrète, npub, chiffrement, NIP-44, pair à pair, scrypt

**Fichiers :**
**les amis et leurs messages** : [friends.ts](../../src/main/social/friends.ts) ·
[friendsStore.ts](../../src/main/social/friendsStore.ts) (la liste, sur le PC) ·
[identity.ts](../../src/main/social/identity.ts) ·
[inviteCode.ts](../../src/main/social/inviteCode.ts) ·
[nostrLink.ts](../../src/main/social/nostrLink.ts) ·
**la partie vocale** : [party.ts](../../src/main/social/party.ts) ·
[voiceWindow.ts](../../src/main/social/voiceWindow.ts) ·
[voiceEngine.ts](../../src/renderer/src/voice/voiceEngine.ts) ·
**la page « Amis »** : [FriendsPage.tsx](../../src/renderer/src/fullpage/FriendsPage.tsx) (en plein écran) ·
[Friends.tsx](../../src/renderer/src/panels/friends/Friends.tsx) (dans le menu sur le côté) ·
[FriendList.tsx](../../src/renderer/src/panels/friends/FriendList.tsx) (la liste, un appel, ceux qui se parlent) ·
[FriendCard.tsx](../../src/renderer/src/panels/friends/FriendCard.tsx) (un ami, et ce qu'on peut faire ensemble) ·
[AddFriend.tsx](../../src/renderer/src/panels/friends/AddFriend.tsx) (« Ajouter un ami ») ·
[PartyCircle.tsx](../../src/renderer/src/panels/friends/PartyCircle.tsx) (la partie vocale en grand) ·
[Profile.tsx](../../src/renderer/src/panels/friends/Profile.tsx) (« Toi ») ·
[friendsKit.ts](../../src/renderer/src/panels/friends/friendsKit.ts) (ce que fait chacun, ce qu'on peut lui proposer) ·
[pages.ts](../../src/shared/pages.ts) (où arriver dans la page) ·
**ailleurs dans le hub et en jeu** :
[FriendsRow.tsx](../../src/renderer/src/floors/FriendsRow.tsx) (la ligne Amis du menu sous le hub) ·
[friendCall.ts](../../src/renderer/src/floors/friendCall.ts) (« Amis sur ce jeu » : rejoindre, inviter, voir son carnet) ·
[VoiceBadge.tsx](../../src/renderer/src/components/VoiceBadge.tsx) (la petite carte d'un appel) ·
[partyToast.ts](../../src/main/social/partyToast.ts) ·
[toastWindow.ts](../../src/main/toastWindow.ts) ·
[ToastWindow.tsx](../../src/renderer/src/components/ToastWindow.tsx) ·
[PartyToast.tsx](../../src/renderer/src/components/PartyToast.tsx) (la notification par-dessus le jeu) ·
[chime.ts](../../src/renderer/src/party/chime.ts) (la sonnerie d'un appel) ·
[useSocialState.ts](../../src/renderer/src/social/useSocialState.ts) ·
[friendCover.ts](../../src/renderer/src/party/friendCover.ts) (la jaquette du jeu d'un ami) ·
[partyIcons.tsx](../../src/renderer/src/party/partyIcons.tsx) ·
[gameOverlay.ts](../../src/main/gameOverlay.ts) ·
[App.tsx](../../src/renderer/src/App.tsx) ·
[main.tsx](../../src/renderer/src/main.tsx) ·
**les DA de test** : [PartyPanel.tsx](../../src/renderer/src/party/PartyPanel.tsx) (leur page « Partie vocale ») ·
[OverlayPanel.tsx](../../src/renderer/src/components/OverlayPanel.tsx) (leur menu en jeu) ·
[AppConsole.tsx](../../src/renderer/src/AppConsole.tsx)

## En une phrase

On s'ajoute en amis avec un **code à 6 chiffres**, on voit qui est en ligne et à quoi joue chacun, et on se parle dans une
**partie vocale** jusqu'à 6, façon console. Tout est au même endroit : la page **Amis**, en plein écran dans le hub, ou dans le
menu sur le côté, même en pleine partie. Et tout ça **sans serveur à nous** et sans compte (le
[compte Gamer Room](./compte-gamer-room.md), facultatif, sert seulement à retrouver ses amis sur un autre PC).

## Ce que voit le joueur

### Où ça se trouve

- **Dans le hub** : le mot **Amis** du [bandeau du haut](./etages-du-hub.md#en-haut-le-bandeau) ouvre la page en plein écran. À
  côté du mot : « 2 en ligne », ou « Invitation » quand on nous appelle. Pendant qu'on se parle, ce sont les visages et les noms.
- **À la volée** : la ligne **Amis** du [menu sur le côté](./menu-en-jeu.md) (☰, `M`, ou un appui long sur le bouton Xbox / PS),
  dans le hub comme en pleine partie. Elle dit où on en est : « Avec Luca et Tom », « Tom veut t'ajouter », « 2 en ligne »…
  Pendant qu'on se parle, X y coupe le micro sans rien ouvrir.
- **Un ami appelle ?** ☰, `M` ou l'appui long ouvrent ce menu **directement** sur la page « Amis », pour répondre tout de
  suite.
- La ligne **Amis** du [menu sous le hub](./etages-du-hub.md#amis) : un panneau par ami, avec l'image de son jeu. Un clic ouvre
  la même page, sur cet ami.

Avec l'autre menu en jeu, **« Un seul trait »**, l'essentiel est posé sur le trait (son micro, ceux avec qui on parle, les amis
en ligne à appeler ou à rejoindre), et il ondule sous ceux qui parlent. Le reste ouvre la même page.

### La page « Amis »

En plein écran, la liste est à gauche ; à droite, la partie vocale, ou l'ami qu'on a choisi. Dans le menu sur le côté, tout est
en une colonne : la partie vocale en haut, puis la liste, et un ami choisi prend la place de la liste.

La liste, de haut en bas :

- une **demande d'ami**, s'il y en a une : « Tom veut t'ajouter à ses amis », « Accepter » ou « Refuser » ;
- **« Ajouter un ami »** ([plus bas](#ajouter-un-ami)) ;
- **« En ligne »**, ceux qui jouent d'abord. Sous le nom, ce que fait l'ami : « Hades » (avec la jaquette du jeu), « Hades,
  en vocal », « En partie vocale », « En ligne » ;
- **« Pas là »** : les autres, et ceux dont on attend encore la réponse ;
- **« Toi »** : le nom que les amis voient. Au départ, c'est celui de la session Windows ; on le change ici (clavier à l'écran
  à la manette) ;
- **« Avec une autre appli »** : **Discord**, s'il est installé sur le PC, et seulement en plein écran. Sa fenêtre s'ouvre dans
  Gamer Room (voir [Musique et vocal](./musique-et-vocal.md)). Il est ici, et pas avec la musique : on l'ouvre pour parler à
  ses amis.

### Un ami : ce qu'on peut faire ensemble

Choisir un ami montre son jeu du moment (en plein écran, avec sa grande image) et propose, selon ce qui est possible :

| | |
| --- | --- |
| **« Appeler »** | L'appel arrive même en pleine partie. Quand on parle déjà avec quelqu'un : « Inviter dans ma partie » |
| **« Rejoindre sa partie vocale »** | L'ami parle déjà avec d'autres : on y va, sans attendre d'invitation |
| **« Sa voix »** | Son volume, pour soi seulement (pendant qu'on se parle) |
| **« Voir son carnet »** | Ses notes et ses avis ([Carnet de jeux](./carnet.md)). Ouvert depuis la page du hub, le quitter ramène à cet ami. En jeu, le hub revient d'abord |
| **« Retirer de mes amis »** | Demande confirmation : il faudra échanger un code pour se retrouver |

### Se parler

- En plein écran, un **cercle de visages** ; dans le menu sur le côté, une rangée de visages en haut de la page. Un **halo**
  entoure la personne qui parle. « Ça sonne… » : on attend sa réponse.
- **« Couper mon micro »** (puis « Remettre mon micro ») et **« Raccrocher »**. X (ou la touche `C`) coupe aussi le micro, d'où
  qu'on soit dans la page.
- **Choisir un visage** : le volume de sa voix. Si ce n'est pas un ami (c'est l'ami d'un ami), **« Demander en ami »** est à côté.
- **Un appel** : « Luca t'appelle », avec « Répondre » et « Pas maintenant ». Une petite sonnerie le signale. Sans réponse en
  35 s, il s'arrête. On parle déjà avec d'autres ? L'appel arrive au-dessus de sa partie, qu'on garde sous la main : répondre la
  quitte, et c'est écrit.

### Ajouter un ami

Tout est sur **un seul écran**. Il suffit que l'un des deux tape le code de l'autre : on est amis **tout de suite, des deux
côtés**, et « Appeler » est proposé dans la foulée.

- **« Donne-lui ton code »** : six chiffres en grand, prêts dès qu'on arrive, valables **10 minutes** (le temps qui reste est
  écrit dessous). On le dit à son ami, à voix haute, par SMS… ou avec « Copier le code ». Le même code peut servir à
  plusieurs amis (12 au plus) pendant ses 10 minutes ; « Annuler ce code » l'arrête.
- **« Ou tape le sien »** : au clavier, on tape les chiffres, où qu'on soit sur l'écran (on peut aussi les coller dans les
  cases) ; au sixième, le code part tout seul. À la manette, A entre dans les cases, haut et bas changent le chiffre, droite
  passe au suivant, et A envoie.
- **« Code permanent »**, replié dessous : le long code « npub1… », pour un ami qui n'a pas Gamer Room ouverte maintenant.
  « Copier mon code permanent » / « Coller le code d'un ami » (presse-papiers) ; de l'autre côté, il faudra accepter la demande.

### En dehors de la page

- **Dans le hub** : quand on nous appelle, une petite carte de verre arrive en haut à droite, « Luca t'appelle », avec
  « Répondre » et « Pas maintenant » à la souris. À la manette, ☰ ouvre la page « Amis », pour répondre.
- **En jeu, ou hub caché** : une **notification** en haut à droite de l'écran, par-dessus le jeu (« Luca t'invite
  en partie vocale », « Tom a rejoint la partie vocale », « Luca a quitté la partie vocale »…). Elle ne prend
  jamais la main au jeu. Pour répondre : appui long sur le bouton Xbox / PS, ou un clic sur la notification. Elle dit
  l'un ou l'autre selon l'appareil utilisé (« Clique ici pour répondre » à la souris).
- La partie **continue** quand on ferme la page ou le menu, pendant qu'on joue, et même si le hub est fermé.

### Dans les DA de test

Elles gardent la page **« Partie vocale »** de leur menu à droite (appui long, leur tuile « Partie vocale », ou ☰ quand un ami
appelle). On y fait la même chose, un écran à la fois : « Inviter en partie vocale », « Rejoindre sa partie », « Quitter »,
« Ajouter un ami » (« Créer un code d'invitation », ou « J'ai un code » et son pavé de chiffres), « Code permanent », « Mon
profil ». Leur carte en haut à droite du hub montre aussi avec qui on parle ; un clic ouvre cette page.

## Comment ça marche

1. **L'identité** (`identity.ts`) : à la première ouverture, Gamer Room tire au hasard une **clé secrète**
   (rangée dans `%APPDATA%\Gamer Room\social-identity.json`) et en calcule la **clé publique** : c'est
   notre identité, écrite en « npub1… » = le code permanent. La clé secrète signe nos messages (personne ne peut se
   faire passer pour nous) et sert à les chiffrer.
2. **La boîte aux lettres** (`nostrLink.ts`) : les messages passent par **Nostr**, un réseau public de
   **relais** (des serveurs gratuits tenus par des bénévoles). On en utilise 5 en même temps. Chaque message est
   **chiffré pour une seule personne** (NIP-44) : les relais ne voient que du charabia. Ce sont des messages
   **éphémères** (sorte 25418) : le relais les transmet à ceux qui écoutent en ce moment et ne les garde pas.
   Seule exception : le [carnet public](./carnet.md), en messages **durables** (lisibles par tous, gardés par les
   relais, [décision 0047](../decisions/0047-carnet-public-sur-nostr.md)), qui passent aussi par `nostrLink.ts`.
3. **Le code à 6 chiffres** (`inviteCode.ts`, [décision 0022](../decisions/0022-code-d-invitation-a-6-chiffres.md)) :
   les six chiffres (plus la tranche de 10 minutes en cours) sont transformés, par un calcul volontairement lent
   (**scrypt**), en une **identité de passage** : une adresse de boîte aux lettres que seuls ceux qui connaissent le
   code peuvent retrouver. Celui qui crée le code écoute cette adresse ; celui qui le tape y dépose « c'est moi,
   Isaac » (`pair`) ; le créateur l'ajoute en ami et lui répond depuis sa VRAIE identité (`pair-ok`). Les deux ont
   alors la vraie clé publique de l'autre, sans jamais l'avoir tapée.
4. **Les amis** (`friends.ts`, liste dans `friends.json`) :
   - code permanent : ajouter = envoyer un « bonjour » (`hello`) ; l'autre accepte = « d'accord » (`hello-ok`).
     Le « bonjour » est renvoyé toutes les minutes tant qu'il n'a pas répondu ;
   - **présence** : toutes les minutes (et tout de suite quand quelque chose change), on dit à chaque ami « je suis
     là », avec le jeu en cours et, si on est en partie vocale, son numéro et le nombre de membres (d'où
     « Rejoindre sa partie vocale »), et la **version de son carnet** (`cv`, voir [Carnet de jeux](./carnet.md) : les
     messages `carnet-…` ne sont acceptés que d'un ami). Sans nouvelles depuis 2 min 30 : hors ligne.
5. **La partie vocale** (`party.ts`, [décision 0023](../decisions/0023-parties-vocales-en-maillage.md)) : une partie
   est un simple **numéro tiré au hasard**. Il n'y a pas de chef ni de serveur : **chaque membre est relié en direct
   à chacun des autres** (un « maillage »), 6 personnes au plus.
   - `invite` → l'ami accepte en envoyant `join` (ou `decline`, ou `busy` s'il répond déjà à une autre invitation).
   - À un `join`, on répond par la liste des membres (`roster`) ; le nouveau se relie alors à chacun. La liste est
     redite toutes les 30 s : si deux membres ne se connaissaient pas encore, ils se trouvent.
   - Qui écrit l'**offre** WebRTC ? Toujours celui dont la clé publique est la plus petite ; l'autre lui dit `hi`.
     Sans cette règle, deux PC s'écriraient une offre en même temps et rien ne se connecterait.
   - Un membre pas relié en 25 s est « injoignable » : on réessaie toutes les minutes. La partie s'arrête toute
     seule quand il ne reste plus personne (ni relié, ni invité).
   - Accepter une invitation quand on est déjà en partie = quitter l'ancienne.
6. **La voix** (`voiceWindow.ts`, page `#voice` → `voiceEngine.ts`) : une **fenêtre cachée** prend le micro (une
   seule fois, partagé) et ouvre une liaison **WebRTC** par membre. Offres et réponses passent par la boîte aux
   lettres (`signal`). Pour connaître son adresse vue d'Internet, chaque PC demande à un serveur **STUN** public
   (Google, Cloudflare) : une simple question, aucune voix n'y passe. La voix va ensuite **en direct** d'un PC à
   l'autre, chiffrée, avec la suppression du bruit et de l'écho de Chromium. Le volume de chaque ami est gardé
   (`friendsStore.ts`).
7. **Les messages au joueur** (`notice()` dans `friends.ts`) vont à UN seul endroit : le menu sur le côté s'il est
   ouvert, sinon le hub s'il est à l'écran, sinon la **notification** (`partyToast.ts`). Sa petite fenêtre
   ([toastWindow.ts](../../src/main/toastWindow.ts), page `#toast`) est transparente, « toujours au-dessus », et **ne peut
   pas recevoir le clavier** (le jeu garde la main). Elle est créée quand il y a quelque chose à dire et détruite après.
   Elle n'est sur aucune photo de l'écran (`setContentProtection`) : elle serait restée collée sur la
   [photo du jeu](./bouton-xbox-ps-et-menu-en-jeu.md#le-principe-le-jeu-se-fige-sa-photo-prend-sa-place), une fois partie.
   Elle sert aussi à « Installé, prêt à jouer » ([Installations](./installations.md)) : **une seule carte à la fois**, la
   partie vocale passe devant, et le jeu installé attend son tour.
8. **La page « Amis »** est écrite une seule fois, en morceaux (`panels/friends/`). Le menu sur le côté en montre un à la
   fois (`Friends.tsx`) ; le plein écran en pose deux côte à côte (`FriendsPage.tsx`). Ce que fait un ami, et ce qu'on peut
   lui proposer, vient d'un seul endroit (`friendsKit.ts`) : les deux ne peuvent pas se contredire. Comment une page
   s'ouvre et où « Retour » ramène : [Les pages en plein écran](./pages-en-plein-ecran.md#comment-ca-marche). Les DA de test
   ont leur propre page (`PartyPanel.tsx`), dans leur menu.

## Pièges et choses à savoir

- **La clé secrète ne quitte jamais le PC en clair** : jamais dans Git (règle 1), jamais envoyée telle quelle. Avec un
  [compte Gamer Room](./compte-gamer-room.md), elle part dans un coffre FERMÉ sur le PC (le serveur ne peut pas
  l'ouvrir), et un autre PC la retrouve avec l'e-mail et le mot de passe. Sans compte, si on la perd (réinstallation
  de Windows sans sauvegarder `%APPDATA%\Gamer Room`), on a une nouvelle identité : il faut se réajouter en amis.
- **Le code à 6 chiffres est un petit secret** : qui le connaît pendant ses 10 minutes devient notre ami. C'est
  pour ça qu'il dure peu, qu'il s'annule d'un bouton, et qu'un message prévient à chaque ami ajouté (« Tom est
  maintenant ton ami »). Un inconnu ajouté par erreur se retire en deux clics. Détails : décision 0022.
- **Les deux amis doivent avoir Gamer Room ouverte en même temps** pour le code à 6 chiffres (et pour une
  invitation) : les messages éphémères ne sont pas gardés. Sinon : code permanent.
- **Le numéro d'une partie vaut ticket d'entrée** : les messages d'une partie sont acceptés de quelqu'un qui
  n'est pas notre ami s'il connaît ce numéro (c'est l'ami d'un ami, invité par lui). Une **invitation**, elle,
  n'est acceptée que d'un ami.
- **Chacun est relié à chacun** : à 6, cela fait 5 liaisons par PC. Au-delà, il faudrait un serveur qui mélange
  les voix ; d'où la limite à 6.
- **Certains réseaux bloquent la connexion directe** (école, entreprise, certains partages de connexion 4G/5G) :
  le membre reste « Injoignable ». Il faudrait un relais pour la voix (serveur **TURN**), pas encore fait.
- **Le micro n'est autorisé que dans la fenêtre de la voix** (partition `voice`, `voiceWindow.ts`). Micro absent
  ou bloqué par Windows (Paramètres → Confidentialité → Microphone) : message, la partie s'arrête.
- **Les PC d'une partie connaissent l'adresse internet les uns des autres** (principe d'une connexion directe),
  y compris celle de l'ami d'un ami.
- **La notification ne se montre jamais d'un coup ni ne prend la main** : `focusable: false` et `showInactive()`.
  Sinon un jeu en plein écran serait réduit à chaque message.
- **« La page est chargée » ne veut pas dire « elle écoute »** : envoyée trop tôt, la carte se perdait et rien ne
  s'affichait. La page prévient donc elle-même qu'elle est prête (`toastReady`), et la carte part à ce moment-là.
- **La notification et le menu en jeu suivent la DA choisie** : leurs fenêtres reçoivent les mêmes classes que le hub
  (`theme/look.ts`), habillées par [da-surfaces.css](../../src/renderer/src/theme/da-surfaces.css). Voir
  [Les DA Cinéma et Pop](./da-cinema-et-pop.md).
- Un relais peut répondre « ephemeral: will not be stored » : c'est normal, il transmet quand même.
- Les relais publics peuvent changer ou fermer : la liste est en haut de `nostrLink.ts` (testés le 06/12/2026, et
  encore le 20/12/2026 pour le carnet public).
- **Les relais limitent leur débit** : `relay.damus.io` refuse plus d'environ 8 messages par minute, puis bloque
  celui qui insiste. Un relais qui répond « trop vite » (ou « bloqué ») est laissé tranquille 15 min, pour l'envoi
  comme pour la lecture (« Ne pas fâcher les relais », `nostrLink.ts`) ; les autres relais continuent.
- Testé le 11/12/2026 avec trois copies de Gamer Room sur le même PC (faux micros) : code à 6 chiffres, partie à
  trois dont un « ami d'ami », micro coupé, départ, notifications. **Pas encore essayé entre deux vrais PC** avec
  cette version.

## Pour aller plus loin

- À faire : appuyer sur un bouton pour parler, choisir son micro, un relais TURN de
  secours, répondre à une invitation directement depuis la notification.
- Le choix de Nostr plutôt qu'un serveur à nous : [décision 0027](../decisions/0027-amis-sans-serveur-par-nostr.md).
- Retrouver ses amis sur un autre PC (compte facultatif) : [décision 0050](../decisions/0050-compte-gamer-room.md).
- Les notes et avis partagés entre amis : [Carnet de jeux](./carnet.md).
- Pourquoi une seule page « Amis », et la même à deux endroits : [décision 0075](../decisions/0075-un-volet-et-des-pages.md).
