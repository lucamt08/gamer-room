---
name: explique
description: Explique à un débutant comment fonctionne une partie de Gamer Room (une fonctionnalité, un fichier, un mot), en lisant le VRAI code actuel, puis propose de ranger l'explication dans docs/. À utiliser quand l'utilisateur tape /explique ou demande « comment marche… », « je ne comprends pas… ».
---

# /explique : visite guidée d'une partie de Gamer Room

L'utilisateur (Luca ou Isaac, débutants) veut **comprendre** une partie du projet. Il ne veut pas qu'on modifie le
code. Réponds en français, avec des mots simples, comme un bon professeur.

## 1. Trouver de quoi on parle

- Le sujet est donné après la commande (`/explique le rideau`, `/explique pcGames.ts`, `/explique c'est quoi l'IPC`).
  S'il n'y a pas de sujet, demande-le en une phrase.
- Cherche d'abord dans `docs/` : une page existe peut-être déjà (titres, ligne **Mots-clés**, liste **Fichiers**).
  Lis-la : elle donne le plan et les fichiers concernés.
- Puis lis le **vrai code actuel** des fichiers concernés (la doc peut être en retard sur le code). Ne t'appuie
  jamais seulement sur ta mémoire ou sur la doc.

## 2. Expliquer (dans la conversation)

Dans cet ordre, sans dépasser ce qui est utile :

1. **En une phrase** : à quoi ça sert, du point de vue du joueur.
2. **Le chemin dans le code**, étape par étape : quel fichier fait quoi, dans quel ordre. Donne des liens cliquables
   vers les fichiers et les lignes importantes (ex. [gameLauncher.ts:229](src/main/gameLauncher.ts:229)).
3. **Un schéma** quand ça aide (bloc ```mermaid```), court et lisible.
4. **Un petit extrait de code** commenté, seulement s'il éclaire vraiment (10 lignes maximum).
5. **Les pièges** : ce qui peut surprendre ou casser.
6. **Les mots techniques** : explique chaque mot nouveau en une phrase ; s'il est dans `docs/glossaire.md`, donne le lien.

Si la doc et le code ne disent pas la même chose, **dis-le clairement** : c'est le code qui a raison, et la doc est
à corriger.

## 3. Vérifier la compréhension

Termine par **2 ou 3 questions courtes** pour que l'utilisateur vérifie qu'il a compris (sans donner les réponses
tout de suite ; donne-les s'il les demande ou après sa réponse).

## 4. Proposer de ranger l'explication

À la fin, propose en une ligne, selon le cas :
- la page n'existe pas → « Je crée la page `docs/fonctionnalites/<nom>.md` avec cette explication ? » ;
- la page existe mais est incomplète ou fausse → « Je mets à jour la page avec ce qu'on vient de voir ? » ;
- un mot nouveau → « Je l'ajoute au glossaire ? ».

N'écris dans `docs/` **que si l'utilisateur dit oui**. Pour une nouvelle page, suis le plan des pages existantes
(Mots-clés, Fichiers, En une phrase, Ce que voit le joueur, Comment ça marche, Pièges, Pour aller plus loin) et
ajoute-la au menu dans `docs/.vitepress/config.mts` et au sommaire `docs/README.md`.
