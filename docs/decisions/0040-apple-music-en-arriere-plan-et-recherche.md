# 0040. Apple Music tourne en arrière-plan, et la recherche passe par MusicKit

- **Date :** 18/12/2026
- **Statut :** Acceptée
- **Qui :** Isaac

## Contexte

Apple Music marche par son site, dans un navigateur à part de Gamer Room
([décision 0037](./0037-musique-sur-le-web-dans-un-navigateur-a-part.md)). Le bouton « Apple Music » du Lecteur
ouvrait ce site dans le panneau, même quand le joueur était déjà connecté. Isaac : il ne faut pas que la page se lance
« visuellement » sur Gamer Room, « ça peut se passer entièrement en arrière-plan, je le contrôle via le lecteur ».
Il voulait aussi pouvoir **chercher une musique et la lancer** depuis le Lecteur, sans aller dans la page.

## Décision

- **Connecté : rien ne se montre.** Le navigateur démarre caché derrière le hub (`startWebPlayerHidden`,
  `webPlayers.ts`), et Gamer Room le garde derrière (`keepBehindHub`). Tout se pilote depuis le Lecteur. La page ne
  s'affiche, dans le panneau, que s'il faut se connecter.
- **La recherche passe par MusicKit**, l'outil d'Apple déjà présent dans la page : le catalogue
  (`/v1/catalog/<pays>/search`), demandé dans la page, avec la connexion du joueur. Les résultats sont affichés par
  Gamer Room (`MusicSearch.tsx`), et un clic les lance (`setQueue`).
- Écrire dans la recherche démarre Apple Music tout seul s'il ne tourne pas encore.

## Alternatives écartées

- **Ouvrir le site dans le panneau à chaque fois** (comme avant) : c'est ce qu'Isaac ne voulait plus ; on voit une page
  web, alors que le Lecteur sait déjà tout faire.
- **Chercher en tapant dans la page d'Apple** (remplir son champ de recherche, cliquer sur un résultat) : ça casse au
  moindre changement de son site, et il faudrait montrer la page.
- **L'API officielle d'Apple Music** : il faut un compte développeur Apple payant et une clé par appli
  ([décision 0037](./0037-musique-sur-le-web-dans-un-navigateur-a-part.md)).
- **Lâcher le « toujours au-dessus » du hub d'un coup** à la fin du démarrage caché : Windows remettait le navigateur
  DEVANT le hub (la page apparaissait ~6 s après le clic). Ses fenêtres sont d'abord envoyées tout en bas
  (`wm.sendToBack`), le hub n'est relâché qu'après.

## Conséquences

- ✅ Apple Music se comporte comme une partie de Gamer Room : on ne voit jamais de page web, sauf pour se connecter.
- ✅ Chercher et lancer une musique se fait à la manette, avec le clavier virtuel.
- ⚠️ La recherche dépend de MusicKit dans la page : si Apple change son site, elle peut ne plus rien trouver (la
  page, elle, marche toujours, et le panneau peut la montrer).
- ⚠️ Ce qui est cherché ne doit jamais aller dans le journal.

## Liens

- Fichiers concernés : `src/main/webPlayers.ts`, `src/main/appleMusicWeb.ts`,
  `src/renderer/src/components/MusicSearch.tsx`, `src/renderer/src/components/useMusicSearch.ts`,
  `src/renderer/src/components/MediaPanel.tsx`
- Page de la doc : [Musique et vocal](../fonctionnalites/musique-et-vocal.md)
