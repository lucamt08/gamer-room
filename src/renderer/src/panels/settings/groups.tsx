// TOUS les réglages de Gamer Room, rangés une seule fois en sept rubriques : les mêmes dans le menu sur le côté (Settings.tsx)
// et en plein écran (fullpage/SettingsPage.tsx). Ici : ce qu'il y a, et dans quel ordre ; OneSetting.tsx les dessine.
// Nouveau réglage = un morceau de plus dans sa rubrique. Les DA de test gardent leur fenêtre à elles (components/SettingsPanel.tsx).
import type { ReactElement, ReactNode } from 'react'
import type { Settings } from '@shared/types'
import { formatPercent, t, tn } from '@shared/i18n'
import type { PageRequest } from '@shared/pages'
import { BACKGROUND_COLORS, BUTTON_COLORS, GAME_BACKGROUND, NORMAL_BUTTONS, NORMAL_SWATCH, backgroundColorName, buttonColorName } from '@shared/palettes'
import { SAVE_KEPT_CHOICES } from '@shared/saves'
import { backgroundFill, slices } from '../../components/colorFills'
import GameColorsSwatch from '../../components/GameColorsSwatch'
import type { MenuData } from '../../gamemenu/data/menuData'
import type { TileIconName } from '../../home/TileIcon'
import { WHEEL_LEVELS } from '../../input/useWheelScroll'
import { BACKGROUND_STYLES } from '../../lava/backgroundStyles'
import { playTick } from '../../sound'
import { playConfirm, setUiSoundVolume } from '../../uiSounds'
import { askHub, openPage } from '../openPage'
import { AccountState, FullscreenSwitch, SaveAll, UpdateRow } from './live'
import { AccountPage, LanguagePage, languageState, mailState, MailPage, SavesFolder, SavesList, SavesGuide, StylesPage, WidescreenPage } from './inside'

export type GroupId = 'look' | 'menus' | 'sound' | 'controls' | 'games' | 'account' | 'app'

/** Les réglages d'un certain genre (oui / non, nombre). */
type KeyOf<T> = { [K in keyof Settings]-?: Settings[K] extends T ? K : never }[keyof Settings]

export interface Choice {
  id: string
  name: string
  /** Sa vignette. */
  picture: ReactNode
  /** Ce que ça fait, en une phrase. */
  about?: string
}

type Kind =
  | { kind: 'switch'; key: KeyOf<boolean>; heard?: () => void }
  | { kind: 'turn'; key: 'backgroundMotion' | 'carouselStyle' | 'gameMenu' | 'savesKept'; values: { id: string | number; name: string }[] }
  | { kind: 'slider'; key: KeyOf<number>; min: number; max: number; step?: number; text?: (value: number) => string; heard?: (value: number) => void }
  | { kind: 'swatches'; key: 'buttonColor' | 'backgroundColor'; colors: { id: string; name: string; fill: ReactNode }[]; says: (id: string) => string }
  /** `films` : de petits films, avec les images du jeu choisi dans le carrousel. */
  | { kind: 'pictures'; key: 'classicBackground' | 'hubBackdrop' | 'carouselPlace' | 'launchAnimation'; choices: Choice[]; films?: boolean }
  /** Les bibliothèques en haut du hub : lesquelles, et dans quel ordre. */
  | { kind: 'libraries' }
  | { kind: 'libraryOrder' }
  | { kind: 'field'; key: 'killShortcut' | 'steamGridDbApiKey'; empty: string; secret?: boolean }
  /** Mène ailleurs : une autre page, ou une fenêtre du hub. */
  | { kind: 'go'; go: () => void; state?: (data: MenuData) => string }
  /** Une page de plus, ici même. */
  | { kind: 'inside'; page: () => ReactElement; state?: (settings: Settings) => ReactNode }
  /** Une ligne qui sait quelque chose de plus (où en est le compte, une copie en cours…). */
  | { kind: 'live'; line: (props: { k: string; first?: boolean; onInside: () => void }) => ReactElement; page?: () => ReactElement }

export type SettingItem = Kind & {
  id: string
  name: string
  about?: string
  /** D'autres mots pour le trouver (« Chercher un réglage »). */
  words?: string
  /** Montré seulement dans ce cas. */
  when?: (settings: Settings) => boolean
  /** Rangé dans « Pour les curieux ». */
  more?: boolean
}

export interface SettingGroup {
  id: GroupId
  name: string
  about: string
  icon: TileIconName
  items: SettingItem[]
  /** Dans le menu sur le côté, cette rubrique est déjà une page (le son). */
  open?: () => void
}

