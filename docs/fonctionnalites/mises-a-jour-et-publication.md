# Mises à jour et publication d'une version

**Mots-clés :** nouvelle version, release, publier, tag, v0.2.0, GitHub Action, installateur, setup.exe, NSIS,
electron-builder, electron-updater, latest.yml, bandeau de mise à jour, Paramètres, Appli, Redémarrer et installer,
SmartScreen, numéro de version

**Fichiers :**
[updater.ts](../../src/main/updater.ts) ·
[UpdateBanner.tsx](../../src/renderer/src/components/UpdateBanner.tsx) (le bandeau) ·
[live.tsx](../../src/renderer/src/panels/settings/live.tsx) (la ligne des Paramètres) ·
[release.yml](../../.github/workflows/release.yml) ·
[electron-builder.yml](../../electron-builder.yml) ·
[package.json](../../package.json)

## En une phrase

On pousse un **tag** de version sur GitHub ; une GitHub Action fabrique l'installateur et le publie dans une
**Release** ; les Gamer Room déjà installés voient la nouvelle version et proposent de se mettre à jour.

## Ce que voit le joueur

- Au démarrage, si une version plus récente existe : un bandeau **« Nouvelle version X disponible ! »** avec
  « Télécharger et installer » ou « Plus tard ».
- Au clic : téléchargement, puis « Redémarrer et installer » : Gamer Room se ferme et revient avec la nouvelle version.
- La même chose se fait dans [Paramètres](./parametres.md) → Appli → **« Mises à jour »**. La ligne dit la version qu'on a ;
  un clic regarde s'il y en a une autre. Oui ? La même ligne la télécharge, puis l'installe. Non ? « X, à jour ».
- En développement (`npm run dev`), il n'y a jamais de mise à jour.

## Comment publier une version (pas à pas)

`main` est protégée : on passe toujours par une branche et une Pull Request.

1. Sur une nouvelle branche : `npm version X.Y.Z --no-git-tag-version` (change le numéro dans `package.json`).
2. Commit, push, Pull Request, fusion dans `main`.
3. Sur `main` à jour : `git tag vX.Y.Z` puis `git push origin vX.Y.Z`.
4. La GitHub Action ([release.yml](../../.github/workflows/release.yml)) :
   - vérifie que le tag = la version de `package.json` ;
   - fabrique l'installateur (`npm run dist`) ;
   - publie la Release avec l'installateur, le fichier `.blockmap` et `latest.yml`.

```mermaid
flowchart LR
    A["git push origin vX.Y.Z"] --> B["GitHub Action<br/>release.yml"]
    B --> C["npm run dist<br/>(installateur NSIS)"]
    C --> D["Release GitHub<br/>.exe + latest.yml"]
    D --> E["Gamer Room installés<br/>lisent latest.yml"]
    E --> F["Bandeau<br/>« Nouvelle version »"]
```

## Comment ça marche

- **L'installateur** est fabriqué par **electron-builder** ([electron-builder.yml](../../electron-builder.yml)) :
  installateur « NSIS » avec des étapes (choix du dossier), installation pour l'utilisateur seul (sans droits admin).
  Le nom du fichier n'a pas d'espace : GitHub les remplace par des points, ce qui casserait la mise à jour.
- **La mise à jour** est faite par **electron-updater** ([updater.ts](../../src/main/updater.ts)) : il lit le fichier
  `latest.yml` de la dernière Release. Il ne télécharge rien sans l'accord du joueur. Où il en est (`UpdateStatus`) part au hub
  **et** au menu sur le côté : les Paramètres s'ouvrent dans les deux.
- **koffi** contient du code natif (`.node`) : il reste **hors** de l'archive de l'appli (`asarUnpack`).

## Pièges et choses à savoir

::: warning Pas de « --publish always »
Ne pas utiliser `electron-builder --publish always` : les envois se faisaient la course et l'installateur se perdait
quand la Release n'existait pas encore. La publication est faite par `gh release create` dans la GitHub Action.
:::

- L'appli **n'est pas signée** : Windows affiche un avertissement SmartScreen à l'installation.
- Une erreur de vérification au démarrage (pas d'Internet…) n'est jamais affichée : seulement si le joueur a demandé
  lui-même, dans les Paramètres.

## Pour aller plus loin

- [Vue d'ensemble](../vue-d-ensemble.md) · `README.md` et `CONTRIBUTING.md` à la racine du projet
