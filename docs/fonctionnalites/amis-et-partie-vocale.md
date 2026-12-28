# Amis et partie vocale : des amis et des parties vocales à plusieurs, sans serveur

**Mots-clés :** amis, liste d'amis, code à 6 chiffres, code d'invitation, code permanent, code ami, demande d'ami,
en ligne, joue à, partie vocale, party, vocal, appel, invitation, inviter, rejoindre, groupe, à plusieurs, maillage,
micro, couper le micro, volume d'un ami, quitter la partie, notification, menu sur le côté, bouton Xbox / PS, Nostr,
relais, WebRTC, STUN, clé publique, clé secrète, npub, chiffrement, NIP-44, pair à pair, scrypt

**Fichiers :**
[friends.ts](../../src/main/social/friends.ts) ·
[party.ts](../../src/main/social/party.ts) ·
[inviteCode.ts](../../src/main/social/inviteCode.ts) ·
[partyToast.ts](../../src/main/social/partyToast.ts) ·
[toastWindow.ts](../../src/main/toastWindow.ts) ·
[ToastWindow.tsx](../../src/renderer/src/components/ToastWindow.tsx) ·
[friendsStore.ts](../../src/main/social/friendsStore.ts) ·
[identity.ts](../../src/main/social/identity.ts) ·
[nostrLink.ts](../../src/main/social/nostrLink.ts) ·
[voiceWindow.ts](../../src/main/social/voiceWindow.ts) ·
[voiceEngine.ts](../../src/renderer/src/voice/voiceEngine.ts) ·
[PartyPanel.tsx](../../src/renderer/src/party/PartyPanel.tsx) ·
[partyIcons.tsx](../../src/renderer/src/party/partyIcons.tsx) ·
[friendCover.ts](../../src/renderer/src/party/friendCover.ts) ·
[chime.ts](../../src/renderer/src/party/chime.ts) ·
[useSocialState.ts](../../src/renderer/src/social/useSocialState.ts) ·
[PartyToast.tsx](../../src/renderer/src/components/PartyToast.tsx) ·
[VoiceBadge.tsx](../../src/renderer/src/components/VoiceBadge.tsx) ·
[OverlayPanel.tsx](../../src/renderer/src/components/OverlayPanel.tsx) (le menu en jeu des DA de test) ·
[party.css](../../src/renderer/src/gamemenu/party.css) (la page dans le menu de la DA principale) ·
[gameOverlay.ts](../../src/main/gameOverlay.ts) ·
[friendsLine.tsx](../../src/renderer/src/floors/friendsLine.tsx) (la ligne Amis du menu sous le carrousel) ·
[friendCall.ts](../../src/renderer/src/floors/friendCall.ts) (rejoindre, inviter, voir son carnet) ·
[TopBar.tsx](../../src/renderer/src/components/TopBar.tsx) ·
[App.tsx](../../src/renderer/src/App.tsx) · [AppConsole.tsx](../../src/renderer/src/AppConsole.tsx) (les DA de test : tuile « Partie vocale » dans « Musique » et dans le menu de Pop, badge, bouton Menu ☰ pour répondre) ·
[main.tsx](../../src/renderer/src/main.tsx)

## En une phrase

La ligne **🎧 Partie vocale** du menu sur le côté (appui long sur le bouton Xbox / PS, **en jeu comme dans le
hub**) réunit tout : on s'ajoute en amis avec un **code à 6 chiffres**, on voit qui est en ligne et à quoi il joue,
et on se parle dans une **partie vocale** jusqu'à 6, façon console. Tout ça **sans serveur à nous** et sans compte
(le [compte Gamer Room](./compte-gamer-room.md), facultatif, sert seulement à retrouver ses amis sur un autre PC).

## Ce que voit le joueur

### Où ça se trouve

- **Appui long sur le bouton Xbox / PS** → menu sur le côté → **Partie vocale**. Pareil en jeu et dans le hub
  (voir [Bouton Xbox / PS et menu en jeu](./bouton-xbox-ps-et-menu-en-jeu.md)). Sous le nom de la ligne : « Avec
  Luca, Tom », « Luca t'invite », « 2 amis en ligne »…
- Dans le hub, la case **Amis** du [bandeau du haut](./etages-du-hub.md) (stick vers le haut) : son tiroir montre
  « Partie vocale » puis les amis en ligne (4 au plus, puis « N autres en ligne »), et un point de couleur s'allume sur
  la case quand un ami est en ligne ou qu'on est invité. Chaque ligne ouvre ce même menu, directement sur la page.
