# Les langues de Gamer Room

**Mots-clés :** langue, langues, traduction, traduire, Language, français, anglais, espagnol, allemand, italien,
portugais, brésilien, néerlandais, polonais, turc, russe, japonais, chinois, langue de Windows, automatique, globe,
revenir au français, i18n, locales, dictionnaire, clé, pluriel, texte oublié, npm run langues, police, cyrillique,
alphabet, dates, nombres

**Fichiers :**
[index.ts](../../src/shared/i18n/index.ts) ·
[languages.ts](../../src/shared/i18n/languages.ts) ·
[locales/](../../src/shared/i18n/locales/en.json) (en, es, de, it, pt, nl, pl, tr, ru, ja, zh) ·
[appLanguage.ts](../../src/main/appLanguage.ts) ·
[language.ts](../../src/renderer/src/i18n/language.ts) ·
[languageBefore.ts](../../src/renderer/src/i18n/languageBefore.ts) (« Revenir au français ») ·
[rich.tsx](../../src/renderer/src/i18n/rich.tsx) ·
[inside.tsx](../../src/renderer/src/panels/settings/inside.tsx) (la page de la langue, dans les Paramètres) ·
[LanguageSettings.tsx](../../src/renderer/src/components/LanguageSettings.tsx) (la même liste, au premier démarrage et dans les DA
de test) ·
[languageSettings.css](../../src/renderer/src/components/languageSettings.css) ·
[fonts-by-language.css](../../src/renderer/src/theme/fonts-by-language.css) ·
[accountServerTexts.ts](../../src/main/account/accountServerTexts.ts) ·
[langues.js](../../server/comptes/src/langues.js) ·
[verifier.mjs](../../scripts/langues/verifier.mjs) ·
[lire.mjs](../../scripts/langues/lire.mjs)

## En une phrase

Gamer Room parle **12 langues**, au choix dans Paramètres → Appli → « Langue », et tout change tout de suite, sans redémarrer.

## Ce que voit le joueur

Français, anglais, espagnol, allemand, italien, portugais (Brésil), néerlandais, polonais, turc, russe, japonais et
chinois simplifié. Au départ, Gamer Room prend **la langue de Windows** (« Automatique »). S'il ne la parle pas :
l'anglais.

### S'y retrouver dans une langue qu'on ne lit pas

C'est la règle la plus importante : une erreur de langue doit se réparer sans rien comprendre à l'écran.

- **« Language »**, toujours en anglais : avec un globe, sur l'accueil du [premier démarrage](./premier-demarrage.md) et tout en
  bas de la fenêtre Paramètres des [DA de test](./da-cinema-et-pop.md) ; et dans le menu de l'icône près de l'horloge, quand
  elle y est.
- **La recherche** : dans la page Paramètres, écrire « language », « english » ou « deutsch » dans « Chercher un réglage » trouve
  la langue, quelle que soit celle de l'écran.
