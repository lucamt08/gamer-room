// Ce que l'AVANT-LANCEMENT ajoute au hub (animations de film/) : « Prêt à jouer » au-dessus du logo, « Infos » et « Retour » à
// côté de « Jouer ». Tout le reste (le logo, « Jouer », la ligne d'infos, la boîte) est déjà dans le hub et vient jusqu'ici :
// rien n'est en double. Leurs places sont posées par move.ts, image par image.
import { memo, type MouseEvent } from 'react'
import type { Download } from '@shared/downloads'
import { t } from '@shared/i18n'
import type { Game } from '@shared/types'
import type { StageButton } from '../../components/LaunchStage'
import { downloadStateText } from '../../downloads/downloadTexts'

interface Props {
  game: Game | undefined
  /** Son installation, si elle est en cours. */
  download?: Download
  playing: boolean
  /** Bouton choisi (0 : « Jouer », dans le hub). */
  focus: number
  /** L'avant-lancement répond aux clics. */
  live: boolean
  onFocus: (index: number) => void
  onChoose: (button: StageButton) => void
}

function StageWords({ game, download, playing, focus, live, onFocus, onChoose }: Props) {
  // (la souris ne choisit que si elle BOUGE : un mot qui arrive sous elle ne vole pas le choix de la manette)
  const hover = (index: number) => (event: MouseEvent): void => {
    if (live && (event.movementX !== 0 || event.movementY !== 0)) onFocus(index)
  }
  const missing = game?.installed === false
  const state = playing ? t('Partie en cours') : !missing ? t('Prêt à jouer') : download ? downloadStateText(download) : t('À installer')
  return (
    <>
      <div className="film-scrim" data-film-word="scrim" aria-hidden="true" />
      <div className="film-shield" aria-hidden="true" />
      {/* Un clic à côté : retour aux jeux (et l'étagère ne prend plus les clics) */}
      {live && <div className="film-aside" onClick={() => onChoose('back')} />}
      <div className={`film-words action-row${live ? ' is-live' : ''}`}>
        <div className="launch-stage-ready film-word" data-film-word="eyebrow">
          {state}
        </div>
        <button className={`action-word film-word${focus === 1 ? ' is-focus' : ''}`} data-film-word="info" onMouseMove={hover(1)} onClick={() => onChoose('details')}>
          {t('Infos')}
        </button>
        <button className={`action-word film-word${focus === 2 ? ' is-focus' : ''}`} data-film-word="back" onMouseMove={hover(2)} onClick={() => onChoose('back')}>
          {t('Retour')}
        </button>
      </div>
    </>
  )
}
export default memo(StageWords)
