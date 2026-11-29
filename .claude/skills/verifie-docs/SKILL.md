---
name: verifie-docs
description: Compare toute la documentation de Gamer Room (dossier docs/) au code actuel et liste ce qui est faux, obsolète ou manquant, puis propose les corrections. À utiliser quand l'utilisateur tape /verifie-docs ou demande de vérifier / mettre à jour la doc.
---

# /verifie-docs : la doc est-elle encore juste ?

But : trouver les endroits où la documentation (`docs/`) ne correspond plus au code. Réponds en français, simplement.
**Ne modifie rien avant l'accord de l'utilisateur.**

## 1. Contrôles automatiques (rapides)

- `npm run docs:build` : le site se construit-il ? Y a-t-il des liens cassés ?
- Pour chaque page de `docs/fonctionnalites/` : chaque fichier de sa liste **Fichiers** existe-t-il encore ?
- Les fichiers de `src/` qui ne sont cités dans **aucune** page de `docs/` : ce sont des parties non documentées.
- Les pages listées dans `docs/README.md` et dans le menu de `docs/.vitepress/config.mts` : il ne doit en manquer aucune.

## 2. Contrôle du contenu (le plus important)

Pour chaque page de fonctionnalité, en priorité celles dont les fichiers ont changé récemment
(`git log --since=<date de la dernière vérification> --name-only -- src/`) :

- relis la page, puis le code de ses fichiers ;
- note ce qui est **faux** (le code fait autrement), **obsolète** (une étape qui n'existe plus, un nom de fonction
  changé, une durée différente) ou **manquant** (une nouvelle étape, un nouveau piège).

Vérifie aussi `docs/glossaire.md` (mots qui manquent), `docs/vue-d-ensemble.md`, et `docs/decisions/` (une
décision contredite par le code doit être signalée : il faut peut-être une nouvelle fiche).

Si la doc est longue, tu peux répartir les pages entre plusieurs sous-agents en lecture seule, puis rassembler leurs
résultats.

## 3. Le rapport

Un tableau court, du plus grave au moins grave :

| Page | Problème | Ce que dit le code | Correction proposée |
| --- | --- | --- | --- |

Puis : « Je corrige tout ? » (ou page par page si l'utilisateur préfère). Après les corrections : `npm run docs:build`
pour vérifier, sur une branche, sans commiter sans accord (voir les règles de `CLAUDE.md`).
