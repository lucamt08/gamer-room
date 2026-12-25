# 0054. « Installer » : une seule fenêtre, la bonne

- **Date :** 22/12/2026
- **Statut :** Acceptée, remplacée en partie par la [0070](./0070-carte-installer-miroir-du-magasin.md) : le joueur voit
  maintenant une carte de Gamer Room. Cette fiche vaut encore quand la vraie fenêtre est montrée.
- **Qui :** Isaac

## Contexte

« Installer » quand Steam est **fermé** : Steam démarre, et ses fenêtres défilaient dans le panneau, chacune d'une taille
différente, avant la bonne. Avec Epic, la petite boîte du téléchargement arrivait avec toute la fenêtre du launcher
derrière. Isaac : « c'est pas très joli et pro, il faut que ça affiche seulement la fenêtre de téléchargement ».

## Décision

Le joueur ne voit qu'**une** fenêtre : celle où l'on choisit d'installer.

- **Magasin fermé** : Gamer Room reconnaît la fenêtre attendue à des **signes** (sa taille, son cadre, son titre qui ne
  parle pas de Steam) et la montre presque tout de suite. Les autres restent cachées, sauf si elles **restent** : le
  magasin demande alors quelque chose au joueur.
- **Epic** : sa boîte est repérée sur une photo de sa fenêtre. La fenêtre est rétrécie autour, et le masque du panneau
  cache le reste. Boîte pas reconnue : la fenêtre est montrée en entier, comme avant.
- **Battle.net et Riot** n'ont pas de petite boîte : leur grande fenêtre reste affichée, mais seule.

## Alternatives écartées

- **Attendre que le magasin ait fini de démarrer** (4 s sans nouvelle fenêtre) : essayé, ça marchait, mais 7 s
  d'attente avec Steam. Trop long pour Isaac.
- **Découper la fenêtre d'Epic** (`SetWindowRgn`) : Windows 11 peint en noir la partie coupée
  (voir [0016](./0016-vitrine-masque-et-photo.md)).
- **Dessiner notre propre boîte et cliquer dans Epic à la place du joueur** : il faudrait cliquer « Installer » pour
  lui. Gamer Room ne lance jamais un téléchargement de lui-même. *(Isaac a changé d'avis deux jours plus tard : c'est la
  [0070](./0070-carte-installer-miroir-du-magasin.md). « Installer » n'est appuyé dans le magasin qu'après le clic du joueur.)*
- **Garder Riot réduit au lieu de le fermer**, pour que la deuxième fois soit rapide : Riot resterait dans la barre des
  tâches. Isaac a préféré laisser comme ça.

## Conséquences

- ✅ Une seule fenêtre, et elle arrive plus tôt : Steam fermé en 4 s environ au lieu de 7, Epic en moins de 3 s.
- ⚠️ La boîte d'Epic est reconnue à ses **couleurs** : si Epic change son dessin, on revient à la grande fenêtre. À revoir
  alors dans `epicInstallBox.ts`.
- ⚠️ La taille de la fenêtre d'Epic est changée puis **rendue** : tout ce qui quitte le panneau doit passer par
  `giveSizeBack`.
- ⚠️ Ce qui suit un vrai clic sur « Installer » chez Epic n'est pas testé par le robot.

## Liens

- Fichiers concernés : `src/main/launcherEmbed.ts`, `src/main/epicInstallBox.ts`, `src/main/panelMask.ts`,
  `src/main/splashGuard.ts`
- Page de la doc : [Le panneau des fenêtres](../fonctionnalites/panneau-des-fenetres.md)
