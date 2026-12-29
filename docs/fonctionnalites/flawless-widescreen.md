# Flawless Widescreen

**Mots-clés :** FWS, ultrawide, 21:9, 32:9, écran large, correctif, fix, FPS débloqués, Fix Enabled, module,
plugin, administrateur, autorisation une seule fois, tâche planifiée, schtasks, UAC

**Fichiers :**
[flawless.ts](../../src/main/flawless.ts) ·
[adminTasks.ts](../../src/main/adminTasks.ts) ·
[inside.tsx](../../src/renderer/src/panels/settings/inside.tsx) (sa page, dans les Paramètres) ·
[GameSettings.tsx](../../src/renderer/src/panels/GameSettings.tsx) (le correctif d'un jeu) ·
[FlawlessSettings.tsx](../../src/renderer/src/components/FlawlessSettings.tsx) ·
[FlawlessOption.tsx](../../src/renderer/src/components/FlawlessOption.tsx) (la même chose dans les DA de test) ·
[gameLauncher.ts](../../src/main/gameLauncher.ts)

## En une phrase

**Flawless Widescreen** (FWS) est un programme qui corrige les jeux pour les écrans larges (ultrawide), les FPS…
Gamer Room le démarre avant le jeu avec le bon correctif **déjà activé**, alors que d'habitude il faut recocher
« Fix Enabled » à la main à chaque fois.

## Ce que voit le joueur

- **Paramètres → Appli → « Flawless Widescreen »** (sous « Pour les curieux ») : où FWS a été trouvé (ou un bouton pour
  indiquer son dossier), et l'**autorisation administrateur**, donnée une seule fois.
- **[Réglages du jeu](./gerer-la-bibliotheque.md) → « Correctif Flawless Widescreen »** (aussi sous « Pour les curieux », et
  seulement si FWS est installé) :
  - **Automatique** : le correctif reconnu pour ce jeu ;
  - **Désactivé** : jamais de correctif ;
  - un correctif précis, choisi à la main.
- Dans les [DA de test](./da-cinema-et-pop.md) : Paramètres → Général, et la fenêtre « Modifier le jeu ».
- Au clic sur « Jouer », l'écran de chargement indique la préparation de FWS, puis le jeu démarre avec le correctif.

## Comment ça marche

### Comment FWS range ses correctifs

- Chaque jeu pris en charge a un **module** : `<dossier de FWS>\PluginCache\<plugin>\Modules\<module>\`.
- Le script du module (`Dependencies\Scripts\<module>.lua`) indique le `.exe` du jeu :
  `Process_EXEName = "P5R.exe"`. C'est comme ça que Gamer Room reconnaît le correctif d'un jeu.
- Les réglages du correctif sont dans `EnviromentState.xml`. FWS retient tout **sauf** la case « Fix Enabled »,
  qu'il remet à 0 : c'est pour ça qu'il fallait la recocher.

### Au clic sur « Jouer »

```mermaid
flowchart TD
    A["« Jouer »"] --> B{"FWS déjà ouvert ?"}
    B -- oui --> C["On le ferme<br/>(il doit relire ses réglages)"]
    B -- non --> D
    C --> D["On coche « Fix Enabled »<br/>dans le fichier du correctif"]
    D --> E["On lance FWS en administrateur<br/>(sans fenêtre d'autorisation)"]
    E --> F["On attend qu'il soit prêt<br/>(30 s max, + 3 s)"]
    F --> G["gameLauncher.ts lance le jeu"]
```

FWS reste ouvert après le jeu.

### Administrateur sans la fenêtre « Voulez-vous autoriser… ? » ([adminTasks.ts](../../src/main/adminTasks.ts))

FWS a besoin des droits administrateur (il modifie le jeu en mémoire). Pour éviter la fenêtre de Windows à chaque
lancement, Gamer Room crée une **tâche planifiée** Windows avec « Exécuter avec les autorisations maximales » :

- **créer** la tâche demande l'autorisation **une seule fois** ;
- ensuite, Gamer Room n'a plus qu'à la **déclencher** (`schtasks /Run`) : aucune fenêtre.

Chaque tâche ne lance **qu'un seul programme précis** : elle ne donne pas les droits administrateur à Gamer Room. On
peut les voir ou les supprimer dans le Planificateur de tâches de Windows (dossier « Gamer Room »).

## Pièges et choses à savoir

- **Anti-triche** : un correctif dont le script parle d'anti-cheat n'est **jamais** activé en automatique (risque de
  sanction en ligne). Seulement s'il est choisi à la main.
- FWS est souvent dans `Program Files` : l'autorisation unique donne aussi le droit de modifier ses fichiers de réglages.
- **Rien n'est propre à un jeu** : tout est lu dans les fichiers de FWS, donc ça marche sur n'importe quel PC.
- Si la fenêtre de FWS n'apparaît pas, le jeu est lancé quand même.

## Pour aller plus loin

- [Lancement d'un jeu](./lancement-d-un-jeu.md) · [Paramètres](./parametres.md)
