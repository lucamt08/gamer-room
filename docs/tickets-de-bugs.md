# Tickets de bugs

**Mots-clés :** bug, ticket, issue, signaler un problème, gravité, bloquant, gênant, mineur, chez-luca,
chez-isaac, chez-les-deux, étiquette, label, chasse aux bugs, corriger, Corrige #, /tickets

**Fichiers :**
[bug.md](../.github/ISSUE_TEMPLATE/bug.md) ·
[SKILL.md de /tickets](../.claude/skills/tickets/SKILL.md) ·
[pull_request_template.md](../.github/pull_request_template.md) ·
[CLAUDE.md](../CLAUDE.md)

## En une phrase

Chaque bug trouvé en testant devient un **ticket** sur GitHub (onglet **Issues**), avec une **gravité** et la
**machine** où il arrive. On peut ainsi chercher des bugs un jour et les corriger un autre jour, sans rien oublier.

## Pourquoi

- Un bug noté « dans sa tête » ou dans une conversation est vite oublié.
- Certains bugs n'arrivent que sur un PC. L'étiquette de machine dit **qui** peut le refaire, donc le corriger.
- La gravité dit **par quoi commencer**.
- Tout est sur GitHub, à côté du code et des PR : une PR qui contient `Corrige #12` ferme le ticket toute seule.

## Les étiquettes

| Gravité | Quand l'utiliser |
| --- | --- |
| 🔴 `bloquant` | L'appli plante, un jeu ne se lance pas, on perd des données |
| 🟠 `gênant` | Ça marche mais mal (flash, mauvaise fenêtre…), on peut contourner |
| 🟢 `mineur` | Détail visuel, texte, petit défaut |

| Machine | Sens |
| --- | --- |
| `chez-luca` | Le bug arrive seulement sur le PC de Luca |
| `chez-isaac` | Le bug arrive seulement sur le PC d'Isaac |
| `chez-les-deux` | Le bug arrive chez les deux : n'importe qui peut le corriger |

Chaque ticket a aussi l'étiquette `bug`. Un ticket = **une** gravité + **une** machine.

## Un bon ticket

```md
Titre : Flash de l'étagère en quittant un jeu Epic
Étiquettes : bug · gênant · chez-luca

**Ce que j'ai fait**
1. Lancer Fortnite depuis Gamer Room
2. Attendre d'être dans le jeu
3. Quitter le jeu (bouton Xbox → « Quitter le jeu »)

**Ce qui s'est passé**
Pendant « Retour à Gamer Room… », l'étagère apparaît une fraction de seconde, puis le hub s'affiche.

**Ce qui était attendu**
Un seul fondu, sans flash.

**Fréquence :** à chaque fois
```

- **Titre** = le problème en une phrase, reconnaissable dans une liste (« Bug Epic » est trop vague).
- **Étapes numérotées** : n'importe qui (ou n'importe quel Claude) doit pouvoir refaire le bug.
- **Ce qui s'est passé / ce qui était attendu** séparés : on voit tout de suite où est le problème.
- **Fréquence** : un bug « une seule fois » se cherche très différemment d'un bug systématique.
- Facultatif : une capture ou une vidéo (`Win + Alt + R` enregistre l'écran), une **Remarque** si on a un indice.
- Avec ses propres mots : pas besoin de connaître les noms du code.

## Comment s'en servir

### Session « chasse aux bugs »

On teste l'appli et, à chaque bug, on le dit à Claude :

> crée un ticket : quand je quitte un jeu Epic, l'écran avec les jeux flashe. Gênant, à chaque fois.

Claude écrit le ticket avec le bon plan, choisit la machine (celle du compte GitHub connecté), **le montre avant
de l'envoyer**, puis donne son lien. Pendant cette session, on ne corrige rien : on note seulement.

Sans Claude : sur GitHub, **Issues → New issue → Signaler un bug**. Le formulaire est déjà rempli avec le plan ;
on ajoute la gravité et la machine dans **Labels**, à droite.

### Session « correction »

> quels tickets je peux corriger ?

Claude liste les tickets de ta machine et ceux `chez-les-deux`, les plus graves d'abord.

Pour les voir **sur le site GitHub**, dans la fenêtre à droite de Claude Code : tape **`/tickets`**. Variantes :
`/tickets 12` (un ticket précis), `/tickets bloquant` (une seule gravité), `/tickets tous`, `/tickets nouveau`
(formulaire pour en écrire un). Claude lit le nom du dépôt et ta machine à chaque fois : la commande marche aussi
chez Isaac.

Ensuite :

> corrige le ticket #12

Claude lit le ticket, crée une branche `corrige-…`, essaie de refaire le bug, **explique la cause avant de
corriger**, puis corrige. On teste, et la PR contient `Corrige #12` : au merge, le ticket se ferme tout seul.

Si le bug ne se refait pas (ou pas sur cette machine), Claude le dit et ajoute un commentaire sur le ticket, sans
le fermer.

```mermaid
flowchart LR
  A[On teste l'appli] -->|bug !| B[« crée un ticket : … »]
  B --> C[(Issues GitHub<br/>gravité + machine)]
  C --> D[« quels tickets ? »]
  D --> E[« corrige le ticket #12 »]
  E --> F[Branche + correction<br/>+ test]
  F --> G[PR « Corrige #12 »]
  G -->|merge| H[Ticket fermé]
```

## Pièges et choses à savoir

- **Les tickets sont visibles par l'autre** (et par tous si le dépôt devient public) : jamais de clé API ni de mot
  de passe dedans, même dans une capture d'écran.
- **Un bug par ticket.** Deux problèmes dans le même ticket = impossible de le fermer quand un seul est corrigé.
- **La machine peut changer** : si Isaac refait chez lui un bug `chez-luca`, on remplace l'étiquette par
  `chez-les-deux`.
- La consigne que suit Claude est dans [CLAUDE.md](../CLAUDE.md), partie « Tickets de bugs » : c'est elle qui fait
  que le Claude de Luca et celui d'Isaac écrivent les tickets de la même façon.

## Pour aller plus loin

- [Tenir la doc à jour](./tenir-la-doc-a-jour.md) : l'autre habitude de travail à deux.
- [Glossaire](./glossaire.md#issue-ticket) : issue, étiquette, Pull Request.
