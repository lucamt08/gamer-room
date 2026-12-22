# 0055. Des boutons sans boîte, et « Jouer » tout seul sous le jeu

- **Date :** 22/12/2026
- **Statut :** Acceptée
- **Qui :** Isaac

## Contexte

Sous le jeu choisi, il y avait quatre boutons (Jouer, Infos, Modifier, Jaquette), soulignés d'un trait orange suivi
d'une longue ligne grise. Isaac : « je trouve que ça fait un peu AI slop, c'est pas très beau », et il voulait « un
design épuré, minimaliste ». À la manette, trois des quatre boutons disparaissaient, mais la ligne grise restait, sans
servir à rien.

Autre défaut, dans les fenêtres et les tiroirs du bandeau : une ligne choisie **grossissait**, et dépassait des bords
du panneau derrière elle.

## Décision

- Sous le jeu, **un seul bouton : « Jouer »**, le même à la souris et à la manette, puis une ligne d'infos (magasin,
  temps de jeu, dernière partie, taille).
- Le **même dessin partout** dans la DA principale : un mot, sans boîte, et **un trait** de la couleur de la palette
  sous celui qui est choisi. Le trait glisse d'un bouton à l'autre. Fiche du jeu, avant-lancement, Magasin, Carnet,
  premier démarrage.
- **Jamais de ligne grise**, sauf pendant un téléchargement : elle est alors la jauge, qui se remplit.
- Dans un panneau, une ligne choisie **s'allume sur place** : elle ne grossit plus.

Les autres actions n'ont pas disparu : Infos, Modifier et Jaquette ont leur touche (`I`, `E`, `C`) et leur bouton de
manette ; Modifier et Jaquette sont aussi dans la fiche ; « Forcer la fermeture » est à l'étage « Jeu en cours ».

## Alternatives écartées

- **« Jouer » et « Infos »** : « Infos » est déjà dans l'avant-lancement, qui s'ouvre d'un clic sur le jeu.
- **Les autres mots au survol de la souris** : l'écran n'aurait pas été le même à la souris et à la manette.
- **Des boutons en verre, ou une seule barre** (les autres propositions de la maquette) : encore des boîtes.

## Conséquences

- ✅ Un écran plus calme, et le même quel que soit l'appareil.
- ✅ Au clavier, `↓` descend tout de suite aux étages (avant : d'abord sur les boutons, puis un 2e appui).
- ⚠️ Modifier ou changer la jaquette à la souris demande un clic de plus : le jeu, « Infos », puis « Modifier ».
- ⚠️ La Nouvelle DA, Cinéma et Pop gardent leurs boutons à elles.

## Liens

- Fichiers concernés : `src/renderer/src/components/ActionRow.tsx`, `PlayButton.tsx`, `GameFooter.tsx`,
  `src/renderer/src/theme/action-row.css`, `action-words.css`, `in-panel.css`
- Page de la doc : [Apparence](../fonctionnalites/apparence.md), « Les boutons sans boîte »
