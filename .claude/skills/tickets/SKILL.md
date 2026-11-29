---
name: tickets
description: Ouvre les tickets de bugs de Gamer Room (GitHub Issues) dans le navigateur intégré de Claude Code (la fenêtre à droite) : ceux de la machine du joueur + « chez-les-deux », ou un ticket précis. À utiliser quand l'utilisateur tape /tickets ou demande d'ouvrir / voir les tickets (issues) sur GitHub.
---

# /tickets : ouvrir les tickets de bugs sur GitHub

L'utilisateur veut **voir** les tickets sur le site GitHub, dans le navigateur intégré (la fenêtre à droite).
Ton rôle : ouvrir la bonne page, le plus vite possible. Réponds en français, en 2-3 lignes maximum.
Ne modifie aucun fichier et ne touche à aucun ticket pendant cette commande.

## Étapes

1. **Trouver le dépôt** : `git remote get-url origin` → `https://github.com/<propriétaire>/<dépôt>` (enlever `.git`).
   Ne pas coder le nom en dur : le lire à chaque fois.
2. **Trouver la machine du joueur** : `gh api user --jq .login`. `lucamt08` → `chez-luca`, sinon `chez-isaac`
   (même règle que dans `CLAUDE.md`, section « Tickets de bugs »). Si `gh` ne répond pas, ne filtre pas par machine.
3. **Choisir la page** :
   - sans argument (`/tickets`) : les tickets ouverts de la machine du joueur + `chez-les-deux`, les plus graves
     d'abord. Une virgule entre deux étiquettes veut dire « l'une OU l'autre » :
     `<dépôt>/issues?q=is%3Aissue+is%3Aopen+label%3A<machine>%2Cchez-les-deux+sort%3Acreated-asc`
     (GitHub ne sait pas trier par gravité : dis-le si besoin, et propose « quels tickets ? » pour un tableau trié) ;
   - `/tickets tous` : `<dépôt>/issues` (tous les tickets ouverts) ;
   - `/tickets 12` (un numéro) : `<dépôt>/issues/12` ;
   - `/tickets bloquant` (une gravité ou une machine) : ajouter ce filtre, ex. `+label%3Abloquant` ;
   - `/tickets nouveau` : `<dépôt>/issues/new?template=bug.md` (formulaire avec le modèle de ticket).
4. **Ouvrir** : `preview_start` avec `url` (ou `navigate` si le navigateur intégré est déjà ouvert), puis
   TOUJOURS `show_pane` avec `pane: "preview"` : le navigateur peut être ouvert mais caché, et le joueur ne voit rien.
5. **Vérifier** avec `get_page_text` : si GitHub demande de se connecter (le dépôt est privé), dis au joueur de se
   connecter à github.com dans la fenêtre à droite (ou d'importer ses cookies de github.com seulement, via le menu ⋮
   du navigateur), puis recharge la page quand il dit que c'est fait. Ne jamais taper son mot de passe à sa place.
6. **Répondre** : dis quelle page est ouverte (ex. « tes tickets + ceux chez les deux ») et rappelle qu'il peut
   demander « corrige le ticket #N ».

## Si le navigateur intégré n'est pas disponible

Donne le lien à ouvrir dans son navigateur habituel, ou les commandes :
`gh issue list --label <machine>` puis `gh issue list --label chez-les-deux`.
