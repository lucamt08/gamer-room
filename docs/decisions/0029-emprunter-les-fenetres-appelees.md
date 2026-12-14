# 0029. Emprunter la fenêtre qu'un launcher appelle (navigateur…)

- **Date :** 13/12/2026
- **Statut :** Acceptée
- **Qui :** Isaac

## Contexte

Isaac clique sur « Installer » pour un jeu Epic. Epic n'est plus connecté : il ouvre une **page de connexion dans le
navigateur**. Le navigateur passe devant Gamer Room, et le joueur se retrouve sur le bureau de Windows, sans
manette, hors de « l'expérience console ».

Pourquoi ça arrivait : pendant que le panneau montre la fenêtre d'un launcher, Gamer Room regarde quelle fenêtre a
la main. Si ce n'est ni lui ni le launcher, il pensait que **le joueur était parti exprès** dans un autre programme
(Alt+Tab), et se rangeait poliment derrière. Or là, ce n'est pas le joueur qui est parti : c'est le launcher qui a
**appelé** un autre programme.

Pendant un lancement, c'était pire : Gamer Room verrouille la main (le « bouclier »), donc la page s'ouvrait
**derrière** l'écran de chargement. Le joueur attendait sans rien voir.

Isaac veut une règle **générale** : reconnexion, page à accepter, launcher qui se met à jour… le joueur doit
toujours pouvoir finir sans quitter Gamer Room, manette en main.

## Décision

Le panneau **emprunte** la fenêtre appelée : il la montre comme celle d'un launcher, puis la **remet où elle
était**, sans jamais la fermer (c'est le navigateur du joueur, avec ses onglets).

Gamer Room ne lit pas le contenu des fenêtres. Il reconnaît une fenêtre « appelée » à deux signes
([summonedWindows.ts](../../src/main/summonedWindows.ts)) :

1. **Un autre programme prend la main alors que le joueur n'a rien fait pour changer de programme** (ni Alt+Tab,
   ni touche Windows, ni clic sur un autre écran). Windows ne laisse un programme prendre la main que si celui qui
   l'avait l'y autorise : c'est donc bien le launcher montré qui l'a appelé.
2. **Sa fenêtre clignote dans la barre des tâches** : Windows lui a refusé la main (pendant un lancement, Gamer Room
   la verrouille), elle « demande l'attention ». Seulement pour le navigateur par défaut ou un programme démarré
   depuis le début : une messagerie qui clignote pour un message n'a rien à voir.

On revient au launcher tout seul quand il reprend la main ou ouvre une nouvelle fenêtre, ou avec B / Échap.

Même idée pour un launcher qui **se ferme pour se mettre à jour** : si sa fenêtre se ferme toute seule, que son
programme s'arrête et que le même programme redémarre, le panneau reste ouvert (« … redémarre ») et montre sa
nouvelle fenêtre, au lieu de se fermer au bout de 2 secondes.

## Alternatives écartées

- **Une page de connexion faite par Gamer Room** (le joueur tape son identifiant dans Gamer Room) : c'est le
  launcher qui fabrique son lien de connexion, on ne peut pas le remplacer. Et surtout, Gamer Room ne doit jamais
  voir un mot de passe.
- **Une liste de cas** (« si Epic, alors chercher Chrome ») : ça ne marche que pour les cas qu'on a déjà vus, et
  le navigateur change d'un PC à l'autre. La règle ci-dessus ne nomme aucun magasin ni aucun navigateur.
- **Laisser faire et afficher un message** (« Epic t'attend dans ton navigateur ») : le joueur sort quand même de
  Gamer Room, et à la manette il est coincé.
- **Fermer la fenêtre empruntée avec le panneau**, comme celles des launchers : fermerait le navigateur du joueur
  et tous ses onglets.
- **Remettre agrandie une fenêtre qui l'était** : Windows ne sait pas agrandir une fenêtre sans lui donner la
  main, elle passerait devant Gamer Room. Elle est rendue réduite dans la barre des tâches, « à rouvrir agrandie ».

## Conséquences

- ✅ Une page de connexion, un lien à accepter, l'appli d'un autre magasin : tout reste dans le panneau, pilotable
  à la manette.
- ✅ Rien de propre à un launcher ou à un navigateur : ça marche sur un autre PC sans rien régler.
- ⚠️ **Ce que Windows interdit** : une fenêtre d'un programme lancé « en administrateur » ne se laisse ni déplacer
  ni piloter (Gamer Room la laisse passer devant, comme avant), et la question « Voulez-vous autoriser cette
  application à apporter des modifications ? » de Windows s'affiche sur un écran à part où aucune appli n'a le
  droit d'aller. Pour ces deux cas, il faut encore la souris ou le clavier.
- ⚠️ Le panneau montre TOUTE la fenêtre du navigateur (rétrécie), donc la page que le joueur y avait ouverte si le
  launcher n'a pas créé d'onglet. Le titre d'une fenêtre empruntée n'est jamais écrit dans le journal.
- ⚠️ Une fenêtre empruntée est déplacée et rétrécie le temps du panneau. Si Gamer Room plante à ce moment-là, elle
  reste à sa taille de panneau.

## Liens

- Fichiers concernés : `src/main/summonedWindows.ts`, `src/main/launcherEmbed.ts`, `src/main/gameLauncher.ts`,
  `src/main/windowManager.ts` (section 16)
- Page de la doc : [Panneau des fenêtres](../fonctionnalites/panneau-des-fenetres.md)
- Fiche liée : [0006 · Panneau pour les fenêtres des autres programmes](./0006-panneau-pour-les-fenetres-des-autres-programmes.md)
