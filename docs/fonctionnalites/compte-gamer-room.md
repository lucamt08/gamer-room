# Le compte Gamer Room : retrouver ses amis sur un autre PC

**Mots-clés :** compte, compte Gamer Room, e-mail, mot de passe, inscription, connexion, se connecter, déconnexion,
mot de passe oublié, code reçu par mail, code de secours, coffre, coffre chiffré, clé des amis, identité, autre PC,
réinstaller, retrouver ses amis, effacer le compte, serveur des comptes, Cloudflare, D1, Resend, gamer-room.com,
scrypt, preuve, HKDF, AES-GCM, safeStorage, jeton, Plus tard, facultatif

**Fichiers :**
[account.ts](../../src/main/account/account.ts) ·
[accountCrypto.ts](../../src/main/account/accountCrypto.ts) ·
[accountApi.ts](../../src/main/account/accountApi.ts) ·
[accountStore.ts](../../src/main/account/accountStore.ts) ·
[accountStatus.ts](../../src/main/account/accountStatus.ts) ·
[accountSync.ts](../../src/main/account/accountSync.ts) ·
[vaultContent.ts](../../src/main/account/vaultContent.ts) ·
[identity.ts](../../src/main/social/identity.ts) ·
[friendsStore.ts](../../src/main/social/friendsStore.ts) ·
[GamerRoomAccount.tsx](../../src/renderer/src/components/GamerRoomAccount.tsx) ·
[inside.tsx](../../src/renderer/src/panels/settings/inside.tsx) · [live.tsx](../../src/renderer/src/panels/settings/live.tsx)
(dans la page Paramètres) ·
[AccountsSettings.tsx](../../src/renderer/src/components/AccountsSettings.tsx) (dans les DA de test) ·
[accountServer.ts](../../src/shared/accountServer.ts) ·
[index.js](../../server/comptes/src/index.js) ·
[inscription.js](../../server/comptes/src/inscription.js) ·
[connexion.js](../../server/comptes/src/connexion.js) ·
[oubli.js](../../server/comptes/src/oubli.js) ·
[moi.js](../../server/comptes/src/moi.js) ·
[sessions.js](../../server/comptes/src/sessions.js) ·
[codes.js](../../server/comptes/src/codes.js) ·
[mails.js](../../server/comptes/src/mails.js) ·
[langues.js](../../server/comptes/src/langues.js) ·
[accountServerTexts.ts](../../src/main/account/accountServerTexts.ts) ·
[limites.js](../../server/comptes/src/limites.js) ·
[outils.js](../../server/comptes/src/outils.js) ·
[schema.sql](../../server/comptes/schema.sql) ·
[wrangler.jsonc](../../server/comptes/wrangler.jsonc) ·
[verifier.mjs](../../server/comptes/verifier.mjs) ·
[package.json](../../server/comptes/package.json)

## En une phrase

Un compte **facultatif** (e-mail + mot de passe) qui garde, dans un **coffre fermé sur le PC**, la clé des amis et la
liste d'amis : sur un autre PC, ou après avoir réinstallé Gamer Room, on se connecte et on retrouve les mêmes amis.

## Ce que voit le joueur

- **Au premier démarrage**, l'étape « Compte » propose de créer son compte, de retrouver le sien, ou **« Plus tard »**
  (voir [Le premier démarrage](./premier-demarrage.md)). Sans compte, tout marche comme avant : les amis, la voix et
  le Carnet n'en ont pas besoin.
- **Dans Paramètres → Compte**, la ligne « Compte Gamer Room » dit si ce PC est connecté, et ouvre une page qui fait la même
  chose. Une fois connecté, on peut y changer de mot de passe, faire un nouveau code de secours, se déconnecter, effacer le
  compte. (Dans les [DA de test](./da-cinema-et-pop.md) : la rubrique « Comptes ».)
- **Créer un compte** : l'e-mail et un mot de passe (deux fois) → un **code à 6 chiffres** arrive par mail (expéditeur
  `compte@mail.gamer-room.com`) → le pseudo → le **code de secours** (20 caractères, montré UNE seule fois : à noter).
- **Se connecter sur un autre PC** : e-mail + mot de passe. Si ce PC avait une autre identité d'amis, Gamer Room
  demande d'abord (s'il y avait des amis), puis **redémarre** pour prendre celle du compte.
