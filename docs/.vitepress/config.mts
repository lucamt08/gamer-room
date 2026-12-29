// Configuration du site de la documentation (VitePress).
//
// Les pages sont les fichiers .md du dossier docs/ : on peut les lire telles quelles sur GitHub,
// ou sous forme de site avec « npm run docs » (menu à gauche, recherche, schémas).
// Doc de VitePress : https://vitepress.dev

import { defineConfig } from 'vitepress'
import { withMermaid } from 'vitepress-plugin-mermaid'

/** Adresse du code sur GitHub : les liens vers src/… du site y mènent (voir linksToGitHub). */
const GITHUB_CODE = 'https://github.com/lucamt08/gamer-room/blob/main/'

/**
 * Dans les pages, les liens vers le code sont relatifs (ex. ../../src/main/hub.ts) : ils marchent sur GitHub
 * et dans VS Code. Sur le site, ce fichier n'existe pas : on envoie le lien vers le fichier sur GitHub.
 */
function linksToGitHub(md: { renderer: { rules: Record<string, any> } }): void {
  const original = md.renderer.rules.link_open
  md.renderer.rules.link_open = (tokens: any[], idx: number, options: unknown, env: unknown, self: any) => {
    const token = tokens[idx]
    const href: string = token.attrGet('href') ?? ''
    // Fichiers du projet hors de docs/ : le code (src/…, server/…), les réglages GitHub et Claude, et quelques fichiers de la racine
    const code = /^(?:\.\.\/)+((?:src|server|scripts|\.github|\.claude)\/.*|CLAUDE\.md|package\.json|electron-builder\.yml)$/.exec(href)
    if (code) {
      token.attrSet('href', GITHUB_CODE + code[1])
      token.attrSet('target', '_blank')
    }
    return original ? original(tokens, idx, options, env, self) : self.renderToken(tokens, idx, options)
  }
}

