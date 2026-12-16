# 0030. Compte PlayStation : garder 10 jours de lecture, jamais le NPSSO

- **Date :** 16/12/2026
- **Statut :** Acceptée
- **Qui :** Luca

## Contexte

Pour la [Collection](../fonctionnalites/collection.md), on voulait montrer les jeux joués sur PS4 / PS5, avec les
heures et les trophées. Sony n'a **pas d'API publique** ni de bouton « Se connecter avec PlayStation » pour les
applis comme la nôtre. La seule façon : l'API de l'appli PlayStation pour téléphone, avec le **NPSSO**, le cookie de
connexion du compte Sony, que le joueur copie sur une page de Sony.

Un test sur le compte de Luca (décembre 2026) a montré :
- NPSSO : ~60 jours, et Sony n'en redonne pas un nouveau à la connexion ;
- token d'accès : 1 h ; token de rafraîchissement : **10 jours**, et le rafraîchir ne redonne **pas** 10 jours.

## Décision

Le NPSSO sert **une seule fois** (à l'enregistrement dans les Paramètres) puis est oublié. On ne garde que le
**token de rafraîchissement**, chiffré par Windows (`safeStorage`), et une **copie** des jeux (« instantané ») que la
Collection affiche toujours. Après 10 jours, le joueur recolle un code s'il veut des chiffres à jour.

## Alternatives écartées

- **Garder le NPSSO** (chiffré) pour se reconnecter tout seul pendant 2 mois : plus pratique, mais une fuite ouvrirait
  **tout** le compte Sony (infos personnelles, Store) ; pour une simple vitrine, pas la peine. Pourra devenir une
  option « Rester connecté » plus tard.
- **Ouvrir la page de connexion de Sony dans une fenêtre de Gamer Room** pour récupérer le code tout seul : plus
  simple pour le joueur, mais Sony bloque peut-être ce genre de fenêtre, et il faudrait retaper le mot de passe à
  chaque fois. À essayer plus tard.
- **Un serveur à nous** : jamais (pas de serveur dans Gamer Room, voir [0027](./0027-amis-sans-serveur-par-nostr.md)).

## Conséquences

- ✅ Une clé volée ne vaut au plus que 10 jours de lecture, avec les droits de l'appli mobile.
- ✅ La Collection reste affichée même connexion expirée.
- ✅ Pas de serveur : rien ne quitte le PC, sauf vers Sony.
- ⚠️ L'API n'est pas officielle : Sony peut la changer, et l'identifiant de l'appli mobile est celui de Sony
  (zone grise de ses conditions d'utilisation, faible risque pour de la lecture). Gamer Room n'est pas affilié à Sony.
- ⚠️ Recoller un code tous les 10 jours pour avoir des chiffres frais.

## Liens

- Fichiers concernés : `src/main/psn/psnAuth.ts`, `src/main/psn/psnGames.ts`, `src/renderer/src/components/PsnSettings.tsx`
- Page de la doc : [Collection](../fonctionnalites/collection.md)
