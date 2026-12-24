// La ligne « CE JEU » du menu sous le carrousel : le jeu choisi. Chaque sujet a son dessin (gameDrawings.tsx), fait avec ce
// que Gamer Room sait vraiment ; un sujet qui n'a rien à montrer n'est pas là (pas de succès, pas de clip…).
import type { Game } from '@shared/types'
import type { SaveOneResult } from '@shared/saves'
import type { CarnetCard, CarnetState } from '@shared/carnet'
import { carnetKey, statusLabel } from '@shared/carnet'
import { canSkipLauncher, shouldSkipLauncher } from '@shared/launch'
import { formatSize, totalPlaytimeSeconds } from '@shared/playtime'
import { formatNumber, formatPercent, locale, t, tn } from '@shared/i18n'
import type { SocialState } from '@shared/types'
import { clipLength, coverOf, hoursText, relativeDay } from '../carnet/carnetView'
import type { FloorActions, FloorCardItem, FloorLineData, FloorPiece } from './floorTypes'
import { friendCall } from './friendCall'
import { Copies, Headline, Hours, Names, Photos, Review, Ring, Switches, type PhotoClip } from './gameDrawings'
import type { GameData } from './useGameData'

export interface GameLineInput {
  game: Game
  data: GameData
  carnet: CarnetState | null
  social: SocialState | null
  actions: { current: FloorActions }
  /** « Faire une copie maintenant ». */
  copy: () => void
}

/** Combien de cartes dans un tiroir : au-delà, la fiche du jeu montre tout. */
const CARDS = 10
const WIDE = 1.78

/** « Hier », « Le 12 mars » : la date, avec une majuscule (elle commence une carte). */
const day = (iso: string): string => {
  const text = relativeDay(Date.parse(iso))
  return text.charAt(0).toLocaleUpperCase(locale()) + text.slice(1)
}
/** « 14:32 » */
const clock = (iso: string): string => new Date(iso).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })

export function gameLine(input: GameLineInput): FloorLineData {
  const pieces = [
    achievements(input),
    clips(input),
    saves(input),
    review(input),
    friends(input),
    news(input),
    sheet(input),
    options(input)
  ].filter((piece): piece is FloorPiece => !!piece)
  return { id: 'game', label: t('Ce jeu'), pieces, aboutGame: true }
}

/** La grande image du jeu, sinon sa jaquette. */
const picture = ({ game, data }: GameLineInput): string | null => data.art?.hero ?? coverOf(game)

// ---------- Les succès ----------
function achievements({ data, actions }: GameLineInput): FloorPiece | null {
  const all = data.achievements ?? []
  if (all.length === 0) return null
  const got = all.filter((item) => item.unlockedAt).sort((a, b) => b.unlockedAt!.localeCompare(a.unlockedAt!))
  const left = all.filter((item) => !item.unlockedAt).sort((a, b) => (b.globalPercent ?? 0) - (a.globalPercent ?? 0))
  // Le tiroir : les derniers débloqués, puis ceux qui restent, les plus faciles d'abord
  const shown = [...got.slice(0, left.length ? 4 : CARDS), ...left.slice(0, CARDS - Math.min(4, got.length))]
  return {
    id: 'achievements',
    group: 'achievements',
    width: 15,
    form: 'object',
    role: 'note',
    icon: 'trophy',
    label: t('Succès'),
    line: got.length === all.length ? t('Tous débloqués') : got[0] ? t('Le dernier : {nom}', { nom: got[0].name }) : t('Aucun pour l’instant'),
    draw: () => <Ring done={got.length} all={all.length} />,
    drawer: shown.map((item): FloorCardItem => {
      const percent = item.globalPercent === null ? '' : formatPercent(item.globalPercent, item.globalPercent < 10 ? 1 : 0)
      return {
        id: item.id,
        label: item.name,
        ratio: 1.5,
        look: 'badge',
        image: item.iconUrl,
        small: percent,
        dim: !item.unlockedAt,
        facts: [
          item.hidden && !item.unlockedAt ? t('Succès caché') : item.description,
          item.unlockedAt ? t('Débloqué {quand}', { quand: relativeDay(Date.parse(item.unlockedAt)) }) : '',
          percent && t('{percent} des joueurs', { percent })
        ],
        verb: t('Voir tous les succès'),
        role: 'note',
        run: () => actions.current.openGamePage()
      }
    })
  }
}

