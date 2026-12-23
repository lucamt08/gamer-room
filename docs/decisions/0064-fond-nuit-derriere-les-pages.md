# 0064. Derrière le Carnet et le Magasin, le fond animé prend les couleurs de « Nuit »

- **Date :** 23/12/2026
- **Statut :** Acceptée
- **Qui :** Isaac

## Contexte

Le Carnet et le Magasin sont posés directement sur le fond animé du hub
([décision 0046](./0046-pages-sur-le-fond-anime-sans-voile.md)). Pour que les petits textes se lisent, un calque fixe à
moitié transparent (`.hub-pages-calm`) rendait ce fond moins éclatant. Mais il gardait ses couleurs : avec « Braise », le
Magasin restait posé sur des ondes rouges et orange.

Isaac veut garder le fond animé derrière ces deux pages, mais qu'il passe tout seul en sombre : la dernière couleur des
Paramètres, « Nuit » (presque noir).

## Décision

**Sur le Carnet et le Magasin, le même fond animé continue, aux couleurs de « Nuit ».** Il reprend les siennes en revenant
sur les jeux. Le réglage du joueur ne change pas.

- C'est le moteur du fond qui change de couleurs (`night` dans `LavaBackground.tsx`), en glissant pendant que la page
  glisse, plus vite que d'un jeu à l'autre (`PAGE_COLOR_PACE`).
- Le calque `.hub-pages-calm` est supprimé : il ne sert plus. Cette fiche remplace donc la **règle 4** de la décision 0046.
  Ses trois autres règles restent valables.
- Avec une image du jeu derrière le carrousel, le fond animé est caché et en pause dessous : ses couleurs changent alors
  d'un coup, sans que ça se voie. Au retour, il attend que l'image soit revenue par-dessus lui (1,1 s).

## Alternatives écartées

- **Garder aussi le calque par-dessus « Nuit »** : le fond serait presque invisible, alors qu'on veut le voir bouger.
- **Changer la palette de toute l'appli** (`applyColors`) sur ces pages : le réglage enregistré et les autres fenêtres
  (rideau, menu en jeu) auraient suivi. Seul le fond doit changer.

## Conséquences

- ✅ Le texte des deux pages est toujours sur un fond sombre, quelle que soit la couleur choisie ou le jeu.
- ✅ Un calque de moins à dessiner et à synchroniser avec l'image du jeu.
- ⚠️ Changer la couleur du fond dans les Paramètres depuis le Carnet ou le Magasin ne se voit qu'en revenant aux jeux.
- ⚠️ Changer les couleurs de « Nuit » dans `palettes.ts` change aussi le fond de ces deux pages (`NIGHT_BACKGROUND`).

## Liens

- Fichiers concernés : `src/renderer/src/lava/LavaBackground.tsx`, `src/renderer/src/lava/LavaRenderer.ts`,
  `src/renderer/src/App.tsx`, `src/shared/palettes.ts`
- Pages de la doc : [Les pages du hub](../fonctionnalites/pages-du-hub.md), [Apparence](../fonctionnalites/apparence.md)
