---
name: doc
description: Ouvre la documentation de Gamer Room (site VitePress du dossier docs/) dans le navigateur intégré de Claude Code, éventuellement sur une page précise. À utiliser quand l'utilisateur tape /doc ou demande d'ouvrir / lire la doc.
---

# /doc : ouvrir la documentation de Gamer Room

L'utilisateur veut **lire** la documentation, pas qu'on la lui résume. Ton rôle : ouvrir le site au bon endroit,
le plus vite possible. Réponds en français, en 2-3 lignes maximum.

## Étapes

1. **Démarrer le site** dans le navigateur intégré : `preview_start` avec `name: "docs"` (configuré dans
   `.claude/launch.json` : `npm run docs`, port 5199). S'il tourne déjà, il est réutilisé.
2. **Choisir la page** :
   - sans argument (`/doc`) : la page d'accueil (le sommaire) ;
   - avec un sujet (`/doc rideau`, `/doc jeux du pc`, `/doc glossaire`) : cherche la page qui correspond dans
     `docs/` (noms de fichiers et titres), puis `navigate` vers `http://localhost:5199/<chemin sans .md>`
     (ex. `docs/fonctionnalites/detection-des-jeux-du-pc.md` → `/fonctionnalites/detection-des-jeux-du-pc`).
     Pour un mot du glossaire, va sur `/glossaire#<mot-en-minuscules-avec-tirets-sans-accents>`.
3. **Répondre** : dis quelle page est ouverte et donne le lien vers le fichier `.md` correspondant
   (cliquable dans l'appli, ex. [docs/README.md](docs/README.md)).

## Si le sujet n'a pas de page

Ouvre le sommaire, dis en une phrase que la page n'existe pas encore, et propose de l'expliquer maintenant à
partir du code (et de l'ajouter ensuite dans `docs/` si l'utilisateur le souhaite).

## Si le navigateur intégré n'est pas disponible

Donne les autres façons de lire la doc :
- `npm run docs` dans un terminal, puis ouvrir <http://localhost:5199> ;
- le dossier `docs` sur GitHub ;
- dans VS Code : ouvrir le fichier `.md`, puis `Ctrl + Maj + V`.

Ne modifie aucun fichier pendant cette commande.