// ---------- Les clips ----------
interface Shot extends PhotoClip {
  id: string
  at: number
  caption: string
  published: boolean
}
function clips({ game, carnet, actions }: GameLineInput): FloorPiece | null {
  const key = carnetKey(game.name)
  const shots: Shot[] = [
    ...(carnet?.drafts ?? [])
      .filter((clip) => clip.key === key)
      .map((clip) => ({
        id: clip.id,
        at: clip.at,
        caption: '',
        published: false,
        image: clip.poster,
        length: clipLength(clip.end - clip.start),
        video: { url: clip.video, start: clip.start, end: clip.end }
      })),
    ...(carnet?.posts ?? [])
      .filter((post) => post.key === key)
      .map((post) => ({
        id: post.id,
        at: post.at,
        caption: post.caption,
        published: true,
        image: post.poster,
        length: clipLength(post.seconds),
        video: post.video ?? undefined
      }))
  ].sort((a, b) => b.at - a.at)
  if (shots.length === 0) return null
  return {
    id: 'clips',
    group: 'clips',
    width: 25,
    form: 'object',
    role: 'act',
    icon: 'play',
    label: t('Clips'),
    line: t('Le dernier : {quand}', { quand: relativeDay(shots[0].at) }),
    draw: ({ on }) => <Photos clips={shots} on={on} />,
    drawer: shots.slice(0, CARDS).map((shot) => ({
      id: shot.id,
      label: shot.caption || t('Clip du {date}', { date: new Date(shot.at).toLocaleDateString(locale(), { day: 'numeric', month: 'long' }) }),
      ratio: WIDE,
      look: 'image',
      image: shot.image,
      tag: shot.length,
      facts: [relativeDay(shot.at), shot.published ? t('Publié dans ton carnet') : t('Pas encore publié')],
      verb: t('Voir dans le carnet'),
      role: 'act',
      // (les clips pas publiés attendent en haut du fil ; les autres sont dans le profil)
      run: () => actions.current.openCarnet(shot.published ? 'profile' : 'friends')
    }))
  }
}

// ---------- Les sauvegardes ----------
/** Ce que dit Gamer Room après « Copier ». */
export function copyMessage(result: SaveOneResult, name: string): { text: string; error?: boolean } {
  if (result === 'made') return { text: t('Ta partie de {jeu} est copiée.', { jeu: name }) }
  if (result === 'unchanged') return { text: t('Rien n’a changé depuis ta dernière copie.') }
  if (result === 'nothing') return { text: t('Gamer Room ne trouve pas les sauvegardes de ce jeu.') }
  return { text: t('La copie a raté. Réessaie dans un instant.'), error: true }
}
function saves(input: GameLineInput): FloorPiece | null {
  const { data, actions, copy } = input
  const known = data.saves
  if (!known || (known.points.length === 0 && !known.canCopy)) return null
  const last = known.points[0]
  const image = picture(input)
  const fresh: FloorCardItem = {
    id: 'copy-now',
    label: t('Faire une copie maintenant'),
    ratio: WIDE,
    look: 'text',
    image,
    small: t('Nouvelle copie'),
    big: '+',
    facts: [t('Ta partie est copiée, jamais modifiée'), t('Rangée dans tes Documents')],
    verb: t('Copier'),
    role: 'act',
    run: copy
  }
  return {
    id: 'saves',
    group: 'saves',
    width: 20,
    form: 'object',
    role: 'nav',
    icon: 'save',
    label: t('Sauvegardes'),
    line: last ? t('La dernière : {quand}', { quand: relativeDay(Date.parse(last.createdAt)) }) : t('Aucune copie pour l’instant'),
    draw: () => <Copies image={image} count={known.points.length} time={last ? clock(last.createdAt) : '+'} />,
    drawer: [
      ...(known.canCopy ? [fresh] : []),
      ...known.points.slice(0, CARDS - 1).map(
        (point): FloorCardItem => ({
          id: point.id,
          label: `${day(point.createdAt)}, ${clock(point.createdAt)}`,
          ratio: WIDE,
          look: 'text',
          image,
          small: day(point.createdAt),
          big: clock(point.createdAt),
          facts: [
            point.playtimeSeconds ? t('Après {duree} de jeu', { duree: hoursText(Math.round(point.playtimeSeconds / 60)) }) : '',
            tn(point.fileCount, '{n} fichier', '{n} fichiers'),
            formatSize(point.sizeBytes)
          ],
          verb: t('Voir où elle est rangée'),
          role: 'nav',
          run: () => actions.current.openSettings('saves')
        })
      )
    ]
  }
}

