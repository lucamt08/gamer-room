# Tenir la doc à jour

**Mots-clés :** mettre à jour la documentation, règle, CLAUDE.md, /explique, /verifie-docs, /doc, modèle de PR,
rappel automatique, GitHub Action, docs-check, nouvelle page, nouvelle décision

**Fichiers :**
[docs-check.mjs](../scripts/docs-check.mjs) ·
[docs-check.yml](../.github/workflows/docs-check.yml) ·
[pull_request_template.md](../.github/pull_request_template.md) ·
[CLAUDE.md](../CLAUDE.md)

## En une phrase

La doc change **dans la même branche que le code**. Quatre filets, du plus automatique au plus humain, évitent
qu'elle prenne du retard.

## Les quatre filets

| Filet | Ce qu'il fait | Quand |
| --- | --- | --- |
| **1. La règle dans `CLAUDE.md`** | Claude met à jour les pages des fichiers qu'il a modifiés, à la fin de la tâche, avant le commit | À chaque tâche |
| **2. Le rappel sur GitHub** | Sur chaque PR, un commentaire liste les pages qui expliquent les fichiers modifiés (✅ si déjà mises à jour) | À chaque PR |
| **3. La relecture** | Le modèle de PR a des cases « doc mise à jour » et « relu par l'autre » (conseillé, jamais obligatoire) | À chaque PR |
| **4. `/verifie-docs`** | Claude compare toute la doc au code actuel et liste ce qui est faux ou manquant | Une fois par mois, ou avant une version |

## La liste « Fichiers », le cœur du système

En haut de chaque page, la ligne **Fichiers** cite les fichiers du code qu'elle explique. C'est grâce à elle que
le rappel automatique (et Claude) savent quelle page relire quand un fichier change. Pour le voir soi-même :

```powershell
node scripts/docs-check.mjs src/main/curtain.ts
```

## Les commandes de Claude Code

| Commande | À quoi elle sert |
| --- | --- |
| `/doc` | Ouvre ce site dans le navigateur intégré (`/doc rideau` : directement une page) |
| `/explique <sujet>` | Visite guidée du **vrai code** pour débutant, avec schéma et questions. Propose ensuite de ranger l'explication dans la doc |
| `/verifie-docs` | Contrôle complet de la doc par rapport au code |
| `/tickets` | Ouvre les tickets de bugs GitHub dans le navigateur intégré (voir [Tickets de bugs](./tickets-de-bugs.md)) |

## Ajouter quelque chose

- **Une page** : copier le plan d'une page existante (Mots-clés, Fichiers, En une phrase…), l'ajouter au menu
  (`docs/.vitepress/config.mts`) et au [sommaire](./README.md).
- **Une décision** : copier le [modèle](./decisions/modele.md) (voir [Les décisions](./decisions/README.md)).
- **Un mot** : dans le [glossaire](./glossaire.md).
- Vérifier : `npm run docs:build` (signale les liens cassés).