/** Une petite vignette dessinée en CSS (theme/da-windows.css, components/carouselSettings.css). */
const drawn = (classes: string): ReactNode => (
  <span className={classes} aria-hidden="true">
    <span />
  </span>
)
const place = (id: string): ReactNode => (
  <span className={`carousel-preview carousel-preview-${id} carousel-preview-3d`} aria-hidden="true">
    <span className="carousel-preview-row">
      <span />
      <span />
      <span />
    </span>
  </span>
)
const film = (id: string): ReactNode => (
  <span className={`launch-preview launch-preview-${id}`} aria-hidden="true">
    <i />
    <b />
    <u />
  </span>
)

/** Où l'on est : la page qu'on ouvre d'ici y ramène. */
const from = (group: GroupId, aim: string): PageRequest => ({ id: 'settings', detail: { group, aim } })
const musicState = ({ music }: MenuData): string => (music.connected ? music.service.name : t('Pas connecté'))
const plain = (value: number): string => String(value)
const soundLevel = (value: number): string => `${value} / 10`

/** (une fonction, pas une liste toute faite : les mots changent avec la langue) */
export function settingGroups(): SettingGroup[] {
  return [
    {
      id: 'look',
      name: t('Allure'),
      about: t('Couleurs, fond animé, carrousel, lancement'),
      icon: 'palette',
      items: [
        {
          id: 'button-color', kind: 'swatches', key: 'buttonColor', name: t('Couleur des boutons'), words: t('palette teinte'),
          colors: [
            { id: NORMAL_BUTTONS, name: buttonColorName(NORMAL_BUTTONS), fill: <i style={{ background: slices(NORMAL_SWATCH) }} /> },
            ...BUTTON_COLORS.map((one) => ({ id: one.id, name: one.name, fill: <i style={{ background: one.color }} /> }))
          ],
          says: (id) => (id === NORMAL_BUTTONS ? t('Vert pour jouer, corail pour les prix, or pour les notes, bleu pour les amis.') : t('La même couleur partout.'))
        },
        {
          id: 'background-color', kind: 'swatches', key: 'backgroundColor', name: t('Couleur du fond'), words: t('palette teinte'),
          colors: [
            { id: GAME_BACKGROUND, name: backgroundColorName(GAME_BACKGROUND), fill: <i className="pn-game-colors"><GameColorsSwatch still /></i> },
            ...BACKGROUND_COLORS.map((one) => ({ id: one.id, name: one.name, fill: <i style={{ background: backgroundFill(one.lava) }} /> }))
          ],
          says: (id) => (id === GAME_BACKGROUND ? t('Il prend les couleurs du jeu choisi.') : t('Toujours le même, quel que soit le jeu.'))
        },
        {
          id: 'background', kind: 'pictures', key: 'classicBackground', name: t('Fond animé'), words: t('lampe à lave bulles ondes aurore'),
          choices: BACKGROUND_STYLES.map((one) => ({ id: one.id, name: one.label, about: one.hint, picture: drawn(`look-preview look-preview-classic-${one.id}`) }))
        },
        {
          id: 'motion', kind: 'turn', key: 'backgroundMotion', name: t('Il bouge¦le fond animé'),
          values: [{ id: 'normal', name: t('Normalement') }, { id: 'slow', name: t('Lentement') }, { id: 'still', name: t('Pas du tout') }]
        },
        {
          id: 'behind', kind: 'pictures', key: 'hubBackdrop', name: t('Derrière les jeux'), words: t('image bande-annonce trailer jaquette floue'),
          choices: [
            { id: 'motion', name: t('Le fond animé') },
            { id: 'animated', name: t('L’image animée du jeu'), about: t('Faite par des joueurs. Un jeu qui n’en a pas garde sa grande image.') },
            { id: 'trailer', name: t('La bande-annonce'), about: t('La grande image, puis sa bande-annonce au bout de 3 secondes, sans le son.') },
            { id: 'image', name: t('La grande image') },
            { id: 'blurred', name: t('La jaquette floutée'), about: t('Ses couleurs, sans les détails.') }
          ].map((one) => ({ ...one, picture: drawn(`backdrop-preview backdrop-preview-${one.id}`) }))
        },
        {
          id: 'relief', kind: 'turn', key: 'carouselStyle', name: t('Les jaquettes'), words: t('carrousel 3d relief'),
          values: [{ id: '3d', name: t('En relief') }, { id: 'flat', name: t('À plat') }]
        },
        {
          id: 'place', kind: 'pictures', key: 'carouselPlace', name: t('Leur place à l’écran¦des jaquettes'), words: t('carrousel'),
          choices: [
            { id: 'center', name: t('Au milieu, en grand') },
            { id: 'bottom-left', name: t('En bas à gauche') },
            { id: 'top-left', name: t('En haut à gauche') },
            { id: 'bottom-center', name: t('En bas, au milieu') },
            { id: 'top-center', name: t('En haut, au milieu') }
          ].map((one) => ({ ...one, picture: place(one.id) }))
        },
        {
          id: 'launch', kind: 'pictures', key: 'launchAnimation', films: true, name: t('Quand un jeu se lance'), words: t('animation de lancement rideau trait titre'),
          choices: [
            { id: 'classic', name: t('L’originale'), about: t('La jaquette s’envole, un écran de chargement, puis le jeu apparaît en fondu.') },
            { id: 'line', name: t('Le trait'), about: t('La jaquette s’enfonce dans le trait de « Jouer », et l’écran s’ouvre dessus.') },
            { id: 'drape', name: t('Lever de rideau'), about: t('L’image du jeu tombe comme au théâtre, puis se lève sur le jeu.') },
            { id: 'title', name: t('Le titre'), about: t('Le nom du jeu s’avance dans le noir, et on entre à travers ses lettres.') }
          ].map((one) => ({ ...one, picture: film(one.id) }))
        },
        {
          id: 'styles', kind: 'inside', name: t('Les trois autres styles'), about: t('Nouvelle DA, Cinéma et Pop : un hub entièrement différent.'),
          words: t('console cinéma pop direction artistique'), page: () => <StylesPage />
        }
      ]
    },
    {
      id: 'menus',
      name: t('Menus'),
      about: t('Menu sous le hub, menu en jeu, bibliothèques'),
      icon: 'list',
      items: [
        { id: 'hub-menu', kind: 'go', name: t('Le menu sous le hub'), about: t('Choisir ses lignes, et leur ordre.'), words: t('personnaliser nouveautés'), go: () => askHub({ do: 'arrange' }) },
        {
          id: 'game-menu', kind: 'turn', key: 'gameMenu', name: t('Le menu pendant une partie'), words: t('bouton xbox volet trait'),
          values: [{ id: 'volet', name: t('Le volet') }, { id: 'trait', name: t('Un seul trait') }]
        },
        { id: 'libraries', kind: 'libraries', name: t('Les bibliothèques en haut du hub'), about: t('Allumées, elles se montrent. Une bibliothèque vide se cache toute seule.') },
        { id: 'library-order', kind: 'libraryOrder', name: t('Leur ordre¦des bibliothèques'), about: t('Gauche et droite changent la place d’une bibliothèque.'), more: true }
      ]
    },
    {
      id: 'sound',
      name: t('Son'),
      about: t('Volume, casque, petits bruits'),
      icon: 'speaker',
      open: () => openPage('volume', {}, { id: 'settings', detail: { aim: 'sound' } }),
      items: [
        { id: 'open-sound', kind: 'go', name: t('Volume, casque, enceintes'), about: t('Le volume du PC et de la musique, et par où le son sort.'), words: t('sortie du son'), go: () => openPage('volume', {}, from('sound', 'open-sound')) },
        { id: 'my-music', kind: 'go', name: t('Ma musique'), words: t('spotify apple music deezer radio youtube'), state: musicState, go: () => openPage('service', {}, from('sound', 'my-music')) },
        ...noiseItems()
      ]
    },
    {
      id: 'controls',
      name: t('Manette'),
      about: t('Touches, vitesses, bouton Xbox, molette'),
      icon: 'pad',
      items: [
        { id: 'keys', kind: 'go', name: t('Voir et changer les touches'), words: t('mes manettes boutons'), go: () => askHub({ do: 'window', window: 'controllers', back: from('controls', 'keys') }) },
        { id: 'guide', kind: 'switch', key: 'guideButton', name: t('Le bouton Xbox ou PS ouvre le menu'), about: t('Un appui court ramène au hub, un appui long ouvre le menu.') },
        { id: 'guide-only', kind: 'switch', key: 'guideButtonPriority', when: (s) => s.guideButton, name: t('Seulement Gamer Room'), about: t('La Game Bar et Steam ne s’ouvrent plus avec ce bouton, dès le prochain démarrage du PC.') },
        { id: 'pad-speed', kind: 'slider', key: 'gamepadSpeed', min: 1, max: 9, text: plain, name: t('Vitesse au stick') },
        { id: 'pad-faster', kind: 'switch', key: 'gamepadAcceleration', name: t('De plus en plus vite'), about: t('Stick tenu : les jeux défilent en accélérant.') },
        { id: 'gyro', kind: 'switch', key: 'gyroKeyboard', name: t('Écrire en inclinant la manette'), about: t('Avec le gyroscope d’une manette PlayStation.'), words: t('clavier virtuel') },
        { id: 'gyro-speed', kind: 'slider', key: 'gyroSensitivity', min: 1, max: 9, text: plain, when: (s) => s.gyroKeyboard, name: t('Sensibilité') },
        { id: 'wheel', kind: 'slider', key: 'wheelLevel', min: 1, max: 5, text: (value) => WHEEL_LEVELS[value - 1]?.name.replace(/\s*\(.*$/, '') ?? plain(value), name: t('Vitesse à la molette'), words: t('souris') },
        { id: 'drag', kind: 'switch', key: 'dragScroll', name: t('Faire glisser les jeux à la souris') },
        { id: 'wheel-faster', kind: 'switch', key: 'wheelAcceleration', more: true, name: t('Accélérer quand je tourne la molette vite'), about: t('Pratique avec une molette libre.') },
        { id: 'drag-speed', kind: 'slider', key: 'dragSensitivity', min: 1, max: 5, text: plain, more: true, when: (s) => s.dragScroll, name: t('Sensibilité du glisser') }
      ]
    },
    {
      id: 'games',
      name: t('Jeux'),
      about: t('En ajouter, clips, sauvegardes, temps de jeu'),
      icon: 'shelves',
      items: [
        { id: 'search-games', kind: 'go', name: t('Ajouter un jeu'), about: t('Gamer Room cherche ceux de ce PC : Steam, Epic, Battle.net, Riot, GOG et les autres.'), words: t('importer steam epic'), go: () => askHub({ do: 'window', window: 'import', back: from('games', 'search-games') }) },
        { id: 'exe', kind: 'go', name: t('Ajouter un jeu à la main'), about: t('En montrant son programme (.exe).'), go: () => askHub({ do: 'window', window: 'exe', back: from('games', 'exe') }) },
        { id: 'remove-games', kind: 'go', name: t('Retirer des jeux'), about: t('Ils restent installés sur le PC.'), words: t('gérer bibliothèque supprimer enlever'), state: ({ games }) => tn(games.length, '{n} jeu', '{n} jeux'), go: () => askHub({ do: 'window', window: 'remove', back: from('games', 'remove-games') }) },
        { id: 'playtime', kind: 'switch', key: 'trackOutsideApp', name: t('Compter aussi sans Gamer Room'), about: t('Le temps de jeu d’un jeu lancé ailleurs compte quand même. Gamer Room démarre alors avec Windows et reste près de l’horloge.'), words: t('temps de jeu') },
        { id: 'clips', kind: 'switch', key: 'clips', name: t('Garder mes meilleurs moments'), about: t('Un clip des 30 dernières secondes. Filmer demande un peu de travail à la carte graphique.'), words: t('clips vidéo') },
        { id: 'saves', kind: 'switch', key: 'savesAuto', name: t('Copier mes sauvegardes'), about: t('À la fin de chaque partie, dans Documents.') },
        { id: 'saves-kept', kind: 'turn', key: 'savesKept', when: (s) => s.savesAuto, name: t('Copies gardées par jeu'), values: SAVE_KEPT_CHOICES.map((n) => ({ id: n, name: String(n) })) },
        { id: 'saves-all', kind: 'live', name: t('Tout copier maintenant'), words: t('sauvegardes'), line: SaveAll },
        { id: 'saves-folder', kind: 'inside', more: true, name: t('Où sont rangées les copies'), words: t('sauvegardes'), page: () => <SavesFolder /> },
        { id: 'saves-list', kind: 'inside', more: true, name: t('Où chaque jeu range ses sauvegardes'), words: 'ludusavi', page: () => <SavesList /> },
        { id: 'saves-guide', kind: 'inside', more: true, name: t('Les sauvegardes, comment ça marche ?'), page: () => <SavesGuide /> }
      ]
    },
    {
      id: 'account',
      name: t('Compte'),
      about: t('Compte Gamer Room, ton nom, ta musique'),
      icon: 'users',
      items: [
        { id: 'my-account', kind: 'live', name: t('Compte Gamer Room'), about: t('Pour retrouver tes amis sur un autre PC. Facultatif.'), words: t('mot de passe e-mail connexion'), line: AccountState, page: () => <AccountPage /> },
        { id: 'my-name', kind: 'go', name: t('Mon nom et mes amis'), words: t('pseudo ajouter un ami'), go: () => openPage('friends', {}, from('account', 'my-name')) },
        { id: 'music-account', kind: 'go', name: t('Ma musique'), words: 'spotify apple music', state: musicState, go: () => openPage('service', {}, from('account', 'music-account')) },
        { id: 'mail', kind: 'inside', name: t('Ma boîte mail'), about: t('Pour ouvrir un code envoyé par un magasin. Gamer Room ne lit jamais tes mails.'), state: mailState, page: () => <MailPage /> }
      ]
    },
    {
      id: 'app',
      name: t('Appli'),
      about: t('Langue, plein écran, mises à jour'),
      icon: 'gear',
      items: [
        // (« Language » : trouvable sans lire la langue affichée)
        { id: 'language', kind: 'inside', name: t('Langue'), words: 'language english français deutsch español', state: languageState, page: () => <LanguagePage /> },
        { id: 'start-full', kind: 'switch', key: 'startFullscreen', name: t('Commencer en plein écran') },
        { id: 'fullscreen', kind: 'live', name: t('Plein écran'), about: t('Aussi avec la touche F11.'), words: 'f11', line: FullscreenSwitch },
        { id: 'update', kind: 'live', name: t('Mises à jour'), words: t('version'), line: UpdateRow },
        { id: 'welcome', kind: 'go', name: t('Revoir l’accueil'), about: t('Le premier démarrage, depuis le début.'), go: () => askHub({ do: 'window', window: 'welcome' }) },
        { id: 'kill', kind: 'field', key: 'killShortcut', empty: t('Aucune¦touche'), more: true, name: t('Touches pour forcer un jeu à fermer'), about: t('Comme Ctrl+Alt+F4, ou Ctrl+Shift+Q.') },
        { id: 'art-key', kind: 'field', key: 'steamGridDbApiKey', empty: t('Aucune¦clé'), secret: true, more: true, name: t('Ma clé SteamGridDB'), about: t('Facultative : les jaquettes arrivent déjà sans elle. Elle ne quitte jamais ce PC.') },
        { id: 'flawless', kind: 'inside', more: true, name: 'Flawless Widescreen', about: t('Un programme à part, pour les écrans très larges.'), page: () => <WidescreenPage /> }
      ]
    }
  ]
}

/** Les petits bruits de Gamer Room, et le son des bandes-annonces (aussi dans la page « Son »). */
export function noiseItems(): SettingItem[] {
  return [
    {
      id: 'noise-menus', kind: 'switch', key: 'uiSound', name: t('Quand je me déplace dans les menus'), words: t('petits bruits son clic interface'),
      heard: () => {
        setUiSoundVolume(0.5)
        playConfirm()
      }
    },
    {
      id: 'noise-menus-level', kind: 'slider', key: 'uiSoundVolume', min: 1, max: 10, text: soundLevel, name: t('Volume'), when: (s) => s.uiSound,
      heard: (value) => {
        setUiSoundVolume(value / 10)
        playConfirm() // (on fait écouter le nouveau volume)
      }
    },
    { id: 'noise-games', kind: 'switch', key: 'scrollSound', name: t('Quand les jeux défilent'), words: t('petits bruits son carrousel'), heard: () => playTick(0.5) },
    { id: 'noise-games-level', kind: 'slider', key: 'scrollSoundVolume', min: 1, max: 10, text: soundLevel, name: t('Volume'), when: (s) => s.scrollSound, heard: (value) => playTick(value / 10) },
    { id: 'trailers', kind: 'slider', key: 'trailerVolume', min: 0, max: 100, step: 5, text: formatPercent, name: t('Bandes-annonces'), words: t('son volume vidéo') }
  ]
}

export const groupOf = (id: string | null | undefined): SettingGroup | undefined => settingGroups().find((one) => one.id === id)
export const itemOf = (id: string): SettingItem => settingGroups().flatMap((one) => one.items).find((one) => one.id === id)!

const simple = (text: string): string => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/’/g, "'").replace(/-/g, '')
/** « Chercher un réglage » : tous les mots écrits, n'importe où dans son nom, sa phrase ou sa rubrique (« couleurs » trouve « couleur »). */
export function searchSettings(text: string): { group: SettingGroup; item: SettingItem }[] {
  const words = simple(text).split(/\s+/).filter(Boolean).map((word) => (word.length > 3 ? word.replace(/[sx]$/, '') : word))
  if (words.length === 0) return []
  const seen = new Set<string>()
  return settingGroups()
    .flatMap((group) => group.items.map((item) => ({ group, item })))
    .filter(({ group, item }) => {
      const where = simple([item.name, item.about, item.words, group.name].join(' '))
      if (item.id.endsWith('-level') || seen.has(item.name) || !words.every((word) => where.includes(word))) return false
      seen.add(item.name)
      return true
    })
}