- **Mot de passe oublié** : un code par mail, puis un nouveau mot de passe et le code de secours. Sans le code de
  secours, le compte continue, mais avec l'identité et les amis de CE PC (les amis du coffre sont perdus).

## Comment ça marche

```mermaid
flowchart LR
    A["Mot de passe<br/>(reste sur le PC)"] -- "scrypt (lent)" --> B["Maître"]
    B -- "HKDF « preuve »" --> C["Preuve<br/>(envoyée)"]
    B -- "HKDF « coffre »" --> D["Clé du mot de passe<br/>(jamais envoyée)"]
    D -- "ferme" --> E["Coffre :<br/>clé des amis, pseudo, amis"]
    F["Code de secours"] -- "ferme aussi" --> E
    C --> G["Serveur des comptes<br/>(Cloudflare)"]
    E -- "fermé" --> G
```

### Sur le PC ([accountCrypto.ts](../../src/main/account/accountCrypto.ts))

1. **Le mot de passe ne part jamais sur Internet.** Un calcul exprès lent (**scrypt**, environ 0,5 s, dans un autre fil)
   en tire un « maître », et du maître deux choses (**HKDF**) : la **preuve**, envoyée au serveur, et la **clé du
   mot de passe**, jamais envoyée. Le « sel » du calcul est fait de l'adresse e-mail : l'appli n'a rien à demander au
   serveur avant (sinon il dirait quelles adresses ont un compte).
