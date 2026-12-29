# Nouveautés : promos, jeux gratuits, sorties, actus

**Mots-clés :** nouveautés, promos, soldes, réductions, jeux gratuits, Epic, Steam, sorties, à venir, actus,
articles, flux RSS, lecteur, WebContentsView, news, prix, monnaie

**Fichiers :**
[news.ts](../../src/main/news/news.ts) ·
[steamNews.ts](../../src/main/news/steamNews.ts) ·
[epicFree.ts](../../src/main/news/epicFree.ts) ·
[gamingArticles.ts](../../src/main/news/gamingArticles.ts) ·
[newsReader.ts](../../src/main/news/newsReader.ts) ·
[httpJson.ts](../../src/main/httpJson.ts) ·
[NewsPanel.tsx](../../src/renderer/src/components/NewsPanel.tsx) ·
[NewsCards.tsx](../../src/renderer/src/components/NewsCards.tsx) ·
[NewsReader.tsx](../../src/renderer/src/components/NewsReader.tsx) ·
[NewsRow.tsx](../../src/renderer/src/floors/NewsRow.tsx) (la ligne « Nouveautés » du menu sous le hub)

## En une phrase

La fenêtre **Nouveautés** montre ce qui se passe en ce moment dans le jeu vidéo, sans quitter Gamer Room.

## Ce que voit le joueur

**Pour l'ouvrir** : la ligne « Nouveautés » du [menu sous le hub](./etages-du-hub.md). Elle n'y est pas au départ, on l'ajoute avec
« Personnaliser ». Ses cartes (Jeux gratuits, Promos Steam, Actus, Sorties, et « Toutes les nouveautés » quand il reste de la place)
ouvrent toutes la même fenêtre. (Dans les [DA de test](./accueil.md), chaque vignette de la section « Nouveautés » ouvre tout de
suite son jeu ou son article.)

La fenêtre a le même format qu'une [page en plein écran](./pages-en-plein-ecran.md), et quatre onglets (**LB / RB** à la manette
pour en changer) :

| Onglet | Contenu |
| --- | --- |
| Promos Steam | Les meilleures ventes en réduction, avec le prix dans **sa monnaie** |
| Gratuits Epic | Les jeux offerts cette semaine, et ceux de la semaine prochaine |
| Sorties | Les jeux attendus sur Steam, puis les sorties récentes populaires |
| Actus | Les derniers articles de sites de jeux vidéo **dans la langue du joueur** |

La croix / le stick choisissent une carte, **A** l'ouvre, **B** ferme. Un jeu **Steam** s'ouvre sur sa page dans
Steam, dans le [panneau des fenêtres](./panneau-des-fenetres.md) (on peut l'acheter avec son compte) ; si Steam n'est
pas installé, sa page web s'affiche dans le lecteur. Un jeu **Epic** ou un **article** s'ouvre dans le **lecteur**,
au milieu de la fenêtre : haut / bas font défiler la page, **B** revient à la liste.

## Comment ça marche

- **Les infos** viennent d'adresses publiques, sans clé ni compte : la recherche du magasin Steam, la liste des
  jeux offerts d'Epic, et les flux RSS de trois sites de jeux vidéo par langue (en français : Jeuxvideo.com,
  Gamekult et Gameblog). Le pays vient de Windows, pas de la [langue](./langues.md) choisie : prix et promos restent
  ceux du joueur. Les DLC sont écartés, et les jeux sexuels, trolls ou politiques aussi : le même tri que le
  [Magasin](./magasin.md) ([décision 0056](../decisions/0056-tri-des-jeux-proposes.md)).
- **Un seul paquet** : [news.ts](../../src/main/news/news.ts) rassemble tout et le garde **15 minutes** en
  mémoire (rouvrir est instantané ; « ↻ Actualiser » le redemande). Une partie qui échoue (site en panne, pas d'Internet)
  donne une liste vide : le reste s'affiche quand même. Si tout est vide, rien n'est gardé : on réessaie à l'ouverture
  suivante.
- **Le lecteur** est une petite page web posée dans la fenêtre du hub ([newsReader.ts](../../src/main/news/newsReader.ts)),
  isolée de Gamer Room : pas de Node, pas de `window.api`, bac à sable, et ses propres cookies. Seules les adresses
  `http(s)` s'ouvrent, et un lien « nouvel onglet » s'ouvre dans le même lecteur.
- **Le chemin d'un clic** : interface (`window.api.news…`) → [preload](../../src/preload/index.ts) → canaux
  `news:…` ([ipc.ts](../../src/main/ipc.ts)) → `main/news/`.

## Pièges et choses à savoir

- **Un clic à la souris dans le lecteur** donne la main à la page, et le hub ne lit plus la manette : dès qu'un
  bouton de la manette bouge, la main est redonnée au hub. Échap dans la page = retour à la liste.
- Ces adresses ne sont pas des interfaces officielles : elles peuvent changer. L'ancienne adresse Epic sans
  « `.ak` » n'existe plus. Un site qui ne répond pas est simplement absent.
- **Un site peut donner deux fois le même article** (Hobby Consolas) : une adresse = un seul article dans la liste.
- **Langue changée pendant le téléchargement** : les infos arrivent dans l'ancienne, elles sont redemandées.
- Pour **ajouter un site d'actus** : son nom et l'adresse de son flux RSS dans `FEEDS`, à la bonne langue
  ([gamingArticles.ts](../../src/main/news/gamingArticles.ts)).
- Les fenêtres d'autres programmes (page Steam) vont toujours dans le panneau, jamais « à l'ancienne ».

## Pour aller plus loin

- [Panneau des fenêtres](./panneau-des-fenetres.md) · [Navigation](./navigation.md) ·
  [Magasin](./magasin.md) (il se sert des mêmes listes Steam : `storeItems`, `toNewsGame`, `toListedGame`, `steamList`)