// ---------- L'avis ----------
function review(input: GameLineInput): FloorPiece {
  const { game, carnet, actions } = input
  const key = carnetKey(game.name)
  const mine = carnet?.mine.find((entry) => entry.key === key)
  const written = !!mine && (mine.rating !== null || mine.review !== '')
  const theirs = (carnet?.friends ?? [])
    .map((friend) => ({ friend, entry: friend.entries.find((entry) => entry.key === key) }))
    .filter((item): item is { friend: typeof item.friend; entry: CarnetCard } => !!item.entry && (item.entry.rating !== null || item.entry.review !== ''))
    .sort((a, b) => b.entry.updatedAt - a.entry.updatedAt)
  const open = (): void => actions.current.reviewGame()
  // Pas encore noté : le meilleur avis de nos amis, sinon cinq étoiles éteintes
  const best = theirs.filter((item) => !item.entry.spoiler && item.entry.review).sort((a, b) => (b.entry.rating ?? 0) - (a.entry.rating ?? 0))[0]
  const image = picture(input)
  const piece: FloorPiece = {
    id: 'review',
    group: 'review',
    width: written || best ? 25 : 21,
    form: 'object',
    role: 'note',
    icon: 'star',
    label: written ? t('Mon avis') : t('Avis'),
    line: written
      ? theirs.length
        ? tn(theirs.length, 'Et celui d’{n} ami', 'Et ceux de {n} amis')
        : statusLabel(mine.status) || t('Dans ton carnet')
      : t('Tu ne l’as pas encore noté'),
    draw: () =>
      written ? (
        <Review text={mine.review} rating={mine.rating} />
      ) : best ? (
        <Review text={best.entry.review} rating={best.entry.rating} by={best.friend.name} />
      ) : (
        <Review text="" rating={null} />
      )
  }
  if (theirs.length === 0) return { ...piece, verb: written ? t('Modifier') : t('Noter ce jeu'), run: open }
  return {
    ...piece,
    drawer: [
      {
        id: 'mine',
        label: written ? t('Mon avis') : t('Noter ce jeu'),
        ratio: WIDE,
        look: 'review',
        image,
        small: t('Toi'),
        big: mine?.review || (written ? '' : t('Pas encore noté')),
        rating: mine?.rating ?? null,
        facts: [written ? statusLabel(mine.status) : t('Une note, et quelques mots si tu veux')],
        verb: written ? t('Modifier') : t('Noter'),
        role: 'note',
        run: open
      },
      ...theirs.slice(0, CARDS - 1).map(
        ({ friend, entry }): FloorCardItem => ({
          id: friend.id,
          label: t('L’avis de {nom}', { nom: friend.name }),
          ratio: WIDE,
          look: 'review',
          image,
          small: friend.name,
          big: entry.spoiler ? t('Cet avis dévoile des choses : lis-le dans le carnet') : entry.review,
          rating: entry.rating,
          facts: [relativeDay(entry.updatedAt), entry.playtimeMinutes ? t('Après {duree} de jeu', { duree: hoursText(entry.playtimeMinutes) }) : ''],
          verb: t('Lire dans le carnet'),
          role: 'note',
          run: open
        })
      )
    ]
  }
}

// ---------- Les amis qui ont ce jeu ----------
function friends(input: GameLineInput): FloorPiece | null {
  const { game, carnet, social, actions } = input
  const key = carnetKey(game.name)
  const list = (social?.friends ?? [])
    .filter((friend) => friend.status === 'ok')
    .map((friend) => {
      const live = !!friend.playing && carnetKey(friend.playing) === key
      const entry = carnet?.friends.find((item) => item.id === friend.id)?.entries.find((item) => item.key === key)
      return { friend, live, entry }
    })
    .filter((item) => item.live || item.entry)
    .sort((a, b) => Number(b.live) - Number(a.live) || (b.entry?.playtimeMinutes ?? 0) - (a.entry?.playtimeMinutes ?? 0))
  if (list.length === 0) return null
  const image = picture(input)
  const note = (item: (typeof list)[number]): string =>
    item.live ? t('y joue¦un ami joue à ce jeu en ce moment') : hoursText(item.entry?.playtimeMinutes ?? null) || statusLabel(item.entry?.status ?? null)
  return {
    id: 'friends',
    group: 'friends',
    width: 19,
    form: 'object',
    role: 'social',
    icon: 'users',
    label: t('Amis sur ce jeu'),
    line: list[0].live ? t('{nom} y joue en ce moment', { nom: list[0].friend.name }) : tn(list.length, '{n} ami y a joué', '{n} amis y ont joué'),
    draw: () => <Names friends={list.map((item) => ({ id: item.friend.id, name: item.friend.name, note: note(item), live: item.live }))} />,
    drawer: list.slice(0, CARDS).map((item): FloorCardItem => {
      const call = friendCall(item.friend, social?.party?.id ?? null, actions)
      return {
        id: item.friend.id,
        label: item.friend.name,
        ratio: WIDE,
        look: 'text',
        image,
        small: item.live ? t('Y joue en ce moment') : (item.entry && statusLabel(item.entry.status)) || t('Y a joué'),
        big: item.friend.name,
        live: item.live,
        dim: !item.friend.online,
        facts: [item.friend.online ? t('En ligne') : t('Hors ligne'), item.entry?.playtimeMinutes ? t('{duree} de jeu', { duree: hoursText(item.entry.playtimeMinutes) }) : ''],
        verb: call.verb,
        role: 'social',
        run: call.run
      }
    })
  }
}

