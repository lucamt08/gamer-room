# 0012. Lire les fenêtres des launchers et appuyer sur leurs boutons à la place du joueur

- **Date :** 30/11/2026
- **Statut :** Acceptée (remplace en partie la [0010](./0010-apprendre-le-vrai-jeu-plutot-que-deviner.md))
- **Qui :** Isaac (avec Claude)

## Contexte

Quand une fenêtre bloque un lancement (le launcher de l'éditeur où il faut cliquer « Jouer », une mise à jour, une
question…), Gamer Room montrait la **vraie fenêtre** dans le panneau de l'écran de chargement. Ça marche, mais on
sort de l'ambiance console : il faut viser un petit bouton au stick dans une fenêtre pas faite pour la manette.

La fiche 0010 avait écarté « cliquer Jouer à la place du joueur » : dans le launcher Larian (Divinity: Original
Sin 2), le bouton « Jouer » est dessiné dans une page web que Windows ne sait pas lire, et cliquer à un endroit fixe
casse au premier changement de mise en page.

Essais faits le 29-30/11/2026 sur le launcher Larian :

| Essai | Résultat |
| --- | --- |
| Faux clic envoyé par message (`PostMessage`) | ❌ ignoré (le launcher est en WPF) |
| Bouton « Jouer » caché lu par l'accessibilité de Windows | ✅ le jeu démarre, mais seulement parce que Larian a un écran « hors ligne » caché : propre à ce launcher |
| **Photo de la fenêtre + lecture du texte (OCR) + vrai clic à travers un rideau** | ✅ « JOUER » lu en 40 ms, le jeu démarre, l'écran est resté noir |

## Décision

Gamer Room **lit ce qui est écrit** dans la fenêtre, comme le ferait le joueur : photo de la fenêtre même cachée
(`PrintWindow`), lecture du texte avec l'OCR intégré à Windows, boutons = rectangles de couleur qui contiennent un
mot court, ou mots d'action connus. Puis, dans cet ordre :

1. **Un seul bouton « Jouer »** (ou « Play », « Lancer »…) et rien à taper : Gamer Room clique dessus **tout seul**,
   derrière l'écran de chargement. Le joueur a déjà choisi de jouer en lançant le jeu.
2. Sinon (mise à jour, installation, question…) : la fenêtre est **traduite** en boutons de Gamer Room, avec son
   texte. Le joueur choisit à la manette ; Gamer Room clique pour lui dans la fenêtre cachée.
3. Sinon (connexion, rien de lisible, trop de boutons, clic impossible) : la **vraie fenêtre** dans le panneau,
   comme avant. Le joueur peut aussi la demander (« Afficher la fenêtre »).

Le clic est un **vrai** clic de souris : la fenêtre monte juste sous Gamer Room, Gamer Room laisse passer la souris
(`setIgnoreMouseEvents`), on **vérifie** que le clic tomberait bien sur elle, le curseur (invisible) y va, clique et
revient.

Ce que les essais avec Steam, Epic, Battle.net et Riot ont appris (01/12/2026), toujours réglé par une règle
générale, jamais par launcher :

- une **boîte posée par-dessus** une page (Epic) → seulement son contenu ;
- une **page entière** (Battle.net, Riot : menus, amis…) → seulement le bouton principal ;
- la **fenêtre de fichiers** de Windows → montrée telle quelle (on y parcourt des dossiers) ;
- les boutons d'**achat** ne sont jamais proposés ;
- les programmes faits avec Chrome ne se redessinent pas cachés : on leur laisse un instant après chaque clic.

## Alternatives écartées

- **L'accessibilité de Windows (UI Automation) pour tout** : les pages web de Steam / Epic ne s'y laissent pas lire,
  et chez Larian elle ne voit qu'un bouton caché. Gardée seulement pour les boîtes de dialogue classiques de Windows
  (leurs vrais boutons, appuyés sans souris).
- **Faux clics par message** : ignorés par WPF et beaucoup d'autres.
- **Une liste de launchers avec la place de leur bouton** : une solution par launcher, qui casse à chaque mise à
  jour (règle du projet : toujours une solution générale).
- **Lancer directement le vrai .exe** : c'est toujours fait quand on le connaît (0010), mais il faut un premier
  lancement par le launcher pour l'apprendre.

## Conséquences

- ✅ Marche avec n'importe quel launcher où « Jouer » est **écrit** : rien de propre à un jeu.
- ✅ Le joueur reste dans Gamer Room, à la manette, même pour une mise à jour ou une installation Steam.
- ⚠️ **Jamais pour une connexion** : Gamer Room ne lit ni ne tape aucun mot de passe (repérée à ses mots :
  « mot de passe », « se connecter »…).
- ⚠️ Un bouton sans texte (icône seule) ou un texte stylisé n'est pas lu : on retombe sur la vraie fenêtre.
- ⚠️ Windows interdit de cliquer dans un programme lancé en administrateur : vraie fenêtre aussi.
- ⚠️ La souris bouge ≈ 0,2 s (curseur invisible, remis à sa place) : un joueur qui la touche à ce moment-là peut
  gêner le clic.

## Liens

- Fichiers concernés : `src/main/windowReader.ts`, `src/main/windowOcr.ts`, `src/main/hiddenClick.ts`,
  `src/main/launcherEmbed.ts`, `src/main/gameLauncher.ts`, `src/renderer/src/components/LauncherPanel.tsx`
- Pages de la doc : [Panneau des fenêtres](../fonctionnalites/panneau-des-fenetres.md),
  [Quand le lancement attend le joueur](../fonctionnalites/lancement-bloque.md)
