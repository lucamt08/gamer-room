// Les chiffres du carnet RACONTÉS en phrases, plutôt qu'en tableau de bord (choix d'Isaac dans la maquette du Carnet,
// piste « Stats ») :
//  - <StatsPhrases> : notre onglet Stats (« Tu notes large : 3,9 étoiles en moyenne »), puis nos trophées gagnés,
//    en tampons, et le prochain à portée (carnetBadges.ts) ;
//  - <DuoPhrases> : le haut du carnet d'un ami (« Vous êtes d'accord souvent », ce que vous adorez tous les deux,
//    votre plus gros désaccord).
// Une petite jaquette se glisse dans la phrase devant le nom d'un jeu.
import type { CSSProperties, ReactNode } from 'react'
import { MOODS, averageRating, moodLabel, sharedRatings, tasteMatch, type CarnetCard, type CarnetState } from '@shared/carnet'
import { listParts, locale, t, tn } from '@shared/i18n'
import { rich, richn } from '../i18n/rich'
import { carnetBadges } from './carnetBadges'
import { Icon } from './carnetIcons'
import { Stars } from './Stars'
import Cover from './Cover'
import { hoursText, oneDecimal } from './carnetView'


/** Ce que l'humeur la plus fréquente dit du joueur. */
const MOOD_LINES: Record<string, string> = {
  get masterpiece() { return t('Tu sais reconnaître un grand jeu.') },
  get cosy() { return t('Tu cherches le calme.') },
  get adrenaline() { return t('Il te faut du rythme.') },
  get story() { return t('Tu joues pour l’histoire.') },
  get gorgeous() { return t('Tu t’arrêtes pour regarder le paysage.') },
  get friends() { return t('Tu joues rarement seul.') },
  get addictive() { return t('Encore une partie, toujours.') },
  get nostalgia() { return t('Tu aimes retrouver tes souvenirs.') },
  get hard() { return t('Tu aimes quand ça résiste.') },
  get chill() { return t('Tu joues pour souffler.') },
  get soundtrack() { return t('Tu joues le son à fond.') },
  get rage() { return t('Tu aimes quand ça énerve un peu.') },
  get surprise() { return t('Tu aimes te laisser surprendre.') },
  get letdown() { return t('Tu es difficile à convaincre.') }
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

/** « A », « A et B », « A, B et C » (écrit comme dans la langue du joueur). */
function AndList({ items }: { items: ReactNode[] }) {
  return (
    <>
      {listParts(items.length).map((part, index) => (
        <span key={index}>{typeof part === 'number' ? items[part] : part}</span>
      ))}
    </>
  )
}

/** Le mot important d'une phrase. */
const em = (children: ReactNode): ReactNode => <em>{children}</em>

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
    // (des phrases entières : le mot « large » ne se traduit pas tout seul)
    const parts = { em, moyenne: oneDecimal(mean) }
    lines.push(
      <>
        {mean >= 3.8
          ? rich('Tu notes <em>large</em> : {moyenne} étoiles en moyenne.', parts)
          : mean >= 3
            ? rich('Tu notes <em>juste</em> : {moyenne} étoiles en moyenne.', parts)
            : rich('Tu notes <em>sévère</em> : {moyenne} étoiles en moyenne.', parts)}{' '}
        {tens.length === 0
          ? t('Aucun 5 sur 5 pour l’instant.')
          : tens.length === 1
            ? rich('Un seul 5 sur 5 : {jeu}.', { jeu: <MiniGame card={tens[0]} /> })
            : tn(tens.length, '{n} jeu à 5 sur 5.', '{n} jeux à 5 sur 5.')}
      </>
    )
  } else {
    lines.push(t('Tu n’as encore noté aucun jeu : commence par celui auquel tu joues en ce moment.'))
  }

  if (started.length >= 2) {
    const ratio = finished.length / started.length
    lines.push(
      <>
        {ratio >= 0.66
          ? rich('Tu finis <em>presque tout ce que tu commences</em>.', { em })
          : ratio >= 0.45
            ? rich('Tu finis <em>un jeu sur deux</em>.', { em })
            : ratio >= 0.28
              ? rich('Tu finis <em>un jeu sur trois</em>.', { em })
              : rich('Tu finis <em>rarement ce que tu commences</em>.', { em })}
        {dropped[0] && <> {rich('Tu as lâché {jeu} en route.', { jeu: <MiniGame card={dropped[0]} /> })}</>}
      </>
    )
  }

  const longest = [...list].sort((a, b) => (b.playtimeMinutes ?? 0) - (a.playtimeMinutes ?? 0))[0]
  if (longest?.playtimeMinutes && longest.playtimeMinutes >= 60) {
    lines.push(
      rich('Ton plus long voyage : {jeu}, {duree}.', {
        jeu: <MiniGame card={longest} />,
        duree: <em>{hoursText(longest.playtimeMinutes)}</em>
      })
    )
  }

  const months = new Map<string, number>()
  for (const entry of started) {
    const month = new Date(entry.createdAt).toLocaleDateString(locale(), { month: 'long' })
    months.set(month, (months.get(month) ?? 0) + 1)
  }
  const busiest = [...months.entries()].sort((a, b) => b[1] - a[1])[0]
  if (busiest && busiest[1] >= 2) {
    lines.push(
      richn(busiest[1], 'Ton mois le plus chargé : {mois}, avec {n} jeu.', 'Ton mois le plus chargé : {mois}, avec {n} jeux.', {
        mois: <em>{busiest[0]}</em>
      })
    )
  }

  const moods = new Map<string, number>()
  for (const entry of list) for (const mood of entry.moods) moods.set(mood, (moods.get(mood) ?? 0) + 1)
  const favorite = [...moods.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
  if (favorite && MOODS.some((m) => m.id === favorite)) {
    lines.push(
      <>
        {rich('Ce que tu cherches le plus : {humeur}.', { humeur: <em>{moodLabel(favorite)}</em> })} {MOOD_LINES[favorite] ?? ''}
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
      <h4 className="ck-section-title ck-trophies-title">{t('Tes trophées')}</h4>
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
        <p className="ck-next-trophy">{t('Pas encore de trophée : ils se gagnent en te servant du carnet.')}</p>
      )}
      {next && (
        <p className="ck-next-trophy">
          {rich('Le prochain : {trophee} · {comment}. Encore {reste}.', {
            trophee: <b>{next.label}</b>,
            comment: next.how,
            reste: next.goal - next.progress
          })}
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
    const parts = { em, ami: friendName }
    lines.push(
      match >= 80
        ? rich('{ami} et toi, vous êtes d’accord <em>presque tout le temps</em>.', parts)
        : match >= 65
          ? rich('{ami} et toi, vous êtes d’accord <em>souvent</em>.', parts)
          : match >= 45
            ? rich('{ami} et toi, vous êtes d’accord <em>une fois sur deux</em>.', parts)
            : rich('{ami} et toi, vous êtes d’accord <em>rarement</em>.', parts)
    )
  }
  const mineByKey = new Map(state.mine.filter((e) => e.rating).map((e) => [e.key, e]))
  const both = entries.filter((e) => (e.rating ?? 0) >= 8 && (mineByKey.get(e.key)?.rating ?? 0) >= 8)
  if (both.length > 0) {
    lines.push(
      rich('Vous adorez tous les deux {jeux}.', {
        jeux: <AndList items={both.slice(0, 3).map((card) => <MiniGame key={card.key} card={card} />)} />
      })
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
      rich('Votre gros désaccord : {jeu}. {toi} pour toi, {lui} pour {ami}.', {
        jeu: <MiniGame card={worst.theirs} />,
        toi: <Stars rating={worst.mine} size={20} />,
        lui: <Stars rating={worst.theirs.rating} size={20} />,
        ami: friendName
      })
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
