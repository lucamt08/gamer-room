// LES ORDRES que le processus principal donne au hub pendant une animation de lancement (main/film/). L'image passe d'une
// fenêtre à l'autre : « donne ta partition », « montre l'image du rideau », « joue la suite ».
import type { FilmAnswer, FilmCue, FilmState } from '@shared/film'
import type { Game } from '@shared/types'
import { playBack, playReturn } from '../../uiSounds'
import { givePlan, film, paintNow, poseState, takePlan } from '../run'
import { drawn, until } from '../waits'
import { hubDirector } from './director'

/** Ce que le hub montre en ce moment (App.tsx). */
interface Shown {
  game: Game | undefined
  /** C'est le jeu de la partie en cours. */
  playing: boolean
  /** Ses infos sont affichées (on ne vient pas de changer de jeu). */
  settled: boolean
}
/** Ce que le metteur en scène demande à App.tsx. */
interface Asks {
  /** Mets-toi sur ce jeu, dans l'accueil (ni fiche, ni mur, ni autre page). */
  need: (gameId: string, state: FilmState) => void
  /** Où en est l'avant-lancement, maintenant. */
  stage: (now: 'open' | 'off') => void
}
export const hubNow: { shown: Shown; ask: Asks } = {
  shown: { game: undefined, playing: false, settled: false },
  ask: { need: () => {}, stage: () => {} }
}
/** Le départ demandé par le joueur (« Jouer », « Reprendre ») : vrai quand il a bien commencé. */
export const leaving: { started: Promise<boolean> } = { started: Promise.resolve(false) }

async function obey(cue: FilmCue): Promise<FilmAnswer> {
  if (cue.do === 'handover') {
    if (!(await leaving.started)) return { ok: false }
    const [there, packed] = await Promise.all([hubDirector.arrived(cue.state, 3500), hubDirector.packed()])
    return there && packed && film.on ? { ok: true, state: film.state, plan: givePlan() } : { ok: false }
  }
  if (cue.do === 'pose') {
    hubNow.ask.need(cue.gameId, cue.state)
    const playing = cue.state === 'still' || cue.state === 'back'
    const ready = await until(() => hubNow.shown.game?.id === cue.gameId && hubNow.shown.playing === playing && hubNow.shown.settled, 1500)
    const { game } = hubNow.shown
    if (!ready || !game || !hubDirector.take(game)) return { ok: false }
    if (!(await hubDirector.dressed(900, 0))) {
      hubDirector.finish()
      return { ok: false }
    }
    document.documentElement.classList.add('film-cut')
    if (cue.plan) takePlan(cue.state, cue.plan)
    else poseState(cue.state)
    paintNow()
    await drawn()
    document.documentElement.classList.remove('film-cut')
    return { ok: !cue.pack || (await hubDirector.packed()) }
  }
  if (cue.do === 'play') {
    const { scene } = cue
    if (!film.on) return { ok: false } // (rien n'a commencé : rien à ramener)
    if (scene === 'cancel') {
      hubNow.ask.stage('open')
      playBack()
      void hubDirector.go('cancel')
    } else if (scene === 'arrive') {
      playReturn()
      void hubDirector.go('arrive')
    } else {
      // (le jeu est fermé : tout rentre sur l'étagère)
      hubNow.ask.stage('off')
      playReturn()
      void hubDirector.go(scene, () => hubDirector.finish())
    }
    paintNow()
    return { ok: true }
  }
  if (cue.do === 'clear' && film.on) hubDirector.finish()
  return { ok: true }
}

/** Écoute les ordres. Rend de quoi arrêter. */
export function listenToOrders(): () => void {
  return window.api.onFilmCue((cue) => {
    void obey(cue)
      .catch((error: unknown): FilmAnswer => {
        console.error('[animation de lancement]', error)
        return { ok: false }
      })
      .then((answer) => window.api.filmReply({ id: cue.id, ...answer }))
  })
}