- **Chaque langue est écrite dans sa langue** (« Deutsch », « 日本語 »), jamais traduite : on reconnaît la sienne.
- **« Revenir au français »** (dans la langue d'avant) reste en haut de la liste après un changement, même si on a
  quitté la page entre-temps. Plusieurs langues essayées de suite : le bouton ramène à la première.

### Ce qui change avec la langue

- Tous les textes de Gamer Room, et la façon d'écrire les dates, les nombres, les pourcentages et les listes.
- Les fiches des jeux : Steam, GOG, Epic et Wikipédia sont interrogés dans la langue du joueur.
- Les **actus** : trois sites de jeux vidéo par langue (voir [Nouveautés](./nouveautes.md)).
- Les accents du [clavier virtuel](./recherche-et-clavier-virtuel.md), et une page en cyrillique pour le russe.
- Les mails du [compte Gamer Room](./compte-gamer-room.md).

Ce qui **ne change pas** : les prix et la monnaie (ils suivent le pays de Windows, pas la langue), les noms des jeux
et des produits, le dossier `Sauvegardes` des copies (un dossier renommé ne serait plus retrouvé), et le journal.

## Comment ça marche

### Le français du code est la clé

Dans le code, on écrit le texte en français dans une petite fonction, `t` :

```ts
t('Retour')                            // « Back » en anglais
t('{jeu} ajouté', { jeu: game.name })  // une valeur au milieu
tn(count, '{n} jeu', '{n} jeux')       // un pluriel
```

`t` cherche ce texte dans le fichier de la langue ([locales/](../../src/shared/i18n/locales/en.json)) et renvoie la
traduction. Pas encore traduit : l'anglais, sinon le français. Il n'y a donc jamais de trou à l'écran.

Un même mot français se traduit parfois de deux façons (« Note » sur 5 étoiles, ou petit texte) : on ajoute une
précision après `¦`, jamais affichée : `t('Note¦sur 5 étoiles')`.

### Du choix à l'écran

1. Le réglage `language` est rangé dans `settings.json` (absent = la langue de Windows).
2. [appLanguage.ts](../../src/main/appLanguage.ts) (processus principal) lit **seulement** le fichier de cette langue.
3. Chaque fenêtre reçoit ses textes avant de s'afficher ; à chaque changement, elles sont toutes prévenues
   (`languageChanged`) et se redessinent.
4. Ce qui gardait des textes en mémoire (nouveautés, magasin, fiches) les oublie et les redemande.

Dans l'interface, un `useMemo` ou un `useEffect` qui prépare des textes doit avoir `useLanguage()` dans sa liste,
sinon il garde l'ancienne langue.

### Vérifier que rien n'est oublié : `npm run langues`

[verifier.mjs](../../scripts/langues/verifier.mjs) lit tout le code comme un arbre (pas comme du texte) et signale :

- un texte affiché écrit en français sans passer par `t` ;
- un texte absent d'une langue, une `{valeur}` ou une balise perdue, une forme de pluriel qui manque ;
- un vieux texte qui ne sert plus ;
- un message du serveur des comptes que l'appli ne connaît pas.

| Commande | À quoi ça sert |
| --- | --- |
| `npm run langues` | Tout vérifier |
| `npm run langues -- --manquants de` | Ce qui manque dans une langue, prêt à traduire |
| `npm run langues -- --ranger` | Remettre les fichiers dans l'ordre du code, sans les vieux textes |

### Ajouter un texte, ou une langue

- **Un texte** : l'écrire avec `t('…')`, lancer `npm run langues`, puis ajouter sa traduction dans les 11 fichiers.
- **Une langue** : une ligne dans [languages.ts](../../src/shared/i18n/languages.ts), une dans
  [appLanguage.ts](../../src/main/appLanguage.ts), son fichier dans `locales/`, ses sites d'actus
  ([gamingArticles.ts](../../src/main/news/gamingArticles.ts)), ses mails
  ([langues.js](../../server/comptes/src/langues.js)), et vérifier que la police a toutes ses lettres.

## Pièges et choses à savoir

- **Un texte dans une constante en haut d'un fichier** est lu une seule fois, au démarrage : il resterait dans
  l'ancienne langue. On l'écrit avec `get` : `{ get label() { return t('Jeux') } }`.
- **Ne jamais coller des morceaux de phrase** : l'ordre des mots change d'une langue à l'autre. Une phrase entière,
  avec ses `{valeurs}` dedans.
- **Ne jamais se servir d'un texte traduit comme repère** (clé React, comparaison comme `prix === t('Gratuit')`) : il
  change avec la langue, et deux textes différents peuvent avoir la même traduction.
- **Une réponse d'Internet demandée dans l'ancienne langue peut arriver après le changement** : `getNews` et
  `getShopHome` regardent la langue à l'arrivée, et redemandent si elle a changé.
- **Les boîtes de l'étagère** portent du texte (« NON INSTALLÉ ») : elles sont redessinées petit à petit, voir
  [L'étagère 3D](./etagere-3d.md). Toutes d'un coup, l'écran restait figé une seconde.
- **Les polices** : Outfit et Unbounded n'ont que l'alphabet latin, et Unbounded n'a pas toutes les lettres du
  polonais ni du turc. Windows remplaçait lettre par lettre : deux polices dans le même mot. La langue entière prend
  donc une police qui a toutes ses lettres ([fonts-by-language.css](../../src/renderer/src/theme/fonts-by-language.css)).
- **Le japonais et le chinois** ne s'écrivent pas au clavier virtuel : il faut le vrai clavier.
- **Un texte gardé dans un fichier ou envoyé à un ami** reste en français (`later('…')`), et n'est traduit qu'au moment
  de l'afficher : l'ami n'a pas forcément la même langue.
- **Le serveur des comptes** envoie toujours ses messages d'erreur en français, et l'appli les traduit : une vieille
  version de l'appli continue de marcher.
- **Les mots des autres programmes** ne se traduisent pas : ils servent à reconnaître LEURS boutons et LEURS fenêtres
  (« Installer » chez Riot, le titre de la fenêtre de connexion de Battle.net). Ils sont recopiés dans toutes les langues de
  ces programmes, avec « pas-a-traduire: tout le fichier » en haut :
  [storeWords.ts](../../src/main/installCard/storeWords.ts), [loginTitles.ts](../../src/main/loginTitles.ts).
- **L'installateur** suit déjà la langue de Windows : electron-builder le fait tout seul.
- **Pas relu par des gens dont c'est la langue** : les traductions ont été faites par Claude. Le nom exact de quelques
  boutons d'autres sites (Spotify, SteamGridDB) n'a pas été vérifié dans chaque langue.

## Pour aller plus loin

- La décision : [0062 · Le français du code sert de clé](../decisions/0062-le-francais-sert-de-cle.md)
- [Paramètres](./parametres.md) · [Panneau de détails](./panneau-de-details.md) · [Nouveautés](./nouveautes.md)