// ---------- Les actus du jeu ----------
function news(input: GameLineInput): FloorPiece | null {
  const { game, data } = input
  const list = data.news ?? []
  if (list.length === 0) return null
  const image = picture(input)
  return {
    id: 'news',
    group: 'news',
    width: 30,
    form: 'object',
    role: 'nav',
    icon: 'news',
    label: t('Actus du jeu'),
    line: tn(list.length, '{n} article', '{n} articles'),
    draw: () => <Headline image={coverOf(game)} date={day(list[0].date)} title={list[0].title} />,
    drawer: list.slice(0, CARDS).map(
      (item): FloorCardItem => ({
        id: item.url,
        label: item.title,
        ratio: WIDE,
        look: 'review',
        image,
        small: day(item.date),
        big: item.title,
        facts: [item.excerpt],
        verb: t('Lire'),
        role: 'nav',
        // (un lien : montré dans le panneau de Gamer Room, comme dans la fiche du jeu)
        run: () => void window.open(item.url, '_blank', 'noreferrer')
      })
    )
  }
}

// ---------- La fiche, et le temps de jeu ----------
function sheet({ game, actions }: GameLineInput): FloorPiece {
  const minutes = Math.floor(totalPlaytimeSeconds(game) / 60)
  const hours = Math.floor(minutes / 60)
  const short = minutes > 0 && minutes < 60
  return {
    id: 'sheet',
    group: 'sheet',
    width: 17,
    form: 'object',
    role: 'act',
    icon: 'info',
    label: t('Fiche du jeu'),
    line: t('Succès, extraits, actus'),
    verb: t('Ouvrir'),
    draw: () => (
      <Hours
        big={formatNumber(short ? minutes : hours)}
        unit={short ? tn(minutes, 'minute de jeu', 'minutes de jeu') : minutes ? tn(hours, 'heure de jeu', 'heures de jeu') : t('Jamais lancé')}
      />
    ),
    run: () => actions.current.openGamePage()
  }
}

// ---------- Les réglages du jeu ----------
function options(input: GameLineInput): FloorPiece {
  const { game, actions } = input
  const borderless = game.forceFullscreen
  const skip = canSkipLauncher(game) ? shouldSkipLauncher(game) : null
  const image = picture(input)
  const change = (patch: Partial<Game>): void => actions.current.updateGame(game.id, patch)
  const toggle = (id: string, label: string, small: string, yes: boolean, why: string, flip: () => void): FloorCardItem => ({
    id,
    label,
    ratio: WIDE,
    look: 'text',
    image,
    small,
    big: yes ? t('Activé') : t('Désactivé'),
    live: yes,
    facts: [why],
    verb: yes ? t('Désactiver') : t('Activer'),
    role: 'act',
    run: flip
  })
  return {
    id: 'options',
    group: 'options',
    width: 21,
    form: 'object',
    role: 'nav',
    icon: 'gear',
    label: t('Réglages'),
    line: t('De ce jeu seulement'),
    draw: () => (
      <Switches
        items={[
          { id: 'borderless', label: t('Sans bordure'), yes: borderless },
          ...(skip === null ? [] : [{ id: 'skip', label: t('Sans launcher'), yes: skip }])
        ]}
      />
    ),
    drawer: [
      toggle('borderless', t('Plein écran sans bordure'), t('Sans bordure'), borderless, t('Le jeu couvre tout l’écran, et tu passes d’une fenêtre à l’autre sans attendre'), () =>
        change({ forceFullscreen: !borderless })
      ),
      ...(skip === null
        ? []
        : [
            toggle('skip', t('Lancer le jeu directement'), t('Sans launcher'), skip, t('Le jeu démarre sans la fenêtre de son éditeur'), () =>
              change({ skipLauncher: !skip })
            )
          ]),
      {
        id: 'cover',
        label: t('Jaquette'),
        ratio: 2 / 3,
        look: 'image',
        image: coverOf(game),
        facts: [t('En choisir une autre, ou la tienne')],
        verb: t("Changer l'image"),
        role: 'nav',
        run: () => actions.current.changeCover()
      },
      {
        id: 'edit',
        label: t('Nom, options du lancement'),
        ratio: WIDE,
        look: 'text',
        image,
        small: t('Nom, options du lancement'),
        big: t('Modifier'),
        facts: [game.name],
        verb: t('Modifier'),
        role: 'nav',
        run: () => actions.current.editGame()
      }
    ]
  }
}
