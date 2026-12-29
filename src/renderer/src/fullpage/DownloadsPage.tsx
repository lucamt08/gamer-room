// TÉLÉCHARGEMENTS, en plein écran : ce qui s'installe, sa jaquette, et où ça en est. (Son mot n'est dans le bandeau que pendant ce temps.)
// On en choisit un : sa carte, ou les téléchargements de son magasin (downloads/useUpdateCard.ts), pour l'arrêter ou le reprendre.
import type { ReactElement } from 'react'
import { t } from '@shared/i18n'
import { useMenuData } from '../gamemenu/data/menuData'
import { Icon } from '../gamemenu/icons'
import { Line } from '../gamemenu/parts'
import { coverUrl } from '../home/useShowcase'
import { Level } from '../panels/bricks'
import { PageHead } from './parts'

export default function DownloadsPage({ onPick }: { onPick: (gameId: string) => void }): ReactElement {
  const { downloads, games } = useMenuData()
  return (
    <Level id="downloads">
      <PageHead title={t('Téléchargements')} />
      {downloads.length === 0 && <p className="gm-say">{t('Rien ne s’installe en ce moment.')}</p>}
      <div className="fp-downloads">
        {downloads.map((one, i) => {
          const game = games.find((other) => other.id === one.id)
          const cover = game && coverUrl(game)
          return (
            <button key={one.id} type="button" data-k={one.id} data-role="act" className={`fp-download${i === 0 ? ' is-first' : ''}`} onClick={() => onPick(one.id)}>
              {cover ? (
                <img src={cover} alt="" draggable={false} />
              ) : (
                <i className="fp-download-blank">
                  <Icon name="download" />
                </i>
              )}
              <span>
                <b>{one.name}</b>
                <Line value={one.percent / 100} />
                <small>{one.facts}</small>
              </span>
            </button>
          )
        })}
      </div>
    </Level>
  )
}
