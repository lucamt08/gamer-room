# 0002. Jamais de SetParent sur la fenêtre d'un autre programme

- **Date :** 29/11/2026
- **Statut :** Acceptée
- **Source :** reconstituée le 29/11/2026 à partir du code et de l'historique Git

## Contexte

Pour montrer la fenêtre d'installation de Steam **dans** Gamer Room, l'idée la plus directe était d'en faire une
« fenêtre enfant » du hub avec la fonction Windows `SetParent`. Elle aurait suivi le hub automatiquement.

Essayé : Steam ferme ses petites fenêtres (« Installer ») en fermant leur **fenêtre racine**… qui était devenue
Gamer Room. Le hub se fermait, et les fenêtres de Steam étaient détruites avec lui.

## Décision

La fenêtre de l'autre programme reste une **fenêtre normale** de ce programme. Gamer Room ne change ni son style ni
son « parent » : il la **déplace** seulement, juste au-dessus du panneau, toutes les 300 ms.

## Alternatives écartées

- **`SetParent`** : voir ci-dessus, Steam fermait Gamer Room.
- **Laisser la fenêtre s'ouvrir n'importe où** : elle passait par-dessus Gamer Room, cassait l'effet console, et la
  barre des tâches réapparaissait.

## Conséquences

- ✅ Les launchers se comportent normalement, ils ne « savent » pas qu'ils sont dans Gamer Room.
- ⚠️ Il faut surveiller en continu la position de la fenêtre (le programme peut la déplacer, l'agrandir…).

## Liens

- Fichiers : `src/main/launcherEmbed.ts`, `src/main/windowManager.ts` (section 9 bis)
- Page : [Panneau des fenêtres](../fonctionnalites/panneau-des-fenetres.md)
