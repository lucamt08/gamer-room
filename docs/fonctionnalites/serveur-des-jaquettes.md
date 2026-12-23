# Le serveur des jaquettes

**Mots-clés :** serveur, jaquettes sans clé, clé SteamGridDB partagée, Cloudflare, Worker, workers.dev, wrangler,
secret, mise en ligne, deploy, cache du serveur, limite de demandes, rate limit, 429, 502, réponse vide, journal du
serveur, tail, PC d'un ami, premier démarrage

**Fichiers :**
[index.js](../../server/jaquettes/src/index.js) ·
[wrangler.jsonc](../../server/jaquettes/wrangler.jsonc) ·
[verifier.mjs](../../server/jaquettes/verifier.mjs) ·
[artServer.ts](../../src/shared/artServer.ts) ·
[steamgriddb.ts](../../src/main/steamgriddb.ts)

## En une phrase

Un joueur qui n'a pas de clé SteamGridDB reçoit quand même ses jaquettes : Gamer Room les demande à **notre petit
serveur** (chez Cloudflare), qui ajoute la clé de Gamer Room et transmet la demande à SteamGridDB.

## Ce que voit le joueur

- **Rien à configurer.** Sur un PC tout neuf, il ajoute ses jeux (« + Jeux de ce PC ») et les jaquettes arrivent
  toutes seules, 4 à la fois. Pour une bibliothèque de 186 jeux, il faut environ une minute.
- Dans les Paramètres, la clé SteamGridDB est marquée **« Facultative »**. Un joueur qui met **sa** clé ne passe plus
  par le serveur : il ne dépend que de lui.
- Si le serveur est en panne, rien ne casse : les boîtes restent unies, et Gamer Room réessaie au démarrage suivant.

## Comment ça marche

```mermaid
flowchart LR
    A["Gamer Room<br/>(sans clé)"] -- "GET /api/v2/…" --> B["Serveur des jaquettes<br/>(Cloudflare)"]
    B -- "déjà demandé ?" --> C["Réponse gardée<br/>(un jour)"]
    B -- "+ clé de Gamer Room" --> D["SteamGridDB"]
    A -- "télécharge l'image" --> E["Images de SteamGridDB<br/>(sans passer par le serveur)"]
    F["Gamer Room<br/>(avec SA clé)"] -- "directement" --> D
```

### Dans l'appli ([steamgriddb.ts](../../src/main/steamgriddb.ts))

- `call()` choisit : la clé du joueur s'il en a une, sinon le serveur (`ART_SERVER_URL`, dans
  [artServer.ts](../../src/shared/artServer.ts)). Les adresses sont les mêmes (`/api/v2/…`) : seul le début change.
- `canFetchArt()` remplace partout la question « le joueur a-t-il une clé ? » : jaquettes, rattrapage au démarrage
  ([coverCatchUp.ts](../../src/main/coverCatchUp.ts)), images de l'accueil, images animées, jaquettes carrées de Pop.
  Elle répond toujours non pour les faux jeux du [robot testeur](../robot-testeur.md).
- Serveur débordé (réponse **429**) : l'appli attend 20 s et réessaie, deux fois au plus. Serveur en panne (**5xx**) :
  `isFatalArtError` arrête le rattrapage (inutile d'essayer les 100 jeux suivants).
- Après un import, l'interface cherche **4 jaquettes à la fois** (`COVER_SEARCHES_AT_ONCE`,
  [utils.ts](../../src/renderer/src/utils.ts)). Une par une, 186 jeux prenaient 5 minutes.

### Le serveur ([index.js](../../server/jaquettes/src/index.js))

C'est un **Worker Cloudflare** : un petit programme que Cloudflare fait tourner pour nous, gratuit jusqu'à
100 000 demandes par jour (tous les joueurs réunis). Il ne fait que ceci :

1. **Refuser tout ce qui n'est pas prévu.** Seulement lire (`GET`), seulement 5 sortes d'adresses (chercher un jeu
   par son nom, par son numéro Steam, ses jaquettes, ses images de fond, ses logos), seulement les réglages
   `dimensions` et `types`. Personne ne peut donc envoyer, supprimer ou noter des images avec notre clé.
2. **Limiter chaque adresse Internet** à 300 demandes par minute (`LIMITE`, dans
   [wrangler.jsonc](../../server/jaquettes/wrangler.jsonc)). Au-delà : 429.
