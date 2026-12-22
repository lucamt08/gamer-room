// Les petits TROPHÉES du carnet (onglet Profil) : gagnés en se servant du carnet, calculés ici à partir de ce qu'il
// contient (rien n'est enregistré : un trophée se gagne dès qu'on remplit sa condition). Ceux pas encore gagnés
// s'affichent en pâle, avec où on en est (« 3 / 10 »).
import { averageRating, type CarnetState } from '@shared/carnet'
import { t } from '@shared/i18n'

export interface CarnetBadge {
  id: string
  label: string
  /** Comment l'obtenir. */
  how: string
  /** Où on en est, et combien il en faut. */
  progress: number
  goal: number
}

/** Semaines différentes où on a écrit dans le journal. */
function diaryWeeks(state: CarnetState): number {
  const weeks = new Set(state.diary.map((item) => Math.floor(item.at / (7 * 24 * 3600 * 1000))))
  return weeks.size
}

export function carnetBadges(state: CarnetState): CarnetBadge[] {
  const mine = state.mine
  const rated = mine.filter((e) => e.rating)
  const reviews = mine.filter((e) => e.review).length
  const likes = mine.filter((e) => e.liked).length
  const finished = mine.filter((e) => e.status === 'finished' || e.status === 'completed').length
  const completed = mine.filter((e) => e.status === 'completed').length
  const pile = mine.filter((e) => e.status === 'wishlist').length
  const moods = new Set(mine.flatMap((e) => e.moods)).size
  const average = averageRating(mine)
  const cheersGiven = state.friends.reduce((sum, f) => sum + Object.values(f.cheers).filter((c) => c.mine).length, 0)
  const long = mine.some((e) => (e.playtimeMinutes ?? 0) >= 100 * 60)
  const severe = rated.length >= 5 && average !== null && average <= 5
  const kind = rated.length >= 5 && average !== null && average >= 8

  return [
    { id: 'first', label: t('Première critique'), how: t('Écrire un avis'), progress: Math.min(reviews, 1), goal: 1 },
    { id: 'pen', label: t('Plume affûtée'), how: t('Écrire 10 avis'), progress: Math.min(reviews, 10), goal: 10 },
    { id: 'judge', label: t('Juré'), how: t('Noter 25 jeux'), progress: Math.min(rated.length, 25), goal: 25 },
    { id: 'heart', label: t("Cœur d'artichaut"), how: t('Mettre 10 coups de cœur'), progress: Math.min(likes, 10), goal: 10 },
    { id: 'finisher', label: t('Finisseur'), how: t('Terminer 5 jeux'), progress: Math.min(finished, 5), goal: 5 },
    { id: 'perfect', label: t('Perfectionniste'), how: t('Finir un jeu à 100 %'), progress: Math.min(completed, 1), goal: 1 },
    { id: 'marathon', label: t('Marathonien'), how: t('Noter un jeu après plus de 100 h'), progress: long ? 1 : 0, goal: 1 },
    { id: 'moods', label: t('Palette d’humeurs'), how: t('Utiliser 8 humeurs différentes'), progress: Math.min(moods, 8), goal: 8 },
    { id: 'pile', label: t('Pile de la honte'), how: t('Avoir 10 jeux « À jouer »'), progress: Math.min(pile, 10), goal: 10 },
    { id: 'loyal', label: t('Fidèle au poste'), how: t('Écrire dans le journal 4 semaines différentes'), progress: Math.min(diaryWeeks(state), 4), goal: 4 },
    { id: 'social', label: t('Bon camarade'), how: t('Aimer 5 avis de tes amis'), progress: Math.min(cheersGiven, 5), goal: 5 },
    severe
      ? { id: 'tough', label: t('Critique sévère'), how: t('Une moyenne de 2,5 étoiles ou moins (5 notes au moins)'), progress: 1, goal: 1 }
      : { id: 'kind', label: t('Bon public'), how: t('Une moyenne de 4 étoiles ou plus (5 notes au moins)'), progress: kind ? 1 : 0, goal: 1 }
  ]
}
