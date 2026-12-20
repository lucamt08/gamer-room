// Les chiffres du carnet RACONTÉS en phrases, plutôt qu'en tableau de bord (choix d'Isaac dans la maquette du Carnet,
// piste « Stats ») :
//  - <StatsPhrases> : notre onglet Stats (« Tu notes large : 3,9 étoiles en moyenne »), puis nos trophées gagnés,
//    en tampons, et le prochain à portée (carnetBadges.ts) ;
//  - <DuoPhrases> : le haut du carnet d'un ami (« Vous êtes d'accord souvent », ce que vous adorez tous les deux,
//    votre plus gros désaccord).
// Une petite jaquette se glisse dans la phrase devant le nom d'un jeu.
import type { CSSProperties, ReactNode } from 'react'
import { MOODS, averageRating, moodLabel, sharedRatings, tasteMatch, type CarnetCard, type CarnetState } from '@shared/carnet'
import { carnetBadges } from './carnetBadges'
import { Icon } from './carnetIcons'
import { Stars } from './Stars'
import Cover from './Cover'
import { hoursText, oneDecimal } from './carnetView'

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']

/** Ce que l'humeur la plus fréquente dit du joueur. */
const MOOD_LINES: Record<string, string> = {
  masterpiece: 'Tu sais reconnaître un grand jeu.',
  cosy: 'Tu cherches le calme.',
  adrenaline: 'Il te faut du rythme.',
  story: 'Tu joues pour l’histoire.',
  gorgeous: 'Tu t’arrêtes pour regarder le paysage.',
  friends: 'Tu joues rarement seul.',
  addictive: 'Encore une partie, toujours.',
  nostalgia: 'Tu aimes retrouver tes souvenirs.',
  hard: 'Tu aimes quand ça résiste.',
  chill: 'Tu joues pour souffler.',
  soundtrack: 'Tu joues le son à fond.',
  rage: 'Tu aimes quand ça énerve un peu.',
  surprise: 'Tu aimes te laisser surprendre.',
  letdown: 'Tu es difficile à convaincre.'
}

/** Une petite jaquette dans une phrase, suivie du nom du jeu (des <span> seulement : un <div> couperait la phrase). */
function MiniGame({ card }: { card: Pick<CarnetCard, 'cover' | 'name'> }) {
  return (
    <span className="ck-mg">
      <span className="ck-mini">
        <Cover cover={card.cover} name={card.name} />
      </span>
      <b>{card.name}</b>
    </span>
  )
}

/** « A », « A et B », « A, B et C ». */
function AndList({ items }: { items: ReactNode[] }) {
  return (
    <>
      {items.map((item, index) => (
        <span key={index}>
          {index > 0 && (index === items.length - 1 ? ' et ' : ', ')}
          {item}
        </span>
      ))}
    </>
  )
}

const tilt = [-4, 3, -2, 5, -3, 2]