3. **Garder les bonnes réponses un jour.** Si 50 joueurs ont Fortnite, seul le premier fait travailler SteamGridDB.
4. **Ajouter la clé et transmettre.** La clé est un **secret** rangé chez Cloudflare (`STEAMGRIDDB_KEY`) : jamais dans
   le code, jamais dans Git, jamais envoyée à l'appli.

### Qui s'en occupe

Le serveur est sur le **compte Cloudflare d'Isaac**, à l'adresse
`https://gamer-room-jaquettes.gamer-room.workers.dev`. La clé est celle de son compte SteamGridDB. Les commandes se
lancent dans le dossier `server/jaquettes`, depuis l'onglet Terminal (`npx.cmd` si PowerShell bloque les scripts) :

| Commande | À quoi ça sert |
| --- | --- |
| `node verifier.mjs` | Vérifier le serveur sans rien mettre en ligne (fausses réponses, 9 situations) |
| `npx wrangler login` | Relier l'outil de Cloudflare au compte (ouvre le navigateur, cliquer « Allow » vite : il attend 2 min) |
| `npx wrangler deploy` | Mettre en ligne la nouvelle version du serveur |
| `npx wrangler secret put STEAMGRIDDB_KEY` | Donner ou changer la clé (collée DANS la question, jamais à côté) |
| `npx wrangler tail` | Voir en direct les demandes qui arrivent, et les messages du serveur |

Combien de demandes par jour : tableau de bord Cloudflare → **Workers & Pages → gamer-room-jaquettes → Metrics**.

## Pièges et choses à savoir

::: warning Une réponse VIDE de SteamGridDB ne doit jamais être gardée
Au premier essai (20/12/2026), les jaquettes des jeux Steam arrivaient, mais pas celles des autres (Overwatch,
Hearthstone, Valorant…). SteamGridDB avait répondu « OK » avec une réponse **vide** à leurs recherches par nom, et
le serveur l'avait gardée un jour. L'appli aussi, dans son propre cache de navigateur, car le serveur lui disait de
la garder. Maintenant :
- une réponse qui n'est pas du JSON avec `success` est redemandée une fois, puis refusée (502) et **jamais gardée** ;
- les réponses envoyées à l'appli disent `no-store` : seule la mémoire du serveur garde quelque chose ;
- pour faire oublier au serveur tout ce qu'il a gardé : augmenter `CACHE_VERSION` dans `index.js`, puis
  `npx wrangler deploy`.
:::

- **« Le serveur des jaquettes a un problème de clé » (502)** : SteamGridDB refuse la clé (401). Le journal
  (`npx wrangler tail`) le dit. Une clé SteamGridDB fait 32 caractères : au premier essai, le terminal en montrait 37
  (copier-coller raté). Le serveur retire les espaces autour, mais pas le reste.
- **Coller la clé DANS la question** « Enter a secret value » : collée à côté, elle est tapée comme une commande et
  reste écrite dans l'historique de PowerShell.
- **Les images ne passent pas par le serveur** : SteamGridDB donne leurs adresses, l'appli les télécharge elle-même.
  Le serveur ne transporte que de petites réponses JSON.
- **Le point fragile, c'est SteamGridDB** : toutes les demandes des joueurs sans clé passent par UNE clé. Leurs
  conditions demandent un usage « personnel, non commercial » et ne disent rien du partage d'une clé : leur demander
  sur leur Discord avant de faire connaître Gamer Room. S'ils freinent la clé, les jaquettes arrivent plus tard, rien
  ne casse.
- **Si un jour il y a des milliers de joueurs** : l'offre payante de Cloudflare (quelques dollars par mois), et prendre
  les jaquettes des jeux Steam directement chez Steam, sans SteamGridDB. Voir la
  [fiche 0049](../decisions/0049-serveur-des-jaquettes.md).
- Le serveur n'est **pas** dans l'installateur : il est mis en ligne à part. Changer `index.js` ne change rien pour
  les joueurs tant qu'on n'a pas fait `npx wrangler deploy`.

## Pour aller plus loin

- [Jaquettes (SteamGridDB)](./jaquettes.md) · [Paramètres](./parametres.md) ·
  [Fiche 0049 : un serveur pour les jaquettes](../decisions/0049-serveur-des-jaquettes.md)
