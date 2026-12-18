// Onglet « Journal » du carnet : ce qui s'est passé avec nos jeux, jour après jour, rangé par mois (comme le journal
// de Letterboxd). Il s'écrit tout seul quand on change une fiche : « Terminé ★★★★ », « Avis écrit »…
import type { CarnetState } from '@shared/carnet'
import { GameCover, Heart, Stars } from './Stars'

interface Props {
  state: CarnetState
  onOpen: (key: string) => void
}

type Line = CarnetState['diary'][number]

export default function DiaryTab({ state, onOpen }: Props) {
  if (state.diary.length === 0) {
    return (
      <div className="cn-empty">
        <p className="cn-empty-title">Ton journal est encore vierge</p>
        <p>Il s'écrit tout seul : chaque fois que tu notes un jeu, le termines ou écris un avis, une ligne s'ajoute ici, à la bonne date.</p>
      </div>
    )
  }

  // Rangé par mois, du plus récent au plus ancien
  const months: { label: string; lines: Line[] }[] = []
  for (const line of [...state.diary].sort((a, b) => b.at - a.at)) {
    const label = new Date(line.at).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
    const last = months[months.length - 1]
    if (last?.label === label) last.lines.push(line)
    else months.push({ label, lines: [line] })
  }

  return (
    <div className="cn-page-inner cn-diary">
      {months.map((month) => (
        <section key={month.label}>
          <p className="cn-month">
            {month.label}
            <span className="cn-label-hint">
              {month.lines.length} ligne{month.lines.length > 1 ? 's' : ''}
            </span>
          </p>
          <div className="cn-diary-lines">
            {month.lines.map((line) => {
              const date = new Date(line.at)
              return (
                <button key={line.id} className="cn-diary-line" onClick={() => onOpen(line.key)}>
                  <span className="cn-diary-day">
                    <strong>{date.getDate()}</strong>
                    <span>{date.toLocaleDateString('fr-FR', { weekday: 'short' })}</span>
                  </span>
                  <GameCover cover={line.cover} name={line.name} className="cn-diary-cover" />
                  <span className="cn-diary-text">
                    <strong>{line.name}</strong>
                    <span>{line.what}</span>
                  </span>
                  <span className="cn-diary-side">
                    <Stars rating={line.rating} size={14} />
                    {line.liked && <Heart filled size={15} />}
                  </span>
                </button>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
