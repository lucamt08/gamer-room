// « Un seul trait » : le trait change de métier selon le mot choisi. Ici, un métier par chose.
//  - ce qui est posé SUR le trait (`tr-over`), ce qui est écrit DESSOUS (`tr-under`) ;
//  - jusqu'où il s'allume, et ce que font gauche, droite et « Valider » : useLine (line.ts), relu par Trait.tsx.
import { useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from 'react'
import type { MenuItemId } from '@shared/gameMenu'
import { formatPercent, locale, t, tn } from '@shared/i18n'
import { formatPlaytime, totalPlaytimeSeconds } from '@shared/playtime'
import { formatTime } from '../../components/useSpotify'
import { Icon } from '../icons'
import { confirmLabel, itemState, noteText, quickAction, turnItem } from '../menuItems'
import { clamp, setStyle, Spring, useFrame } from '../motion'
import { Face, Picture, PlaylistCover, Stars, Swap, TrackCover, Transport } from '../parts'
import { useMenuData } from '../data/menuData'
import { outputIcon, outputName, VOLUME_STEP } from '../data/useSound'
import { formatDuration, useNow } from '../time'
import { useLine, useLineTools } from './line'
import { Shelf, type ShelfItem } from './Shelf'

/** Le contenu du trait pour une chose. */
export function LineContent({ id }: { id: MenuItemId }): ReactElement {
  switch (id) {
    case 'resume':
      return <ResumeLine />
    case 'music':
      return <MusicLine />
    case 'playlists':
      return <PlaylistsLine />
    case 'voice':
      return <VoiceLine />
    case 'friends':
      return <FriendsLine />
    case 'volume':
      return <VolumeLine />
    case 'output':
      return <OutputLine />
    case 'clip':
      return <ClipLine />
    case 'trophies':
      return <TrophiesLine />
    case 'note':
      return <NoteLine />
    case 'save':
      return <SaveLine />
    case 'download':
      return <DownloadLine />
    case 'full':
      return <SayLine id="full" text={t('Remet l’image du jeu sur tout l’écran, si elle a bougé.')} />
    case 'hub':
      return <SayLine id="hub" text={t('Revenir à l’accueil. Ta partie reste en pause, tu la retrouves quand tu veux.')} />
    case 'quit':
      return <QuitLine />
  }
}

// ---------- Les briques ----------

function Content({ over, under }: { over?: ReactNode; under?: ReactNode }): ReactElement {
  return (
    <div className="tr-line">
      {over && <div className="tr-over">{over}</div>}
      {under && <div className="tr-under">{under}</div>}
    </div>
  )
}

/** Deux lignes sous le trait. */
function Caption({ title, about }: { title: string; about?: string }): ReactElement {
  return (
    <div className="tr-cap is-on">
      <b>{title}</b>
      {about && <span>{about}</span>}
    </div>
  )
}

/** Une phrase posée sur le trait. */
function Say({ children }: { children: ReactNode }): ReactElement {
  return <p className="tr-say">{children}</p>
}

/** Rien à montrer, ni à faire : une phrase dit pourquoi. */
function NothingLine({ text }: { text: string }): ReactElement {
  useLine({ lit: () => 'word' })
  return <Content over={<Say>{text}</Say>} />
}

/** Une chose sans rien à régler : une phrase, et « Valider » la fait. */
function SayLine({ id, text }: { id: MenuItemId; text: string }): ReactElement {
  const data = useMenuData()
  useLine({ lit: () => 'word', confirm: () => void quickAction(id, data) }, { confirm: confirmLabel(id, data) })
  return <Content over={<Say>{text}</Say>} />
}

/** Une valeur qui voyage au bout de la partie allumée. */
function useRider(): { box: (node: HTMLDivElement | null) => void; follow: () => void } {
  const { end, length, unit } = useLineTools()
  const node = useRef<HTMLDivElement | null>(null)
  const width = useRef(0)
  const follow = (): void => {
    setStyle(node.current, 'transform', `translate3d(${clamp(end() - width.current / 2, 0, Math.max(0, length() - width.current)).toFixed(2)}cqh,0,0)`)
  }
  useLayoutEffect(() => {
    width.current = (node.current?.offsetWidth ?? 0) / unit()
    follow()
  })
  return {
    box: (next) => {
      node.current = next
    },
    follow
  }
}

/** Une rangée de mots sous le trait : un seul est choisi. */
function Choices({ words, at, onPick }: { words: string[]; at: number; onPick: (i: number, how: 'aim' | 'press') => void }): ReactElement {
  return (
    <div className="tr-choices">
      {words.map((word, i) => (
        <button
          key={word}
          type="button"
          tabIndex={-1}
          className={`tr-choice${i === at ? ' is-lit' : ''}`}
          onPointerMove={(event) => (event.movementX || event.movementY) && i !== at && onPick(i, 'aim')}
          onClick={() => onPick(i, 'press')}
        >
          {word}
        </button>
      ))}
    </div>
  )
}

// ---------- Un métier par chose ----------

function ResumeLine(): ReactElement {
  const data = useMenuData()
  const { game, startedAt } = data
  const now = useNow()
  useLine({ lit: () => 'word', confirm: () => void window.api.overlayAction('resume') }, { confirm: confirmLabel('resume', data) })
  const played = game ? formatPlaytime(totalPlaytimeSeconds(game)) : ''
  return (
    <Content
      over={<h2 className="tr-big">{game?.name ?? 'Gamer Room'}</h2>}
      under={
        <Caption
          title={!game ? t('Partie vocale et son') : startedAt ? t('En jeu depuis {duration}', { duration: formatDuration(Math.max(0, now - startedAt)) }) : t('En pause')}
          about={played && t('{playtime} de jeu', { playtime: played })}
        />
      }
    />
  )
}

/** La pochette est posée sur le trait, et le trait avance avec le morceau. */
function MusicLine(): ReactElement {
  const data = useMenuData()
  const { music } = data
  const { track } = music
  const { length } = useLineTools()
  const elapsed = useRef<HTMLSpanElement>(null)
  const timed = music.elapsed() !== null
  useLine(
    {
      lit: () => {
        const progress = music.progress()
        return progress === null ? 'word' : progress * length()
      },
      faint: timed,
      left: () => music.press('previous'),
      right: () => music.press('next'),
      confirm: () => music.press('playPause')
    },
    { confirm: confirmLabel('music', data), turn: t('Morceau') }
  )
  useFrame(() => {
    const ms = music.elapsed()
    const text = ms === null ? '' : formatTime(ms)
    if (elapsed.current && elapsed.current.textContent !== text) elapsed.current.textContent = text
  })
  const title = track?.title || t('Rien ne joue')
  const artist = track ? track.artist : music.connected ? t('Choisis une playlist') : t('Lance ta musique : elle arrive ici')
  return (
    <Content
      over={
        <>
          {track?.image && (
            <div className="tr-cover">
              <TrackCover />
            </div>
          )}
          <Swap id={`${title} ${artist}`} out={130} className={`tr-title${track?.image ? ' is-beside' : ''}`}>
            <h2>{title}</h2>
            <p>{artist}</p>
          </Swap>
        </>
      }
      under={
        <>
          {timed && track && (
            <div className="tr-ends">
              <span ref={elapsed} />
              <span>{formatTime(track.durationMs)}</span>
            </div>
          )}
          <div className={`tr-tools${timed ? '' : ' is-alone'}`}>
            <Transport tabIndex={-1} shuffle />
          </div>
        </>
      }
    />
  )
}

function PlaylistsLine(): ReactElement {
  const data = useMenuData()
  const { music } = data
  const playing = music.track?.contextUri ?? null
  if (music.playlists.length === 0) return <NothingLine text={t('Relie Spotify ou Apple Music dans le Lecteur du hub. Tes playlists seront ici.')} />
  return (
    <Shelf
      start={music.playlists.some((one) => one.uri === playing) ? playing! : undefined}
      items={music.playlists.map((one) => {
        const here = one.uri === playing
        return {
          id: one.uri,
          width: 21,
          look: 'cover',
          picture: <PlaylistCover playlist={one} />,
          name: one.name,
          about: here ? (music.track?.playing ? t('C’est elle qui joue') : t('En pause')) : one.count ? tn(one.count, '{n} titre', '{n} titres') : '',
          lit: here,
          does: here ? confirmLabel('music', data) : t('Lecture'),
          press: () => (here ? music.press('playPause') : music.play(one))
        }
      })}
    />
  )
}

/** Le trait tremble là où quelqu'un parle. */
function VoiceLine(): ReactElement {
  const { social } = useMenuData()
  const { openParty } = useLineTools()
  const levels = useRef(new Map<string, number>())
  if (!social) return <Content />
  if (social.invite) return <InviteLine />
  const { party } = social
  if (!party) return <FriendsLine />

  const talking = new Map([['me', party.meSpeaking && !party.muted] as const, ...party.members.map((one) => [one.id, one.speaking && one.state === 'connected'] as const)])
  const items: ShelfItem[] = [
    {
      id: 'me',
      width: 14,
      look: 'face',
      picture: (
        <span className="tr-round">
          <Icon name={party.muted ? 'micOff' : 'mic'} />
        </span>
      ),
      name: t('Ton micro'),
      about: party.muted ? t('Coupé') : t('Ouvert¦micro'),
      lit: !party.muted,
      does: party.muted ? t('Ouvrir le micro') : t('Couper le micro'),
      press: () => void window.api.setVoiceMuted(!party.muted)
    },
    ...party.members.map(
      (one): ShelfItem => ({
        id: one.id,
        width: 14,
        look: 'face',
        picture: <Face id={one.id} name={one.name} speaking={one.speaking} off={one.state !== 'connected'} />,
        name: one.name,
        about: one.state === 'connecting' ? t('Connexion…') : one.state === 'unreachable' ? t('Injoignable (réseau)') : one.muted ? t('Micro coupé') : t('Dans la partie'),
        does: t('Régler'),
        press: () => openParty(one.id)
      })
    ),
    { id: 'invite', width: 14, look: 'face', picture: <Round icon="plus" />, name: t('Inviter un ami'), does: t('Ouvrir'), press: () => openParty() },
    { id: 'leave', width: 14, look: 'face', picture: <Round icon="quit" />, name: t('Quitter la partie vocale'), does: t('Quitter'), press: () => void window.api.hangUpVoice() }
  ]
  return (
    <Shelf
      gap={3.4}
      items={items}
      frame={(dt) => {
        for (const [id, on] of talking) {
          const now = levels.current.get(id) ?? 0
          levels.current.set(id, clamp(now + ((on ? 1 : 0) - now) * Math.min(1, dt * 9)))
        }
      }}
      wave={(x, now, places) => {
        let height = 0
        for (const [id, level] of levels.current) {
          const at = places.get(id)
          if (at === undefined || level < 0.01) continue
          const far = (x - at) / 7.5
          height += level * (1.1 + 0.6 * Math.sin(now / 170 + at)) * Math.exp(-far * far) * Math.sin(x * 1.5 - now / 62)
        }
        return height
      }}
    />
  )
}

function Round({ icon }: { icon: 'plus' | 'quit' }): ReactElement {
  return (
    <span className="tr-round">
      <Icon name={icon} />
    </span>
  )
}

/** « Luca t'invite » : rejoindre, ou refuser. */
function InviteLine(): ReactElement {
  const { social } = useMenuData()
  /** (la réponse donnée, le texte s'en va : il garde son nom jusqu'au bout) */
  const invite = useRef(social?.invite)
  if (social?.invite) invite.current = social.invite
  const [at, setAt] = useState(0)
  const answer = (i: number): void => void window.api.answerVoiceInvite(i === 0)
  useLine({ lit: () => 'word', left: () => setAt(0), right: () => setAt(1), confirm: () => answer(at) }, { confirm: t('Valider'), turn: t('Choisir') })
  return (
    <Content
      over={<h2 className="tr-big">{t("{fromName} t'invite", { fromName: invite.current?.fromName ?? '' })}</h2>}
      under={<Choices words={[t('Rejoindre'), t('Refuser')]} at={at} onPick={(i, how) => (how === 'press' ? answer(i) : setAt(i))} />}
    />
  )
}

function FriendsLine(): ReactElement {
  const { social } = useMenuData()
  const { openParty } = useLineTools()
  if (!social) return <Content />
  const { party } = social
  const mine = new Set(party?.members.map((one) => one.id))
  const invited = new Set(party?.invited.map((one) => one.id))
  const online = social.friends.filter((one) => one.status === 'ok' && one.online && !mine.has(one.id))
  if (online.length === 0) {
    const text = social.friends.length === 0 ? t('Ajoute tes amis avec un code à 6 chiffres. Tu pourras leur parler en jouant.') : mine.size > 0 ? t('Tous tes amis en ligne sont déjà avec toi.') : t('Aucun ami en ligne pour l’instant.')
    return <OpenParty text={text} />
  }
  return (
    <Shelf
      gap={3.6}
      items={[
        ...online.map((one): ShelfItem => {
          const join = !!one.party && one.party.id !== party?.id
          return {
            id: one.id,
            width: 17,
            look: 'face',
            picture: <Face id={one.id} name={one.name} />,
            name: one.name,
            about: invited.has(one.id) ? t('Invitation envoyée…') : join ? t('En partie vocale') : one.playing ? t('Joue à {playing}', { playing: one.playing }) : t('En ligne'),
            does: invited.has(one.id) ? '' : join ? t('Rejoindre') : t('Inviter'),
            press: () => {
              if (invited.has(one.id)) return
              void (join ? window.api.joinVoiceParty(one.id) : window.api.inviteToVoice(one.id))
            }
          }
        }),
        { id: 'more', width: 17, look: 'face', picture: <Round icon="plus" />, name: t('Tous mes amis'), about: t('En ajouter, régler, voir les demandes'), does: t('Ouvrir'), press: () => openParty() }
      ]}
    />
  )
}

/** Personne à inviter : une phrase, et « Valider » ouvre la page des amis. */
function OpenParty({ text }: { text: string }): ReactElement {
  const { openParty } = useLineTools()
  useLine({ lit: () => 'word', confirm: () => openParty() }, { confirm: t('Ouvrir') })
  return <Content over={<Say>{text}</Say>} />
}

/** Le trait EST le volume. Dessous : quel son on règle. */
function VolumeLine(): ReactElement {
  const data = useMenuData()
  const { sound } = data
  const { length } = useLineTools()
  const [at, setAt] = useState(0)
  const rider = useRider()
  const quiet = at === 0 && !!sound.volume?.muted
  const level = at === 0 ? (sound.volume?.level ?? 0) : (sound.music ?? 0)
  const set = (value: number): void => (at === 0 ? sound.setLevel(value) : sound.setMusic(value))
  const words = [t('Tout le PC'), t('La musique')]
  const other = (): void => setAt((now) => 1 - now)
  useLine(
    {
      lit: () => (quiet ? 0 : (level / 100) * length()),
      faint: true,
      left: () => set(level - VOLUME_STEP),
      right: () => set(level + VOLUME_STEP),
      previous: other,
      next: other,
      confirm: sound.toggleMute,
      seek: (share) => set(share * 100),
      frame: rider.follow
    },
    { confirm: confirmLabel('volume', data), turn: t('Volume'), pair: t('Quel son') }
  )
  return (
    <Content
      over={
        <div ref={rider.box} className="tr-rider">
          {quiet ? t('Coupé') : level}
        </div>
      }
      under={<Choices words={words} at={at} onPick={setAt} />}
    />
  )
}

function OutputLine(): ReactElement {
  const { sound } = useMenuData()
  if (sound.outputs.length === 0) return <NothingLine text={t('Aucune sortie du son trouvée.')} />
  return (
    <Shelf
      gap={4}
      start={sound.output?.id}
      items={sound.outputs.map((one) => {
        const name = outputName(one)
        return {
          id: one.id,
          width: 14,
          look: 'icon',
          picture: <Icon name={outputIcon(one)} />,
          name: name.title,
          about: one.isDefault ? t('Le son sort ici') : name.detail,
          lit: one.isDefault,
          does: one.isDefault ? '' : t('Choisir'),
          press: () => !one.isDefault && sound.pickOutput(one)
        }
      })}
    />
  )
}

/** Le trait, c'est les 30 dernières secondes : il se remplit pendant qu'elles s'enregistrent. */
function ClipLine(): ReactElement {
  const data = useMenuData()
  const { clip, photo } = data
  const { length } = useLineTools()
  const [at, setAt] = useState(0)
  const answers = ['publish', 'keep', 'erase'] as const
  const asking = !!clip.saved
  // (le clip gardé : son image reste, même une fois la réponse donnée ; effacé, elle s'en va)
  const poster = useRef<string | null>(null)
  poster.current = clip.saved?.clip.poster ?? (clip.kept ? poster.current : null)
  const image = poster.current ?? photo
  const filled = clip.busy ? 0.94 : asking || clip.kept ? 1 : 0
  const [fill] = useState(() => new Spring(filled, 1.6))
  useLine(
    {
      lit: () => (clip.status === 'off' ? 'word' : fill.value * length()),
      faint: clip.status !== 'off',
      left: () => asking && setAt((now) => Math.max(0, now - 1)),
      right: () => asking && setAt((now) => Math.min(answers.length - 1, now + 1)),
      confirm: () => (asking ? clip.answer(answers[at]) : clip.make()),
      // (le fichier s'écrit en une ou deux secondes : le trait avance doucement, puis se termine d'un coup)
      frame: (dt) => {
        fill.speed = filled === 1 ? 12 : 1.6
        fill.to(filled).step(dt)
      }
    },
    { confirm: asking ? t('Valider') : clip.busy ? '' : confirmLabel('clip', data), turn: asking ? t('Choisir') : '' }
  )
  const off = clip.status === 'off'
  const title = asking ? t('Clip gardé') : off ? t('Les clips sont éteints') : t('30 dernières secondes')
  const about = asking
    ? t('Le publier dans ton carnet ? Tes amis le verront dans leur fil.')
    : off
      ? t('Allumés, Gamer Room garde toujours les 30 dernières secondes de ta partie.')
      : clip.status === 'waiting'
        ? t('Ça filme… encore quelques secondes')
        : clip.busy
          ? t('Enregistrement…')
          : clip.kept
            ? t('Il est dans ton carnet.')
            : t('Garde ce que tu viens de jouer.')
  return (
    <Content
      over={
        <>
          {image && (
            <div className={`tr-film${off ? ' is-off' : ''}`}>
              <Picture src={image} />
            </div>
          )}
          <Swap id={title + about} out={130} className={`tr-title${image ? ' is-beside is-film' : ''}`}>
            <h2>{title}</h2>
            <p>{about}</p>
          </Swap>
        </>
      }
      under={
        asking ? (
          <Choices
            words={[t('Publier'), t('Garder pour moi'), t('Effacer')]}
            at={at}
            onPick={(i, how) => (how === 'press' ? clip.answer(answers[i]) : setAt(i))}
          />
        ) : (
          !off && (
            <div className="tr-ends">
              <span>{t('Il y a 30 s')}</span>
              <span>{t('Maintenant')}</span>
            </div>
          )
        )
      }
    />
  )
}

/** Au plus tant de crans (un jeu à 300 succès : un cran en vaut plusieurs). */
const NOTCHES = 120
/** Les prochains à viser qu'on peut parcourir. */
const GOALS = 8

/** Un cran par succès ; ceux qu'on a sont debout. Gauche et droite parcourent les prochains, le plus facile d'abord. */
function TrophiesLine(): ReactElement {
  const { trophies } = useMenuData()
  const { length, unit } = useLineTools()
  const [aimed, setAimed] = useState(0)
  const card = useRef<HTMLHeadingElement>(null)
  const width = useRef(0)
  const goals = trophies?.next.slice(0, GOALS) ?? []
  const total = trophies?.total ?? 0
  const notches = Math.min(total, NOTCHES)
  const have = total ? Math.min(notches - (goals.length ? 1 : 0), Math.floor((trophies!.won / total) * notches)) : 0
  const at = clamp(aimed, 0, Math.max(0, goals.length - 1))
  const goal = goals[at]
  const place = (): void => {
    const left = clamp(((have + at + 0.5) / Math.max(1, notches)) * length() - 2, 0, Math.max(0, length() - width.current))
    setStyle(card.current, 'transform', `translate3d(${left.toFixed(2)}cqh,0,0)`)
  }
  useLayoutEffect(() => {
    width.current = (card.current?.offsetWidth ?? 0) / unit()
    place()
  })
  useLine(
    {
      lit: () => (trophies ? (have / Math.max(1, notches)) * length() : 'word'),
      faint: !!trophies,
      left: () => setAimed(Math.max(0, at - 1)),
      right: () => setAimed(Math.min(goals.length - 1, at + 1)),
      frame: place
    },
    { turn: goals.length > 1 ? t('Succès') : '' }
  )
  if (!trophies) return <Content over={<Say>{trophies === undefined ? t('Lecture de tes succès…') : t('Ce jeu n’a pas de succès Steam.')}</Say>} />
  const count = t('Tu en as {n} sur {total}.', { n: trophies.won, total: trophies.total })
  return (
    <Content
      over={
        <>
          <h2 ref={card} className="tr-goal">
            {goal ? goal.name : t('Tous débloqués')}
          </h2>
          <div className="tr-notches">
            {Array.from({ length: notches }, (_, i) => {
              const near = i >= have && i < have + goals.length
              return (
                <i
                  key={i}
                  className={i < have ? 'is-have' : near ? `is-near${i === have + at ? ' is-on' : ''}` : ''}
                  onClick={near ? () => setAimed(i - have) : undefined}
                />
              )
            })}
          </div>
        </>
      }
      under={
        <Caption
          title={goal ? goal.description || t('Succès caché') : count}
          about={goal && (goal.globalPercent === null ? count : `${t('{percent} des joueurs l’ont.', { percent: formatPercent(goal.globalPercent) })} ${count}`)}
        />
      }
    />
  )
}

/** La largeur des cinq étoiles, en cqh (trait.css : .tr-stars). */
const STARS = 78

function NoteLine(): ReactElement {
  const data = useMenuData()
  const { note } = data
  useLine(
    {
      lit: () => ((note.rating ?? 0) / 10) * STARS,
      faint: true,
      left: () => turnItem('note', data, -1),
      right: () => turnItem('note', data, 1),
      confirm: note.toggleLiked
    },
    { confirm: confirmLabel('note', data), turn: t('Note') }
  )
  return (
    <Content
      over={
        <div className="tr-stars">
          <Stars rating={note.rating} onRate={note.set} />
        </div>
      }
      under={<Caption title={noteText(note.rating)} about={note.liked ? t('Coup de cœur, dans ton carnet') : t('Dans ton carnet')} />}
    />
  )
}

function SaveLine(): ReactElement {
  const data = useMenuData()
  const { save } = data
  const { length } = useLineTools()
  const done = save.state === 'made' || save.state === 'unchanged'
  useLine(
    { lit: () => (done ? length() : save.state === 'busy' ? length() * 0.6 : 'word'), faint: save.state !== 'idle', confirm: save.copy },
    { confirm: save.state === 'busy' ? '' : t('Copier') }
  )
  return (
    <Content
      over={<Say>{t('Gamer Room copie ta partie à part, au cas où. Il le fait aussi tout seul à la fin de chaque partie.')}</Say>}
      under={<Caption title={itemState('save', data)} />}
    />
  )
}

function DownloadLine(): ReactElement {
  const { downloads, games } = useMenuData()
  const { length } = useLineTools()
  const rider = useRider()
  const [first, ...others] = downloads
  const percent = first ? Math.floor(first.percent) : 0
  useLine({ lit: () => (first ? (first.percent / 100) * length() : 'word'), faint: !!first, frame: rider.follow })
  if (!first) return <Content over={<Say>{t('Rien ne s’installe en ce moment.')}</Say>} />
  const cover = games.find((one) => one.id === first.id)?.coverFile
  return (
    <Content
      over={
        <>
          {cover && <img className="tr-jacket" src={`cover://img/${encodeURIComponent(cover)}`} alt="" draggable={false} />}
          <div ref={rider.box} className="tr-rider">
            <Percent value={percent} />
          </div>
        </>
      }
      under={<Caption title={first.name} about={others.length > 0 ? tn(others.length, 'et {n} autre après', 'et {n} autres après') : t('S’installe pendant que tu joues')} />}
    />
  )
}

/** « 47 % », le signe en petit (à sa place dans chaque langue). */
function Percent({ value }: { value: number }): ReactElement {
  const parts = new Intl.NumberFormat(locale(), { style: 'percent' }).formatToParts(value / 100)
  return (
    <>
      {parts.map((part, i) => (part.type === 'integer' || part.type === 'group' ? part.value : <small key={i}>{part.value}</small>))}
    </>
  )
}

function QuitLine(): ReactElement {
  const { game } = useMenuData()
  useLine({ lit: () => 'word', faint: true, hold: () => void window.api.overlayAction('quit') }, { confirm: t('Rester appuyé') })
  return (
    <Content
      over={<Say>{t('Pense à sauvegarder dans {jeu} d’abord. Gamer Room ferme sa fenêtre, comme avec sa croix.', { jeu: game?.name ?? t('le jeu') })}</Say>}
      under={<Caption title={t('Reste appuyé pour quitter')} />}
    />
  )
}
