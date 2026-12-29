# 0063. La fenêtre d'un autre programme apparaît comme une mise au point

- **Date :** 23/12/2026
- **Statut :** Acceptée
- **Qui :** Isaac

## Contexte

Depuis la [décision 0016](./0016-vitrine-masque-et-photo.md), la fenêtre de Steam (ou d'Epic…) arrivait comme une
fenêtre de Gamer Room : elle naissait du bouton cliqué ou montait du bas, et le hub reculait derrière. Isaac la trouvait
« un peu trop brusque » : elle doit « juste apparaître, tout simplement », et le fond se flouter.

Deuxième souci, trouvé en l'essayant : Steam **fermé**, on clique sur « Installer », Steam démarre… et rien ne s'ouvre.
Il fallait recliquer, et rien ne disait que ça travaillait.

## Décision

**1. Une mise au point.** Pendant que le hub devient flou, la fenêtre passe de floue à nette, **sur place**, en une
demi-seconde. En partant, l'inverse, en un tiers de seconde. Rien ne grandit, ne glisse ni ne recule.

**Seulement pour ce qui vient d'un autre programme** : Steam, Epic, Battle.net, Riot, une page web, et la
[carte « Installer »](./0070-carte-installer-miroir-du-magasin.md) qui les remplace. Rechercher, Paramètres, Lecteur
audio… gardent leur glissement ([0036](./0036-fenetres-qui-montent-du-bas.md)) : une fenêtre de Gamer Room fait partie
de l'appli, elle glisse ; celle d'un autre programme vient d'ailleurs, elle apparaît.

**2. Steam fermé : dire que ça vient, et redemander.** Le hub se floute tout de suite et dit « Steam démarre… », avec
« Annuler ». Si Steam a fini de démarrer sans ouvrir la bonne fenêtre, Gamer Room refait la demande, 3 fois au plus. Un
deuxième clic pendant l'attente ne fait plus rien (il annulait tout).

La cause est dans Steam : il n'ouvre « Installer » dans une petite fenêtre **à part** que si sa grande fenêtre ne se voit
pas. Sinon, il l'ouvre **dedans**, là où le joueur ne la voit pas. Or la première version de cette mise au point gardait
les fenêtres cachées éveillées derrière le hub (sinon leur photo est vide) : celle de Steam se croyait visible. Elle ne
l'est plus que le temps de préparer la bonne fenêtre (`wakeHidden`).

## Alternatives écartées

- **Les trois autres façons de la maquette** (`maquettes/fenetres-douces`) : un simple fondu, le fond d'abord puis la
  fenêtre, ou une fenêtre qui arrive noire et « s'allume ». Isaac les a comparées et a pris la mise au point.
- **La même mise au point partout**, Paramètres compris : c'était sa première idée. Après l'avoir vue dans la maquette, il
  ne l'a gardée que pour « ce qui est en dehors de l'application ».
- **Un départ vif** (`ease-out`) : c'est lui qui paraissait brusque. Mesuré sur la fenêtre de Steam : 3,5 fois plus vif au
  début qu'une courbe en S, qui part lentement et arrive lentement.
- **Attendre plus longtemps que Steam soit prêt** : inutile. Une fois la demande partie dans sa grande fenêtre, la petite
  ne vient plus jamais. Il faut fermer et redemander.

## Conséquences

- ✅ La même arrivée partout : dans le hub et sur l'écran de chargement, pour une fenêtre, une carte ou une question.
- ✅ On sait toujours où on en est : « Steam démarre… », « Ouverture de Steam… », « Un instant… ».
- ⚠️ Le hub doit être **déjà flou** quand la fenêtre commence à se voir, sinon son dessin net se voit à travers elle.
- ⚠️ Ne jamais donner cette animation à une fenêtre de Gamer Room (`Modal.tsx`, `morph.ts`).
- ⚠️ Les pièges sont nombreux (Windows et Chromium ont leurs propres animations, une fenêtre cachée s'endort, l'ombre
  arrive d'un coup…) : ils sont dans la page ci-dessous.
- ⚠️ Chez Epic, une à trois images de sa bibliothèque se voient dans le cadre juste après « Installer ». Laissé comme ça.

## Liens

- Fichiers concernés : `src/main/launcherEmbed.ts`, `src/main/storeStart.ts`, `src/main/panelMask.ts`,
  `src/renderer/src/components/LauncherPanel.tsx`, `src/renderer/src/components/PanelWaiting.tsx`,
  `src/renderer/src/styles.css`
- Page de la doc : [Le panneau des fenêtres](../fonctionnalites/panneau-des-fenetres.md)