- Dans le hub, la ligne **Amis** du [menu sous le carrousel](./etages-du-hub.md) (stick vers le bas) : un panneau par ami (8 au
  plus, ceux qui jouent d'abord), avec l'image du jeu où il est. A le **rejoint** en vocal, l'**invite**, ou (pas en ligne) ouvre
  son carnet. La ligne du jeu choisi montre aussi les amis qui y ont joué.
- Si une invitation attend, l'appui long ouvre **directement** la page, pour répondre tout de suite.
- Dans la DA principale, le joueur range son [menu en jeu](./menu-en-jeu.md) comme il veut : il peut aussi y mettre
  **Amis** à part. Pendant une partie vocale, « Partie vocale » est toujours là, même retirée : X y coupe le micro sans
  rien ouvrir. Avec **« Un seul trait »**, l'essentiel est posé sur le trait (son micro, ceux de la partie, les amis en
  ligne à inviter ou à rejoindre), qui ondule sous ceux qui parlent ; le reste ouvre la page décrite ici.

### La page « Partie vocale »

- **Ma partie** (quand on est en partie) : les membres (« 3 / 6 »), un **halo vert** autour de celui qui parle,
  « Micro coupé », « Connexion… », « Injoignable ». Deux boutons : **Couper mon micro** et **Quitter**.
  Le micro se coupe aussi d'une touche, sans chercher le bouton (à la manette : voir la légende en bas du menu).
- **Un membre** (on valide sur son nom) : régler **son volume** pour soi, et « Demander en ami » si c'est l'ami d'un ami.
- **Amis** : un rond de couleur avec l'initiale, « En ligne », « Joue à Hades » (avec la jaquette du jeu),
  « En partie vocale (2) », « Hors ligne ». On valide sur un ami pour : **Inviter en partie vocale**,
  **Rejoindre sa partie** (sans attendre d'invitation, s'il est déjà en partie), **Retirer de mes amis**.
- **Invitation reçue** : une carte en haut de la page, « Luca t'invite en partie vocale », Rejoindre / Refuser.
  Un petit son la signale. Sans réponse en 35 s, elle disparaît.
- **Ajouter un ami** :
  - **Créer un code d'invitation** → six chiffres en grand (« 538 598 »), valables **10 minutes**. On le dit à son ami
    (à voix haute, par SMS…). Lui : Partie vocale → Ajouter un ami → **J'ai un code**, il tape les six chiffres sur
    le pavé (manette, souris ou touches du clavier) : on est amis **tout de suite, des deux côtés**. Le même code
    peut servir à plusieurs amis pendant ses 10 minutes.
  - **Code permanent** : l'ancien long code « npub1… », pour un ami qui n'a pas Gamer Room ouverte maintenant.
    « Copier mon code permanent » / « Coller le code d'un ami » (presse-papiers) ; lui devra accepter la demande.
- **Mon profil** : son pseudo (le nom de la session Windows au départ), modifiable, clavier à l'écran à la manette.

### En dehors de la page

- **Dans le hub** : une carte de verre en haut à droite (partie en cours avec les noms, ou invitation avec
  Rejoindre / Refuser à la souris). Un clic dessus ouvre la page.
- **En jeu, ou hub caché** : une **notification** en haut à droite de l'écran, par-dessus le jeu (« Luca t'invite
  en partie vocale », « Tom a rejoint la partie vocale », « Luca a quitté la partie vocale »…). Elle ne prend
  jamais la main au jeu. Pour répondre : appui long sur le bouton Xbox / PS, ou un clic sur la notification. Elle dit
  l'un ou l'autre selon l'appareil utilisé (« Clique ici pour répondre » à la souris).
- La partie **continue** quand on ferme le menu, pendant qu'on joue, et même si le hub est fermé.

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
     « Rejoindre sa partie »), et la **version de son carnet** (`cv`, voir [Carnet de jeux](./carnet.md) : les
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
8. **Le menu sur le côté** (`gameOverlay.ts` ; `gamemenu/` dans la DA principale, `OverlayPanel.tsx` dans les DA de
   test) accueille la page (`PartyPanel.tsx`), la même partout : seule son allure change (`party.css`). Ouvert
   alors que le hub est à l'écran, c'est le « menu du hub » : il ne fige aucun jeu et rend la main au hub.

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
- **La notification et la page « Partie vocale » du menu en jeu suivent la DA choisie** (Cinéma, Pop ou celle
  d'origine) : leurs fenêtres reçoivent les mêmes classes que le hub (`theme/look.ts`), habillées par
  [da-surfaces.css](../../src/renderer/src/theme/da-surfaces.css). Voir [Les DA Cinéma et Pop](./da-cinema-et-pop.md).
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
- Discord reste disponible dans [Musique et vocal](./musique-et-vocal.md).
- Les notes et avis partagés entre amis : [Carnet de jeux](./carnet.md).