export function StatsPhrases({ state }: { state: CarnetState }) {
  const list = state.mine
  const rated = list.filter((e) => e.rating)
  const started = list.filter((e) => e.status && e.status !== 'wishlist')
  const finished = list.filter((e) => e.status === 'finished' || e.status === 'completed')
  const dropped = list.filter((e) => e.status === 'dropped')
  const tens = rated.filter((e) => e.rating === 10)
  const lines: ReactNode[] = []

  const average = averageRating(list)
  if (average !== null) {
    const mean = average / 2
    const how = mean >= 3.8 ? 'large' : mean >= 3 ? 'juste' : 'sévère'
    lines.push(
      <>
        Tu notes <em>{how}</em> : {oneDecimal(mean)} étoiles en moyenne.{' '}
        {tens.length === 0 ? (
          'Aucun 5 sur 5 pour l’instant.'
        ) : tens.length === 1 ? (
          <>
            Un seul 5 sur 5 : <MiniGame card={tens[0]} />.
          </>
        ) : (
          `${tens.length} jeux à 5 sur 5.`
        )}
      </>
    )
  } else {
    lines.push('Tu n’as encore noté aucun jeu : commence par celui auquel tu joues en ce moment.')
  }

  if (started.length >= 2) {
    const ratio = finished.length / started.length
    const how = ratio >= 0.66 ? 'presque tout ce que tu commences' : ratio >= 0.45 ? 'un jeu sur deux' : ratio >= 0.28 ? 'un jeu sur trois' : 'rarement ce que tu commences'
    lines.push(
      <>
        Tu finis <em>{how}</em>.
        {dropped[0] && (
          <>
            {' '}
            Tu as lâché <MiniGame card={dropped[0]} /> en route.
          </>
        )}
      </>
    )
  }

  const longest = [...list].sort((a, b) => (b.playtimeMinutes ?? 0) - (a.playtimeMinutes ?? 0))[0]
  if (longest?.playtimeMinutes && longest.playtimeMinutes >= 60) {
    lines.push(
      <>
        Ton plus long voyage : <MiniGame card={longest} />, <em>{hoursText(longest.playtimeMinutes)}</em>.
      </>
    )
  }

  const months = new Map<string, number>()
  for (const entry of started) {
    const month = MONTHS[new Date(entry.createdAt).getMonth()]
    months.set(month, (months.get(month) ?? 0) + 1)
  }
  const busiest = [...months.entries()].sort((a, b) => b[1] - a[1])[0]
  if (busiest && busiest[1] >= 2) {
    lines.push(
      <>
        Ton mois le plus chargé : <em>{busiest[0]}</em>, avec {busiest[1]} jeux.
      </>
    )
  }

  const moods = new Map<string, number>()
  for (const entry of list) for (const mood of entry.moods) moods.set(mood, (moods.get(mood) ?? 0) + 1)
  const favorite = [...moods.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
  if (favorite && MOODS.some((m) => m.id === favorite)) {
    lines.push(
      <>
        Ce que tu cherches le plus : <em>{moodLabel(favorite)}</em>. {MOOD_LINES[favorite] ?? ''}
      </>
    )
  }

  // Les trophées : seulement ceux qu'on a gagnés (des tampons), et le prochain à portée
  const badges = carnetBadges(state)
  const won = badges.filter((b) => b.progress >= b.goal)
  const next = badges.filter((b) => b.progress < b.goal).sort((a, b) => b.progress / b.goal - a.progress / a.goal)[0]

  return (
    <>
      <div className="ck-phrases">
        {lines.map((line, index) => (
          <p className="ck-phrase" key={index}>
            {line}
          </p>
        ))}
      </div>
      <h4 className="ck-section-title ck-trophies-title">Tes trophées</h4>
      {won.length > 0 ? (
        <div className="ck-stamps">
          {won.map((badge, index) => (
            <span
              key={badge.id}
              className="ck-stamp"
              tabIndex={0}
              title={badge.how}
              style={{ ['--r' as string]: `${tilt[index % tilt.length]}deg` } as CSSProperties}
            >
              <Icon name="medal" />
              <span>{badge.label}</span>
            </span>
          ))}
        </div>
      ) : (
        <p className="ck-next-trophy">Pas encore de trophée : ils se gagnent en te servant du carnet.</p>
      )}
      {next && (
        <p className="ck-next-trophy">
          Le prochain : <b>{next.label}</b>, {next.how.charAt(0).toLowerCase() + next.how.slice(1)}. Encore {next.goal - next.progress}.
        </p>
      )}
    </>
  )
}

/** Le haut du carnet d'un ami, en phrases : d'accord ou pas, ce que vous adorez tous les deux, votre désaccord. */
export function DuoPhrases({ state, friendName, entries }: { state: CarnetState; friendName: string; entries: CarnetCard[] }) {
  const lines: ReactNode[] = []
  const match = tasteMatch(sharedRatings(state.mine, entries))
  if (match !== null) {
    const how = match >= 80 ? 'presque tout le temps' : match >= 65 ? 'souvent' : match >= 45 ? 'une fois sur deux' : 'rarement'
    lines.push(
      <>
        {friendName} et toi, vous êtes d’accord <em>{how}</em>.
      </>
    )
  }
  const mineByKey = new Map(state.mine.filter((e) => e.rating).map((e) => [e.key, e]))
  const both = entries.filter((e) => (e.rating ?? 0) >= 8 && (mineByKey.get(e.key)?.rating ?? 0) >= 8)
  if (both.length > 0) {
    lines.push(
      <>
        Vous adorez tous les deux <AndList items={both.slice(0, 3).map((card) => <MiniGame key={card.key} card={card} />)} />.
      </>
    )
  }
  // (un jeu que vous adorez tous les deux n'est jamais « votre désaccord », même à une étoile près)
  let worst: { theirs: CarnetCard; mine: number; gap: number } | null = null
  for (const theirs of entries) {
    const mine = mineByKey.get(theirs.key)?.rating
    if (!theirs.rating || !mine || both.includes(theirs)) continue
    const gap = Math.abs(theirs.rating - mine)
    if (!worst || gap > worst.gap) worst = { theirs, mine, gap }
  }
  if (worst && worst.gap >= 2) {
    lines.push(
      <>
        Votre gros désaccord : <MiniGame card={worst.theirs} />. <Stars rating={worst.mine} size={20} /> pour toi,{' '}
        <Stars rating={worst.theirs.rating} size={20} /> pour {friendName}.
      </>
    )
  }
  if (lines.length === 0) return null
  return (
    <div className="ck-phrases ck-duo">
      {lines.map((line, index) => (
        <p className="ck-phrase" key={index}>
          {line}
        </p>
      ))}
    </div>
  )
}
