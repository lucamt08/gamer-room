# 0046. Le Carnet et le Magasin sont posés sur le fond animé, net, sans voile

- **Date :** 20/12/2026
- **Statut :** Acceptée ; la règle 4 (ondes adoucies par un calque) est remplacée par la
  [décision 0064](./0064-fond-nuit-derriere-les-pages.md)
- **Qui :** Isaac

## Contexte

Depuis la [décision 0043](./0043-magasin-et-carnet-en-pages.md), le Carnet et le Magasin sont des pages en plein
écran, à gauche et à droite des jeux. Chaque page avait son **voile** (`.cnp-veil`, `.shp-veil`) : une grande surface
teintée posée sur le fond animé, pour que le texte reste lisible.

Isaac a signalé deux choses :

- un **« flou bizarre »**, bleuté ou orangé, derrière le texte du Carnet et du Magasin ;
- une **bande verticale** qui traversait l'écran pendant le glissement d'une page à l'autre : c'était le **bord** du
  voile, qui glissait avec sa page.

## Décision

**Les pages sont posées sur le fond animé du hub, net, sans voile qui glisse avec elles.** Le fond animé ne bouge
pas ; seul le contenu des pages glisse dessus. Il y est seulement **adouci**, par un calque fixe (règle 4).

Quatre règles en découlent (`pages.css`, `shopPage.css`, `carnetPage.css`, `App.tsx`) :

1. **Jamais de voile, ni de grande surface sombre ou teintée, ni d'ombre en dégradé sur toute la largeur dans une
   page.** Elle glisserait avec la page, et son bord se verrait.
2. **Un bord qui s'efface se fait avec un masque** (`mask-image`) posé sur ce qu'on efface : la grande image du
   Magasin (à gauche, en bas, un peu en haut), le bas des rangées, le haut de la fiche d'un jeu, le bas du Carnet.
   Un masque ne pose aucune couleur : il n'a donc pas de bord à montrer.
3. **Le texte se lit grâce à une ombre portée douce** sous les lettres (`--page-text-shadow`, sur `.hub-page`) : sur
   une onde claire du fond, les lettres gardent un contour sombre ; sur un fond sombre, elle ne se voit pas.
4. **Les ondes sont adoucies par un calque FIXE**, hors des pages (`.hub-pages-calm`, entre la lave et l'image du
   jeu) : la couleur du fond de la palette, presque noire dans toutes, à moitié transparente (`--pages-calm: 0.5`).
   Il arrive et repart en fondu pendant que le contenu glisse : il n'a jamais de bord à l'écran. Jamais teinté
   (sinon le « flou » coloré revient). Sur le fond « Pénombre », déjà presque noir : pas d'adoucissement.

Quand la fiche d'un jeu s'ouvre dans le Magasin, la grande image ne disparaît pas sous un voile : elle baisse
elle-même (opacité 0,3).

## Alternatives écartées

- **Garder un voile par page, plus opaque** : le flou teinté part, mais pas la bande verticale (le voile glisse
  toujours), et on perd le fond animé.
- **Un fond uni et fixe sous les deux pages** (une surface de la couleur de fond de la palette, qui arrive en fondu
  et ne glisse pas) : essayé en premier. Plus de bande ni de flou, mais Isaac l'a refusé : « un peu sombre », il veut
  garder le fond animé derrière le Carnet et le Magasin.
- **Le fond animé tel quel, sans rien** : essayé juste après. Isaac a trouvé le texte « peu lisible » : les fines
  lignes claires des Ondes brouillaient les petits textes gris, même avec l'ombre portée. D'où le calque fixe, à
  moitié transparent (règle 4) : les ondes restent visibles, moins éclatantes.
- **Des ombres en dégradé pour fondre l'image du Magasin** dans le fond : une ombre pose une couleur, et sur toute la
  largeur de la page elle redevient un voile qui glisse. D'où les masques.

## Conséquences

- ✅ Plus de bande verticale pendant le glissement, plus de teinte derrière le texte.
- ✅ Le fond animé reste visible partout (adouci sur le Carnet et le Magasin), et le texte s'y lit.
- ✅ Qui veut un fond presque noir le choisit : le fond animé « Pénombre » (Paramètres → Apparence → Fond animé).
- ⚠️ Tout texte posé dans une page doit rester lisible sur une partie **claire** du fond animé : il compte sur
  l'ombre portée de `.hub-page`. Un élément qui la retire (`text-shadow: none`) doit avoir son propre fond.
- ⚠️ Pas de verre dans une page (déjà la règle), et un masque n'est jamais posé sur le parent d'un verre.

## Liens

- Fichiers concernés : `src/renderer/src/pages/pages.css`, `src/renderer/src/pages/shopPage.css`,
  `src/renderer/src/pages/carnetPage.css`, `src/renderer/src/App.tsx` (le calque fixe)
- Page de la doc : [Les pages du hub](../fonctionnalites/pages-du-hub.md)
