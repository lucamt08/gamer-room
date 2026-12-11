# 0025. Chaque DA de test a son rideau, ses transitions et ses fonds (sans thème clair complet)

- **Date :** 11/12/2026
- **Statut :** Acceptée
- **Qui :** Isaac

## Contexte

Avec les DA « Cinéma » et « Pop », seul l'accueil changeait. Dès qu'on lançait ou qu'on quittait un jeu, on
retrouvait la **lampe à lave** de la DA d'origine sur l'écran de chargement, et l'interface s'effaçait de la même
façon dans toutes les DA : les animations « n'allaient pas » avec la DA choisie. Les fenêtres (Paramètres…) gardaient
aussi le verre brillant d'origine, et chaque DA n'avait qu'un seul fond. Isaac voulait notamment un **fond blanc**
pour Pop.

## Décision

1. **Le rideau suit la DA.** Dans une DA de test il n'y a plus de lave : le fond du rideau est celui de la DA, et un
   écran de chargement à part (`DaLoadingScreen.tsx`) est mis en scène une fois par DA. Le hub a aussi une sortie et
   une entrée par DA (Cinéma : deux bandes noires ; Pop : un rond qui se referme sur la tuile du jeu).
2. **Le passage du hub au rideau reste sur du NOIR absolu** (voir [0015](./0015-lancement-qui-passe-par-le-noir.md)) : on
   n'a changé que ce qui se passe avant ce noir (dans le hub) et après (dans le rideau).
3. **Le rideau apprend la DA par `localStorage`** (`theme/look.ts`) : le hub y note la DA et son fond, le rideau est
   prévenu tout seul par le navigateur (évènement `storage`).
4. **Chaque DA a plusieurs fonds**, choisis dans Paramètres → Apparence. Pour le **fond blanc** de Pop, seuls les
   textes posés SUR le fond passent en foncé ; les fenêtres restent sombres.

## Alternatives écartées

- **Garder la lave sur le rideau, juste recolorée** : c'est précisément ce qui ne va pas avec ces DA (elles n'ont pas
  de lave sur l'accueil).
- **Faire passer le hub au rideau sur le fond de la DA** (au lieu du noir) : deux fenêtres ne peuvent pas montrer la
  même chose au même instant si ça bouge, et le rideau commence toujours sur du noir pour cette raison. Un fond blanc
  (Pop) aurait en plus donné un flash blanc → noir → blanc.
- **Envoyer la DA au rideau par le processus principal** (un message à chaque changement de réglage) : il aurait
  fallu un nouveau canal, et le rideau lit déjà sa palette dans `localStorage`. Les deux fenêtres partagent ce
  stockage : rien à ajouter côté processus principal.
- **Un vrai thème clair pour tout Gamer Room** (fenêtres, fiche du jeu, menu en jeu) : `styles.css` contient plus de
  130 blancs écrits en dur (reflets, contours du verre). Tout reprendre est un chantier à part, risqué pour la DA
  d'origine. Des fenêtres sombres sur un fond blanc restent lisibles, et vont bien avec Pop (panneaux pleins).

## Conséquences

- ✅ Lancer, quitter et revenir ont l'allure de la DA choisie ; plus de lave hors de la DA d'origine.
- ✅ Ajouter un fond = une ligne dans `AppearanceSettings.tsx`, une valeur dans `shared/types.ts`, un style.
- ⚠️ Trois mises en scène à garder justes : tout changement de `DaLoadingScreen.tsx` se vérifie dans les trois DA.
- ⚠️ Sur le fond blanc de Pop, tout nouvel élément posé sur le fond doit utiliser `var(--text)` / `var(--muted)`
  (qui deviennent l'encre), pas un blanc écrit en dur.
- ⚠️ L'animation d'ouverture de l'appli et le menu en jeu ne suivent pas encore la DA.

## Liens

- Fichiers concernés : `src/renderer/src/theme/look.ts`, `theme/da-backgrounds.css`, `theme/da-curtain.css`,
  `theme/da-transitions.css`, `theme/da-windows.css`, `components/DaLoadingScreen.tsx`, `components/CurtainApp.tsx`
- Pages de la doc : [Les DA « Cinéma » et « Pop »](../fonctionnalites/da-cinema-et-pop.md),
  [Le rideau](../fonctionnalites/rideau.md)