export default withMermaid(
  defineConfig({
    lang: 'fr-FR',
    title: 'Gamer Room',
    description: 'Comment fonctionne Gamer Room, expliqué simplement',

    // Sur GitHub, le sommaire s'appelle README.md (affiché tout seul sous la liste des fichiers).
    // Sur le site, c'est la page d'accueil.
    rewrites: { 'README.md': 'index.md', 'decisions/README.md': 'decisions/index.md' },

    // Les liens vers le code (src/…, server/…) sont transformés en liens GitHub : ce ne sont pas des liens cassés
    // (et l'adresse du site lui-même, http://localhost:5199, citée dans le sommaire)
    ignoreDeadLinks: [
      /(?:^|\/)src\//,
      /(?:^|\/)server\//,
      /(?:^|\/)scripts\//,
      /\.github\//,
      /\.claude\//,
      /CLAUDE(\.md)?$/,
      /package(\.json)?$/,
      /electron-builder(\.yml)?$/,
      /^https?:\/\/localhost/
    ],

    markdown: { config: linksToGitHub },

    // Port fixe, différent de celui de « npm run dev » (5173) : on peut lancer l'appli et la doc en même temps
    // fastdom (utilisé par les schémas) est un vieux module : Vite doit le convertir pour le navigateur,
    // sinon la page reste blanche en mode « npm run docs »
    vite: { server: { port: 5199, strictPort: true }, optimizeDeps: { include: ['mermaid', 'fastdom'] } },

    themeConfig: {
      nav: [
        { text: 'Sommaire', link: '/' },
        { text: 'Glossaire', link: '/glossaire' },
        { text: 'Décisions', link: '/decisions/' }
      ],

      // Menu de gauche : ajouter ici chaque nouvelle page (et dans le sommaire, docs/README.md)
      sidebar: [
        {
          text: 'Pour commencer',
          items: [
            { text: 'Sommaire', link: '/' },
            { text: "Vue d'ensemble", link: '/vue-d-ensemble' },
            { text: 'Glossaire', link: '/glossaire' }
          ]
        },
        {
          text: 'Ajouter des jeux',
          items: [
            { text: 'Détection des jeux du PC', link: '/fonctionnalites/detection-des-jeux-du-pc' },
            { text: 'Ajouter un jeu à la main', link: '/fonctionnalites/ajouter-un-jeu-a-la-main' },
            { text: 'Jaquettes (SteamGridDB)', link: '/fonctionnalites/jaquettes' },
            { text: 'Le serveur des jaquettes', link: '/fonctionnalites/serveur-des-jaquettes' }
          ]
        },
        {
          text: 'Le hub',
          items: [
            { text: 'Le premier démarrage', link: '/fonctionnalites/premier-demarrage' },
            { text: "L'écran de lancement", link: '/fonctionnalites/ecran-de-lancement' },
            { text: "L'accueil : jeux récents et sections", link: '/fonctionnalites/accueil' },
            { text: 'Les DA « Cinéma » et « Pop »', link: '/fonctionnalites/da-cinema-et-pop' },
            { text: "L'étagère 3D", link: '/fonctionnalites/etagere-3d' },
            { text: 'Le carrousel et le fond du hub', link: '/fonctionnalites/carrousel-et-fond' },
            { text: 'Apparence : lampe à lave, verre, palettes', link: '/fonctionnalites/apparence' },
            { text: 'Bibliothèques (onglets)', link: '/fonctionnalites/bibliotheques' },
            { text: 'Mur de jaquettes', link: '/fonctionnalites/mur-de-jaquettes' },
            { text: 'Navigation : clavier, souris, manette', link: '/fonctionnalites/navigation' },
            { text: 'Le menu sous le hub et le bandeau', link: '/fonctionnalites/etages-du-hub' },
            { text: 'Les pages en plein écran (Musique, Amis…)', link: '/fonctionnalites/pages-en-plein-ecran' },
            { text: 'Les pages du hub (Carnet, Jeux, Magasin)', link: '/fonctionnalites/pages-du-hub' },
            { text: 'Recherche et clavier virtuel', link: '/fonctionnalites/recherche-et-clavier-virtuel' },
            { text: "L'avant-lancement (A, puis A)", link: '/fonctionnalites/avant-lancement' },
            { text: 'Mes manettes', link: '/fonctionnalites/mes-manettes' },
            { text: 'Panneau de détails', link: '/fonctionnalites/panneau-de-details' },
            { text: 'Gérer la bibliothèque', link: '/fonctionnalites/gerer-la-bibliotheque' },
            { text: 'Paramètres', link: '/fonctionnalites/parametres' },
            { text: 'Les langues', link: '/fonctionnalites/langues' },
            { text: 'Le hub et la barre des tâches', link: '/fonctionnalites/hub-et-barre-des-taches' }
          ]
        },
        {
          text: 'Jouer',
          items: [
            { text: "Lancement d'un jeu", link: '/fonctionnalites/lancement-d-un-jeu' },
            { text: 'Quand le lancement attend le joueur', link: '/fonctionnalites/lancement-bloque' },
            { text: 'Plein écran sans bordure', link: '/fonctionnalites/plein-ecran-sans-bordure' },
            { text: 'Le rideau des transitions', link: '/fonctionnalites/rideau' },
            { text: 'Les animations de lancement', link: '/fonctionnalites/animations-de-lancement' },
            { text: 'Panneau des fenêtres', link: '/fonctionnalites/panneau-des-fenetres' },
            { text: 'Nouveautés', link: '/fonctionnalites/nouveautes' },
            { text: 'Magasin', link: '/fonctionnalites/magasin' },
            { text: 'Musique et vocal', link: '/fonctionnalites/musique-et-vocal' },
            { text: 'Amis et partie vocale', link: '/fonctionnalites/amis-et-partie-vocale' },
            { text: 'Le compte Gamer Room', link: '/fonctionnalites/compte-gamer-room' },
            { text: 'Carnet de jeux', link: '/fonctionnalites/carnet' },
            { text: 'Sauvegardes', link: '/fonctionnalites/sauvegardes' },
            { text: 'Clips (30 dernières secondes)', link: '/fonctionnalites/clips' },
            { text: 'Bouton Xbox / PS et menu en jeu', link: '/fonctionnalites/bouton-xbox-ps-et-menu-en-jeu' },
            { text: 'Le menu en jeu, et le volet du hub', link: '/fonctionnalites/menu-en-jeu' },
            { text: 'Le lecteur de musique', link: '/fonctionnalites/lecteur-en-jeu' },
            { text: 'Son : volume et sortie', link: '/fonctionnalites/sortie-du-son' },
            { text: 'Flawless Widescreen', link: '/fonctionnalites/flawless-widescreen' }
          ]
        },
        {
          text: 'Installations et temps de jeu',
          items: [
            { text: 'Installer et suivre les téléchargements', link: '/fonctionnalites/installations' },
            { text: 'Temps de jeu (et arrière-plan)', link: '/fonctionnalites/temps-de-jeu' }
          ]
        },
        {
          text: 'Coulisses',
          items: [
            { text: 'Filets de sécurité', link: '/fonctionnalites/filets-de-securite' },
            { text: 'Le robot testeur', link: '/robot-testeur' },
            { text: 'Mises à jour et publication', link: '/fonctionnalites/mises-a-jour-et-publication' }
          ]
        },
        {
          text: 'Les décisions (pourquoi ?)',
          collapsed: true,
          items: [
            { text: 'Toutes les décisions', link: '/decisions/' },
            { text: '0001 · Étagère en WebGL', link: '/decisions/0001-etagere-en-webgl' },
            { text: '0002 · Jamais de SetParent', link: '/decisions/0002-jamais-de-setparent' },
            { text: '0003 · Le rideau', link: '/decisions/0003-rideau-des-transitions' },
            { text: '0004 · Fichiers JSON', link: '/decisions/0004-fichiers-json-pas-de-base-de-donnees' },
            { text: '0005 · Riot par le lockfile', link: '/decisions/0005-riot-par-le-lockfile' },
            { text: '0006 · Un seul panneau', link: '/decisions/0006-panneau-pour-les-fenetres-des-autres-programmes' },
            { text: '0007 · Plein écran dans un autre fil', link: '/decisions/0007-plein-ecran-dans-un-autre-fil' },
            { text: '0008 · Lire les fichiers des launchers', link: '/decisions/0008-lire-les-fichiers-des-launchers' },
            { text: '0009 · Fondu au noir avant le jeu', link: '/decisions/0009-fondu-au-noir-avant-le-jeu' },
            { text: '0010 · Apprendre le vrai jeu', link: '/decisions/0010-apprendre-le-vrai-jeu-plutot-que-deviner' },
            { text: '0011 · Rideau sous la fenêtre du panneau', link: '/decisions/0011-rideau-range-sous-la-fenetre-du-panneau' },
            { text: '0013 · La lave en vraie 3D', link: '/decisions/0013-lave-en-vraie-3d' },
            { text: '0014 · Nouvelle direction artistique par défaut', link: '/decisions/0014-nouvelle-direction-artistique-par-defaut' },
            { text: '0015 · Le lancement passe par le noir', link: '/decisions/0015-lancement-qui-passe-par-le-noir' },
            { text: '0016 · La vitrine du panneau', link: '/decisions/0016-vitrine-masque-et-photo' },
            { text: '0017 · Plein écran du hub fait maison', link: '/decisions/0017-plein-ecran-du-hub-fait-maison' },
            { text: '0018 · Menu rapide à la manette', link: '/decisions/0018-menu-rapide-a-la-manette' },
            { text: '0019 · Un seul bouton Menu, même à la souris', link: '/decisions/0019-menu-unique-a-la-souris' },
            { text: '0027 · Amis sans serveur, par Nostr', link: '/decisions/0027-amis-sans-serveur-par-nostr' },
            { text: '0022 · Code d\'invitation à 6 chiffres', link: '/decisions/0022-code-d-invitation-a-6-chiffres' },
            { text: '0023 · Parties vocales en maillage', link: '/decisions/0023-parties-vocales-en-maillage' },
            { text: '0024 · DA inspirées des consoles', link: '/decisions/0024-da-inspirees-des-consoles' },
            { text: '0025 · Rideau et fonds par DA', link: '/decisions/0025-rideau-et-fond-par-da' },
            { text: '0026 · Étagère et lave liées', link: '/decisions/0026-etagere-et-lave-liees' },
            { text: '0028 · Robot testeur et faux jeux', link: '/decisions/0028-robot-testeur-avec-de-faux-jeux' },
            { text: '0029 · Emprunter les fenêtres appelées', link: '/decisions/0029-emprunter-les-fenetres-appelees' },
            { text: '0030 · Manettes PlayStation relayées par le main', link: '/decisions/0030-manettes-playstation-relayees-par-le-main' },
            { text: '0031 · Fonds animés interchangeables', link: '/decisions/0031-fonds-animes-interchangeables' },
            { text: '0032 · Des étages sous le carrousel', link: '/decisions/0032-hub-en-etages' },
            { text: '0033 · Avant-lancement', link: '/decisions/0033-confirmer-avant-de-lancer' },
            { text: '0034 · La boîte devient la jaquette', link: '/decisions/0034-la-boite-devient-la-jaquette' },
            { text: '0035 · Le hub en croix', link: '/decisions/0035-hub-en-croix' },
            { text: '0036 · Les fenêtres montent du bas', link: '/decisions/0036-fenetres-qui-montent-du-bas' },
            { text: '0037 · La musique sur le web', link: '/decisions/0037-musique-sur-le-web-dans-un-navigateur-a-part' },
            { text: '0038 · Paramètres sans « Enregistrer »', link: '/decisions/0038-parametres-sans-bouton-enregistrer' },
            { text: '0039 · Le fond en retrait', link: '/decisions/0039-fond-du-hub-en-retrait' },
            { text: '0040 · Apple Music en arrière-plan', link: '/decisions/0040-apple-music-en-arriere-plan-et-recherche' },
            { text: '0041 · Le carnet partagé entre amis', link: '/decisions/0041-carnet-partage-par-les-amis' },
            { text: '0042 · Les prix du Magasin', link: '/decisions/0042-magasin-prix-par-des-comparateurs' },
            { text: '0043 · Magasin et Carnet en pages', link: '/decisions/0043-magasin-et-carnet-en-pages' },
            { text: '0044 · Les clips', link: '/decisions/0044-clips-des-30-dernieres-secondes' },
            { text: '0045 · Avant-lancement pendant la partie', link: '/decisions/0045-avant-lancement-pendant-la-partie' },
            { text: '0046 · Les pages sans voile', link: '/decisions/0046-pages-sur-le-fond-anime-sans-voile' },
            { text: '0047 · Le carnet public', link: '/decisions/0047-carnet-public-sur-nostr' },
            { text: '0048 · Les sauvegardes façon Ludusavi', link: '/decisions/0048-sauvegardes-facon-ludusavi' },
            { text: '0049 · Un serveur pour les jaquettes', link: '/decisions/0049-serveur-des-jaquettes' },
            { text: '0050 · Le compte Gamer Room', link: '/decisions/0050-compte-gamer-room' },
            { text: '0051 · Le premier démarrage', link: '/decisions/0051-premier-demarrage' },
            { text: '0052 · Sauvegardes : seulement des copies', link: '/decisions/0052-sauvegardes-copies-seulement' },
            { text: '0053 · La souris dans le hub', link: '/decisions/0053-la-souris-dans-le-hub' },
            { text: '0054 · « Installer » : une seule fenêtre', link: '/decisions/0054-une-seule-fenetre-pour-installer' },
            { text: '0055 · Des boutons sans boîte', link: '/decisions/0055-boutons-sans-boite' },
            { text: '0056 · Les jeux qu’on ne propose pas', link: '/decisions/0056-tri-des-jeux-proposes' },
            { text: '0057 · Le Magasin : lignes et « Tout voir »', link: '/decisions/0057-magasin-lignes-et-tout-voir' },
            { text: '0058 · Le haut du hub en quatre mots', link: '/decisions/0058-haut-du-hub-en-quatre-mots' },
            { text: '0059 · La lueur de la jaquette choisie', link: '/decisions/0059-lueur-de-la-jaquette-choisie' },
            { text: '0060 · Couleur des boutons et du fond', link: '/decisions/0060-couleur-des-boutons-et-du-fond' },
            { text: '0061 · Un voile pour le plein écran', link: '/decisions/0061-voile-du-plein-ecran' },
            { text: '0062 · Le français sert de clé', link: '/decisions/0062-le-francais-sert-de-cle' },
            { text: '0063 · La mise au point', link: '/decisions/0063-mise-au-point-des-fenetres' },
            { text: '0064 · Fond « Nuit » derrière les pages', link: '/decisions/0064-fond-nuit-derriere-les-pages' },
            { text: '0065 · Animations de lancement au choix', link: '/decisions/0065-animations-de-lancement-au-choix' },
            { text: '0067 · Deux menus en jeu au choix', link: '/decisions/0067-deux-menus-en-jeu-au-choix' },
            { text: '0068 · Le menu sous le carrousel', link: '/decisions/0068-menu-sous-le-carrousel-en-lignes' },
            { text: '0069 · Lecteur en jeu : petit d\'abord', link: '/decisions/0069-lecteur-en-jeu-petit-d-abord' },
            { text: '0070 · La carte « Installer »', link: '/decisions/0070-carte-installer-miroir-du-magasin' },
            { text: '0071 · Mise à jour proposée', link: '/decisions/0071-mise-a-jour-proposee-avant-de-jouer' },
            { text: '0072 · Le jeu déjà vu par Windows', link: '/decisions/0072-vrai-jeu-deja-vu-par-windows' },
            { text: '0073 · Jeu figé dès l\'appui', link: '/decisions/0073-jeu-fige-des-l-appui' },
            { text: '0074 · Les places du carrousel', link: '/decisions/0074-places-du-carrousel' },
            { text: '0075 · Un volet et des pages', link: '/decisions/0075-un-volet-et-des-pages' },
            { text: 'Modèle de fiche', link: '/decisions/modele' }
          ]
        },
        {
          text: 'Contribuer',
          items: [
            { text: 'Tenir la doc à jour', link: '/tenir-la-doc-a-jour' },
            { text: 'Tickets de bugs', link: '/tickets-de-bugs' }
          ]
        }
      ],

      // Recherche (en haut, ou Ctrl+K). Elle doit trouver une page avec un mot incomplet (« flaw »),
      // une faute de frappe (« widscreen », « detecion ») ou sans les accents (« ecran » = « écran »).
      // Chaque page a aussi une ligne « Mots-clés » (synonymes, mots du joueur) qui est cherchée comme le reste.
      // ⚠️ Les fonctions ci-dessous sont recopiées telles quelles dans le site : elles ne doivent rien utiliser
      // d'autre que leur paramètre.
      search: {
        provider: 'local',
        options: {
          miniSearch: {
            options: {
              // Mot cherché et mots des pages ramenés à la même forme : minuscules, sans accents
              processTerm: (term: string) =>
                term
                  .normalize('NFD')
                  .replace(/[̀-ͯ]/g, '')
                  .toLowerCase()
            },
            searchOptions: {
              // Début de mot accepté : « lanc » trouve « lancement »
              prefix: true,
              // Fautes de frappe acceptées : 1 lettre fausse dès 4 lettres, 2 dès 8 lettres
              fuzzy: (term: string) => (term.length < 4 ? false : term.length < 8 ? 1 : 2),
              // Un mot du titre de la page compte bien plus qu'un mot du texte
              boost: { title: 6, titles: 2, text: 1 }
            }
          },
          translations: {
            button: { buttonText: 'Rechercher', buttonAriaLabel: 'Rechercher' },
            modal: {
              noResultsText: 'Aucun résultat pour',
              resetButtonTitle: 'Effacer',
              displayDetails: 'Afficher les détails',
              backButtonTitle: 'Retour',
              footer: { selectText: 'choisir', navigateText: 'se déplacer', closeText: 'fermer' }
            }
          }
        }
      },

      // Textes de l'interface du site, en français
      outline: { level: [2, 3], label: 'Sur cette page' },
      docFooter: { prev: 'Page précédente', next: 'Page suivante' },
      darkModeSwitchLabel: 'Thème',
      lightModeSwitchTitle: 'Passer en thème clair',
      darkModeSwitchTitle: 'Passer en thème sombre',
      sidebarMenuLabel: 'Menu',
      returnToTopLabel: 'Revenir en haut',
      langMenuLabel: 'Langue',
      notFound: { title: 'PAGE INTROUVABLE', quote: "Cette page n'existe pas (encore).", linkText: 'Retour au sommaire' }
    }
  })
)
