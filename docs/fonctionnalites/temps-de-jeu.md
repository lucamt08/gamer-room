# Temps de jeu (et mode arrière-plan)

**Mots-clés :** heures de jeu, playtime, compteur, dernière partie, Joué hier, Steam localconfig.vdf, compter en
dehors de l'appli, icône près de l'horloge, zone de notification, tray, démarrer avec Windows, --hidden, croix du hub

**Fichiers :**
[playtimeTracker.ts](../../src/main/playtimeTracker.ts) ·
[steamPlaytime.ts](../../src/main/steamPlaytime.ts) ·
[playtime.ts](../../src/shared/playtime.ts) ·
[background.ts](../../src/main/background.ts) ·
[hub.ts](../../src/main/hub.ts)

## En une phrase

Toutes les 10 secondes, Gamer Room regarde quels programmes sont ouverts sur le PC. Si un jeu de la bibliothèque
tourne, il ajoute le temps à son compteur, **peu importe comment le jeu a été lancé**. Pour les jeux Steam, il affiche
plutôt le chiffre de Steam.

## Ce que voit le joueur

- Sur la boîte et dans les détails : « 12 h de jeu · Joué hier ».
- Avec le réglage **« Compter aussi sans Gamer Room »** (Paramètres → Jeux ; allumé au départ) :
  - Gamer Room **démarre avec Windows**, sans ouvrir de fenêtre ;
  - une **icône près de l'horloge** : clic = ouvrir le hub, clic droit → « Language » (changer de [langue](./langues.md)) et
    « Quitter Gamer Room » ;
  - la **croix** du hub ferme la fenêtre, mais Gamer Room continue de compter.

## Comment ça marche

### Le compteur ([playtimeTracker.ts](../../src/main/playtimeTracker.ts))

1. Toutes les 10 s, on liste les programmes ouverts (comme le Gestionnaire des tâches).
2. Pour chaque jeu, on reconnaît son programme :
   - par son **vrai `.exe`** (`realExePath`) ;
   - sinon par son **dossier** d'installation, en ignorant les launchers, outils de plantage, anti-triche…
3. Le temps écoulé s'ajoute au compteur du jeu.
4. On enregistre dans `library.json` **chaque minute** et à la fin de chaque partie. En cas de plantage ou de coupure
   de courant, on perd au pire une minute.

On ne touche **jamais** au jeu : on regarde seulement s'il est ouvert.

### Les jeux Steam ([steamPlaytime.ts](../../src/main/steamPlaytime.ts))

Steam garde son propre temps de jeu dans `Steam\userdata\<compte>\config\localconfig.vdf` (minutes et dernière
partie de chaque jeu). Le compte connecté est noté dans le registre (`ActiveUser`).

Quel chiffre afficher ? ([playtime.ts](../../src/shared/playtime.ts))

| Jeu | Chiffre affiché |
| --- | --- |
| Steam (fichier lisible) | Celui de **Steam** (il compte toutes les parties, même lancées depuis Gamer Room) |
| Autre, ou fichier Steam illisible | Le **compteur** de Gamer Room |

On **n'additionne jamais** les deux : sinon les parties seraient comptées deux fois.

### Le mode arrière-plan ([background.ts](../../src/main/background.ts))

- Démarrage avec Windows : `app.setLoginItemSettings`, avec l'argument `--hidden` (on démarre sans ouvrir le hub).
  **Seulement pour l'appli installée** : en développement (`npm run dev`), ce n'est pas activé.
- Le hub fermé est **détruit** (pour libérer la mémoire) et recréé quand on le rouvre (voir
  [Le hub](./hub-et-barre-des-taches.md)).
- Pendant une partie, l'icône près de l'horloge apparaît de toute façon, pour pouvoir revenir à Gamer Room.

## Pièges et choses à savoir

- **Epic** ne garde pas le temps de jeu sur le PC (seulement sur ses serveurs, avec le compte connecté) : pour Epic,
  c'est le compteur de Gamer Room qui compte. **Riot** non plus.
- Le temps passé dans un **launcher** (le salon de League of Legends…) ne compte pas.
- **Steam note « dernière partie : maintenant » en INSTALLANT un jeu** : à peine installé, il disait « Joué aujourd'hui ».
  Gamer Room regarde donc aussi le fichier du jeu (`appmanifest`), qui ne se trompe pas, et si le temps de jeu a bougé
  (`isRealPlay`, [playtimeTracker.ts](../../src/main/playtimeTracker.ts)).
- On peut régler un **temps de départ**, en heures, pour reprendre un compteur d'ailleurs :
  [Réglages du jeu](./gerer-la-bibliotheque.md) → Pour les curieux → « Temps de jeu déjà joué ». (Pas pour un jeu dont le temps
  vient de Steam.)

## Pour aller plus loin

- [Panneau de détails](./panneau-de-details.md) · [Paramètres](./parametres.md)
