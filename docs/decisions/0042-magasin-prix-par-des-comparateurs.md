# 0042. Les prix du Magasin viennent de comparateurs, et on n'achète jamais dans Gamer Room

- **Date :** 18/12/2026
- **Statut :** Acceptée
- **Qui :** Isaac

## Contexte

Isaac voulait un **Magasin** avec tous les jeux à acheter, les meilleurs prix du moment, une fiche par jeu, et le
choix de l'endroit où l'acheter : le launcher, ou un site de **clés** moins cher. Au premier essai, les « Sites de
clés » ne montraient presque qu'Instant Gaming, alors que pour Gray Zone Warfare, Kinguin, K4G, G2A ou Gameseal
étaient moins chers (sa capture de DLCompare).

Il faut donc les prix de dizaines de sites, dans la monnaie du joueur, sans clé d'API ni compte (l'appli tourne
chez tout le monde), et sans jamais toucher à un paiement.

## Décision

- **Les prix viennent de sources publiques et de comparateurs** : Steam et GOG (prix exacts), Instant Gaming,
  **DLCompare** (plus de 40 sites de clés, places de marché comprises, frais de paiement et code promo compris) et
  **CheapShark** (Epic, Ubisoft, sites de clés officiels ; prix américains, écrits « ≈ »).
- **Gamer Room n'achète rien** : « Acheter ici » ouvre l'offre dans le panneau des fenêtres, dans Steam ou dans le
  navigateur du joueur, où il paie avec son compte.
- **Seulement ce qui marche vraiment** : clés pour PC, édition normale, valables dans le pays du joueur ; ni
  ventes de compte ni cadeaux Steam. Les places de marché sont signalées comme telles.

## Alternatives écartées

- **Lire chaque site de clés lui-même** : G2A et Kinguin refusent les programmes (protection anti-robot Akamai :
  réponse 403), Gameseal et Difmark aussi (Cloudflare), la recherche de K4G ne répond pas (404). Eneba répond, mais
  ce ne serait qu'un site de plus, à refaire à chaque changement de sa page.
- **AllKeyShop / Keyforsteam** (autres comparateurs) : ne répondaient pas aux demandes d'un programme.
- **CheapShark seul** : il ne suit pas les places de marché, et ses prix sont ceux des États-Unis.
- **Acheter dans Gamer Room** (une page de paiement dans l'appli) : il faudrait toucher aux moyens de paiement et aux
  comptes du joueur. Hors de question : le navigateur du joueur le fait déjà, en sécurité.
- **Montrer les ventes de compte et les cadeaux Steam** (souvent les moins chers) : un compte acheté est interdit par
  Steam, un cadeau est souvent limité à une région. Le joueur risquerait de payer pour rien.

## Conséquences

- ✅ Pour Elden Ring : 22 sites, G2A le moins cher à 28,19 € frais compris (Instant Gaming 32,99 €, Steam 38,99 €).
- ✅ Aucune clé, aucun compte, aucun paiement dans Gamer Room.
- ⚠️ DLCompare et Instant Gaming n'ont pas d'interface officielle : si leurs pages changent, leur liste devient vide
  (rien ne plante, mais il faudra adapter `dlCompare.ts` / `instantGaming.ts`).
- ⚠️ Les liens passent par DLCompare et CheapShark, qui y gagnent une commission : c'est ce qui les fait vivre, et ce
  qu'ils demandent en échange.
- ⚠️ Une place de marché n'a pas la garantie de l'éditeur : la fiche le dit au joueur.

## Liens

- Fichiers concernés : `src/main/shop/` (surtout `dlCompare.ts`, `shop.ts`)
- Page de la doc : [Magasin](../fonctionnalites/magasin.md)