2. **Le coffre** (`{ v: 1, pub, mdp, secours, contenu }`) : le contenu ([vaultContent.ts](../../src/main/account/vaultContent.ts) :
   clé secrète des amis, pseudo, liste d'amis) est compressé puis fermé (**AES-256-GCM**) par une clé du coffre tirée
   au hasard. Cette clé est rangée deux fois dans le coffre : fermée par la clé du mot de passe (`mdp`) et par celle
   du code de secours (`secours`). Deux clés, comme une porte avec deux serrures.
3. **La connexion de ce PC** ([accountStore.ts](../../src/main/account/accountStore.ts)) est dans `userData/account.json` :
   le jeton et la clé du coffre y sont **chiffrés par Windows** (`safeStorage` : seule la session Windows du joueur
   peut les relire). Le mot de passe et le code de secours ne sont jamais gardés.
4. **Le coffre reste à jour tout seul** ([accountSync.ts](../../src/main/account/accountSync.ts)) : un ami ajouté ou
   un pseudo changé → coffre refermé et renvoyé 5 s plus tard ; au démarrage, toutes les 30 min et à l'ouverture de
   Paramètres → Compte, on regarde si un autre PC du compte l'a changé.
5. **Prendre l'identité du compte** ([identity.ts](../../src/main/social/identity.ts),
   [friendsStore.ts](../../src/main/social/friendsStore.ts)) : l'ancienne identité et l'ancienne liste sont gardées à
   côté (`*.avant-compte.json`), puis Gamer Room redémarre (les amis, la voix et le Carnet ont démarré avec l'ancienne).

### Le serveur ([server/comptes](../../server/comptes/src/index.js))

Un **Worker Cloudflare** (comme le [serveur des jaquettes](./serveur-des-jaquettes.md)) avec sa base de données
**D1** en Europe ([schema.sql](../../server/comptes/schema.sql)). Adresse : `https://gamer-room-comptes.gamer-room.workers.dev`
([accountServer.ts](../../src/shared/accountServer.ts)). Il garde l'e-mail, le pseudo, l'**empreinte** de la preuve, et
le coffre **fermé**, qu'il ne peut pas ouvrir. Pour le reste, seulement des empreintes (codes, jetons).

- **Les adresses** : `/inscription` (+ `/code`), `/connexion`, `/deconnexion`, `/mot-de-passe`, `/moi` (lire,
  changer, effacer), `/oubli` (+ `/code`, `/nouveau`). Tout est décrit en tête d'[index.js](../../server/comptes/src/index.js).
- **Les mails** partent par **Resend**, depuis notre nom de domaine `gamer-room.com`
  ([mails.js](../../server/comptes/src/mails.js)), dans la langue de l'appli
  ([langues.js](../../server/comptes/src/langues.js)) : elle l'annonce dans l'en-tête `Accept-Language`. Sans elle (vieille
  version de l'appli) : en français.
- **Les messages d'erreur** partent toujours en français : l'appli les reconnaît et les traduit elle-même
  ([accountServerTexts.ts](../../src/main/account/accountServerTexts.ts)). Un nouveau message du serveur s'ajoute là
  aussi ; `npm run langues` le réclame.
- **Les protections** : 60 demandes par minute et par adresse Internet (5 pour celles qui envoient un mail) ; codes
  valables 10 min, 5 essais ; 10 mots de passe faux par quart d'heure pour une adresse e-mail ; 4 mails par quart
  d'heure vers une même adresse, 90 par jour en tout (Resend gratuit : 100) ; la même réponse qu'une adresse ait un
  compte ou non ; 10 PC connectés au plus, connexion oubliée après 180 jours ; nettoyage chaque nuit.

### Qui s'en occupe

Le serveur est sur le **compte Cloudflare d'Isaac**. Les commandes se lancent dans `server/comptes`, depuis l'onglet
Terminal (`npx.cmd` si PowerShell bloque les scripts) :

| Commande | À quoi ça sert |
| --- | --- |
| `node verifier.mjs` | Jouer toute la vie d'un compte sans Cloudflare ni vrais mails (fausse base, faux Resend) |
| `npx wrangler dev --var MAILS:journal` | Un serveur d'essai sur le PC : les mails s'écrivent dans le terminal |
| `npx wrangler deploy` | Mettre en ligne la nouvelle version |
| `npx wrangler secret put RESEND_KEY` | Donner ou changer la clé de Resend (collée DANS la question, jamais à côté) |
| `npx wrangler d1 execute gamer-room-comptes --remote --file schema.sql` | Créer les tables (une seule fois) |
| `npx wrangler tail` | Voir en direct ce que dit le serveur (jamais d'adresse, de code ni de jeton) |

## Pièges et choses à savoir

::: warning Le serveur ne doit jamais pouvoir ouvrir le coffre
Le mot de passe, la clé du mot de passe et le code de secours restent sur le PC. Changer le calcul (scrypt, HKDF, le
format du coffre) casse TOUS les comptes existants : l'appli et le serveur suivent le même « contrat », écrit en tête
d'[index.js](../../server/comptes/src/index.js) et d'[accountCrypto.ts](../../src/main/account/accountCrypto.ts).
:::

- **Rien de personnel dans le journal** : ni l'adresse e-mail, ni le mot de passe, ni un code, ni un jeton, ni le
  coffre ([accountApi.ts](../../src/main/account/accountApi.ts) n'écrit rien de ce qui part ou arrive).
- **Le code de secours n'est montré qu'une fois.** Perdu, on en refait un dans Paramètres → Compte (il faut être
  connecté). Mot de passe ET code de secours perdus : le compte se récupère par mail, mais les amis du coffre non.
- **Champ e-mail en `type="text"`** : le [clavier virtuel](./recherche-et-clavier-virtuel.md) ne s'ouvre pas sur
  `type="email"`. Jamais de bouton grisé : la manette ne peut pas l'atteindre (pendant une demande, le bouton dit « … »).
- **Changer le serveur ne change rien pour les joueurs** tant qu'on n'a pas fait `npx wrangler deploy`. Il n'est pas
  dans l'installateur.
- **Mails** : 90 par jour au plus. Au-delà, l'inscription répond « réessaie demain ». Si Gamer Room grandit : l'offre
  payante de Resend.
- **Le nom de domaine `gamer-room.com`** est à renouveler chaque année : sans lui, plus aucun mail ne part.

## Pour aller plus loin

- Pourquoi un serveur, alors que les amis n'en avaient pas : [fiche 0050](../decisions/0050-compte-gamer-room.md).
- Les amis eux-mêmes : [Amis et partie vocale](./amis-et-partie-vocale.md) · le premier démarrage :
  [Le premier démarrage](./premier-demarrage.md) · [Paramètres](./parametres.md).
- À faire : une photo de profil (le serveur la garde déjà : un recadrage d'une image de jeu).
