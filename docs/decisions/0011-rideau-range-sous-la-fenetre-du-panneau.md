# 0011. Sur l'écran de chargement, le rideau se range sous la fenêtre montrée

- **Date :** 29/11/2026
- **Statut :** Acceptée
- **Qui :** Isaac (avec Claude), ticket #44

## Contexte

Pendant un lancement, le rideau (l'écran de chargement) est « toujours au-dessus » : les launchers s'ouvrent derrière
lui. Pour montrer une fenêtre dans le panneau (« Afficher le launcher »), Gamer Room mettait cette fenêtre
« toujours au-dessus » elle aussi, par-dessus le rideau.

Le launcher Larian (Divinity: Original Sin 2) se retire **lui-même** ce réglage, en boucle, pendant ses ~6 premières
secondes (mesuré : il n'est jamais resté au-dessus, même remis toutes les 0,3 s). Le joueur voyait un cadre vide ; en
fermant puis rouvrant le panneau quelques secondes plus tard, ça marchait. Et entre deux fenêtres « toujours
au-dessus », c'est la dernière remontée qui gagne : le rideau, remonté après, la cachait aussi.

## Décision

Pendant que le panneau montre une fenêtre sur l'écran de chargement, c'est le **rideau** (notre fenêtre) qui se range
**juste derrière** elle, et n'est plus « toujours au-dessus ». Vérifié toutes les 300 ms ; il redevient « toujours
au-dessus » à la fermeture du panneau. Comme le hub quand le joueur va dans un autre programme.

## Alternatives écartées

- **Remettre la fenêtre au-dessus en boucle** : une course contre l'autre programme, perdue avec Larian (cadre vide).
- **Attendre qu'elle soit « prête »** avant de la montrer : aucun signe fiable de « prête » pour une fenêtre qu'on
  ne sait pas lire ; et le joueur attendrait devant un écran figé.

## Conséquences

- ✅ Windows accepte toujours qu'on déplace nos propres fenêtres : ce que l'autre programme fait de son côté ne
  change plus rien.
- ✅ Le même code pour toutes les fenêtres montrées pendant un lancement (launchers, installateurs, connexions…).
- ⚠️ Pendant ce temps, le rideau n'est plus « toujours au-dessus » : les autres programmes restent derrière grâce au
  verrou de la main du bouclier (`wm.lockForeground`), pas grâce au rideau.

## Liens

- Fichiers concernés : `src/main/launcherEmbed.ts` (`keepCurrentAboveCurtain`), `src/main/curtain.ts`
- Pages de la doc : [Panneau des fenêtres](../fonctionnalites/panneau-des-fenetres.md),
  [Le rideau](../fonctionnalites/rideau.md)
