# 0046. Le Carnet et le Magasin sont posés sur un fond net, qui ne glisse pas

- **Date :** 20/12/2026
- **Statut :** Acceptée
- **Qui :** Isaac

## Contexte

Depuis la [décision 0043](./0043-magasin-et-carnet-en-pages.md), le Carnet et le Magasin sont des pages en plein
écran, à gauche et à droite des jeux. Chaque page avait son **voile** : une grande surface teintée posée sur le fond
animé, pour que le texte reste lisible.

Isaac a signalé deux choses le 20/12/2026 :

- un **« flou bizarre »**, bleuté ou orangé, derrière le texte du Carnet et du Magasin : on devinait le fond animé à
  travers le voile, ça faisait sale et peu lisible ;
- une **bande verticale** qui traversait l'écran pendant le glissement d'une page à l'autre : c'était le bord du
  voile, qui glissait avec sa page.

## Décision

**Un seul fond, uni et net, de la couleur de fond de la palette (`var(--bg)`), fixe sur tout l'écran** pour les deux
pages (`.hub-pages-ground`). Il arrive et repart **en fondu** pendant que seul le **contenu** de la page glisse.

Les voiles des pages (`.cnp-veil`, `.shp-veil`), le fond teinté de la fiche du Magasin et les ombres teintées sont
retirés. Une fois le fond arrivé, il cache le fond animé, qui se met en **pause** dessous.

## Alternatives écartées

- **Garder un voile par page, plus opaque** : le « flou » disparaît, mais pas la bande verticale. Tant qu'une grande
  surface colorée glisse avec la page, son bord traverse l'écran.
- **Un voile plus large que l'écran** (pour que son bord reste hors champ) : deux voiles de couleurs différentes se
  croiseraient au milieu du glissement, avec un changement de teinte visible.
- **Du verre (`backdrop-filter`) derrière le texte** : flouter tout l'écran pendant un glissement est lourd, et c'est
  déjà interdit dans une page (voir [Les pages du hub](../fonctionnalites/pages-du-hub.md)).
- **Laisser le fond animé tourner sous le fond des pages** : il ne se voit plus, autant ne pas le dessiner.

## Conséquences

- ✅ Le texte est posé sur un fond net : plus de teinte derrière les lettres.
- ✅ Plus rien de grand ne glisse avec une page : seulement son contenu.
- ✅ La carte graphique ne dessine plus le fond animé pendant qu'on est sur le Carnet ou le Magasin.
- ⚠️ **Règle à garder** : jamais de voile ni de grande surface teintée qui glisse avec une page.
- ⚠️ Le fond animé doit **repartir avant** que le fond des pages ne s'efface (dans le même rendu), sinon on verrait
  une image figée un instant. Et il ne se met jamais en pause pendant un lancement : c'est lui qui fait l'animation.
- ⚠️ L'ordre des plans compte : fond animé < fond des pages < image du jeu. Avec une image du jeu derrière le
  carrousel, le fond des pages attend qu'elle soit revenue par-dessus lui avant de s'effacer.

## Liens

- Fichiers concernés : `src/renderer/src/pages/pages.css` (`.hub-pages-ground`), `src/renderer/src/App.tsx`
  (`lavaUnderGround`), `src/renderer/src/pages/carnetPage.css`, `src/renderer/src/pages/shopPage.css`
- Page de la doc : [Les pages du hub](../fonctionnalites/pages-du-hub.md)

*Fiche écrite au moment du commit, à partir du code et de ses commentaires : les « alternatives écartées » sont
celles qu'on peut en déduire. Corrigez-les si vous vous souvenez d'autres raisons.*
