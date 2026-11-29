# Panneau de détails (fiche du jeu, succès)

**Mots-clés :** infos, informations, fiche, description, développeur, éditeur, genres, Metacritic, succès,
trophées, achievements, rareté, Wikipédia, Wikidata, page Steam, hors ligne, cache 7 jours

**Fichiers :**
[GameDetails.tsx](../../src/renderer/src/components/GameDetails.tsx) ·
[gameInfo.ts](../../src/main/gameInfo.ts) ·
[steamStore.ts](../../src/main/steamStore.ts) ·
[wikiInfo.ts](../../src/main/wikiInfo.ts) ·
[httpJson.ts](../../src/main/httpJson.ts) ·
[steamAchievements.ts](../../src/main/steamAchievements.ts) ·
[steamVdf.ts](../../src/main/steamVdf.ts)

## En une phrase

Un clic sur la boîte du centre ouvre la **fiche du jeu** : à gauche le jeu et ses boutons, à droite sa
description (venant de Steam, ou de Wikipédia s'il n'est pas sur Steam) et, pour les jeux Steam, ses **succès**.

## Ce que voit le joueur

- Ouverture : clic sur la boîte du centre, touche `I`, ou bouton View / Share de la manette.
- **À gauche** : la jaquette et les boutons Jouer, Modifier, Jaquette.
- **À droite** :
  - pour tous les jeux : d'où il vient (Steam, Epic…), temps de jeu, dernière partie, taille ;
  - la **fiche** : description, développeur, éditeur, date de sortie, genres, modes de jeu, note Metacritic… ;
  - pour les jeux Steam : les **succès** débloqués ou non, avec leur rareté (« 3,2 % des joueurs »).
- Gauche / droite : jeu précédent / suivant. Échap ou B : fermer.

## Comment ça marche

### Où on cherche la fiche ([gameInfo.ts](../../src/main/gameInfo.ts))

On cherche dans cet ordre et on s'arrête dès qu'on trouve :

```mermaid
flowchart TD
    A{"Jeu Steam ?"} -- oui --> B["Page Steam du jeu<br/>+ succès lus sur le PC"]
    A -- non --> C{"Le même nom<br/>existe sur Steam ?"}
    C -- oui --> D["Page Steam trouvée par le nom<br/>(sans les succès)"]
    C -- non --> E["Wikipédia + Wikidata"]
    B -. "retiré du magasin" .-> E
```

- **Page Steam** ([steamStore.ts](../../src/main/steamStore.ts)) : adresses publiques de Steam, sans clé ni compte.
  On n'envoie que le numéro ou le nom du jeu. La fiche est demandée en français.
- **Wikipédia / Wikidata** ([wikiInfo.ts](../../src/main/wikiInfo.ts)) : pour VALORANT, Fortnite, League of
  Legends… Wikidata (la base de données derrière Wikipédia) donne les infos rangées (développeur, genres,
  note…), Wikipédia donne le premier paragraphe de l'article.

### Les succès ([steamAchievements.ts](../../src/main/steamAchievements.ts))

Ils sont lus **sur le PC**, sans Internet, dans les fichiers de Steam (`appcache\stats`) :

- `UserGameStatsSchema_<jeu>.bin` : la liste des succès du jeu (nom, description, icône) ;
- `UserGameStats_<compte>_<jeu>.bin` : les succès que **tu** as débloqués, avec la date.

Ce sont des fichiers [binaires](../glossaire.md#binaire) au format VDF de Valve, lus octet par octet
([steamVdf.ts](../../src/main/steamVdf.ts)). Seule la **rareté** (le % de joueurs) vient d'Internet.

### Le cache ([httpJson.ts](../../src/main/httpJson.ts))

Les réponses sont gardées **7 jours** dans `%APPDATA%\Gamer Room\game-info\` : la fiche s'affiche tout de suite les
fois suivantes. Sans Internet, on réutilise la dernière fiche connue, même plus vieille.

## Pièges et choses à savoir

- **Recherche Steam par nom** : elle ne répond que si on donne un pays (`cc`). On n'accepte qu'un nom
  **identique** (même règle que pour les doublons), pour ne pas afficher la fiche d'un autre jeu.
- **Wikidata** range beaucoup de noms dans la langue `mul` (« plusieurs langues »). Son numéro Steam est parfois
  faux : on ne s'y fie pas.
- **Wikipédia limite** les programmes à 10 demandes par minute s'ils ne donnent pas de moyen de contact (200 sinon).
  C'est pour ça que `httpJson.ts` envoie l'adresse du projet sur GitHub dans le `User-Agent`. Rien sur l'utilisateur.
- Un jeu Steam **jamais lancé** sur ce PC peut ne pas avoir de fichier de succès : Steam les crée au premier lancement.

## Pour aller plus loin

- [Temps de jeu](./temps-de-jeu.md) : d'où vient le chiffre affiché.
- [Gérer la bibliothèque](./gerer-la-bibliotheque.md) : le bouton Modifier.
