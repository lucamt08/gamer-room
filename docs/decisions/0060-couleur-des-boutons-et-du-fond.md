# 0060. La couleur des boutons et celle du fond, réglées à part

- **Date :** 22/12/2026
- **Statut :** Acceptée
- **Qui :** Isaac

## Contexte

Il y avait quatre palettes (Braise, Aurore, Ambre, Ardoise), une seule à la fois pour tout : les boutons ET le fond
animé. Isaac les trouvait trop semblables, voulait choisir les deux séparément, et un thème « Normal » où chaque sorte
de bouton a sa couleur. Autre défaut : dans la DA principale, le fond prenait de toute façon les couleurs du jeu choisi,
donc la palette ne changeait presque plus que les boutons.

## Décision

**Deux réglages**, sur une même page (Paramètres → Apparence → « Couleurs », et l'étape Style du premier démarrage) :

- **Boutons** : « Normal », ou une seule teinte partout (Rouge, Orange, Or, Vert, Turquoise, Bleu, Violet, Rose, Blanc) ;
- **Fond animé** : « Couleurs du jeu » (celles de la jaquette choisie), ou un fond fixe (Braise, Ambre, Forêt, Lagon,
  Océan, Aurore, Orchidée, Nuit).

**« Normal » : un bouton a un rôle, et c'est le rôle qui a une couleur.** Le blanc sert à se repérer (onglets, ce qui est
choisi) ; la couleur ne vient que quand elle dit quelque chose : vert pour jouer et pour ce qui est allumé, corail pour
les prix, or pour les notes et les nouveautés, bleu pour les amis.

**La pastille « Couleurs du jeu » n'est pas un rond de couleur** : c'est une petite bande de vraies jaquettes, chacune
posée sur ses propres couleurs, qui avance doucement.

**Personne ne perd son choix** : à la mise à jour, l'ancienne palette devient la teinte des boutons (Braise → Orange,
Ambre → Or, Aurore → Violet, Ardoise → Turquoise) et le fond suit le jeu, comme avant. Une nouvelle installation commence
avec « Normal » et « Couleurs du jeu ».

## Alternatives écartées

- **« Deux tons » et « Lieux »** (deux autres façons de colorer, dans la maquette) : pas gardées par Isaac.
- **Une pastille ronde de la couleur du jeu du moment** pour « Couleurs du jeu » : un jour elle était verte, et Isaac
  croyait choisir du vert.
- **Changer chaque fichier CSS** pour y écrire la couleur du rôle : une trentaine de fichiers à modifier, et à refaire à
  chaque nouvel écran. À la place, un seul fichier (`theme/roles.css`) change la valeur de `--accent` endroit par endroit.
- **Passer tout le monde à « Normal »** à la mise à jour : un joueur aurait vu ses couleurs changer sans rien demander.

## Conséquences

- ✅ 10 choix de boutons × 9 choix de fond, sans toucher aux styles existants.
- ✅ Avec « Normal », la couleur aide à trouver : une promo, une note et un ami ne se ressemblent plus.
- ⚠️ Un nouvel élément coloré qui ne sert pas à se repérer doit être ajouté à la liste de son rôle dans `roles.css`, sinon
  il est blanc avec « Normal ». Une classe **renommée** aussi.
- ⚠️ Les identifiants enregistrés (`braise`, `ardoise`…) sont ceux des anciennes palettes : ne jamais les changer. Le même
  mot désigne deux choses : `ardoise` = Turquoise pour les boutons, Océan pour le fond.
- ⚠️ Un joueur d'avant la mise à jour doit choisir « Normal » lui-même pour l'avoir.
- ⚠️ Dans Pop, « Normal » prend du bleu pour ce qui est choisi : du blanc ne se verrait pas sur son fond blanc.

## Liens

- Fichiers concernés : `src/shared/palettes.ts`, `src/renderer/src/theme/theme.ts`, `src/renderer/src/theme/roles.css`,
  `src/renderer/src/components/ColorChoice.tsx`, `GameColorsSwatch.tsx`, `src/renderer/src/lava/lavaColors.ts`,
  `src/main/settings.ts`
- Pages de la doc : [Apparence](../fonctionnalites/apparence.md#les-couleurs),
  [Paramètres](../fonctionnalites/parametres.md)
