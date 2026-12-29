// SON, en plein écran : une grande ligne pour le volume du PC, tout le reste dessous. Rien à chercher : on tire, on clique.
import { useEffect, type ReactElement } from 'react'
import { t } from '@shared/i18n'
import { useMenuData } from '../gamemenu/data/menuData'
import { outputIcon, outputName } from '../gamemenu/data/useSound'
import { Icon, type IconName } from '../gamemenu/icons'
import { Level, Word } from '../panels/bricks'
import { changeSettings, useSettings } from '../settingsStore'
import { Noises } from '../panels/Noises'
import { PageHead } from './parts'

export default function SoundPage(): ReactElement {
  const { sound } = useMenuData()
  const settings = useSettings()
  const { volume, refresh } = sound
  const muted = !!volume?.muted
  useEffect(refresh, [refresh])
  return (
    <Level id="sound">
      <PageHead title={t('Son')} />
      <div className={`fp-pc${muted ? ' is-muted' : ''}`}>
        <Gauge k="pc" first name={t('Tout le PC')} value={!volume || muted ? 0 : volume.level} onChange={sound.setLevel} />
        <Word k="mute" icon={muted ? 'volume' : 'muted'} lit={muted} onPress={sound.toggleMute}>
          {muted ? t('Remettre le son') : t('Couper le son')}
        </Word>
      </div>
      <div className="fp-gauges">
        <Gauge k="music" name={t('La musique')} value={sound.music ?? 0} onChange={sound.setMusic} />
        <Gauge k="trailers" name={t('Les bandes-annonces')} value={settings?.trailerVolume ?? 0} onChange={(trailerVolume) => changeSettings({ trailerVolume })} />
      </div>
      <section className="fp-sound-part">
        <h2>{t('Le son sort par')}</h2>
        {sound.outputs.length === 0 && <p className="gm-say">{t('Aucune sortie du son trouvée.')}</p>}
        <div className="fp-tiles">
          {sound.outputs.map((one) => {
            const name = outputName(one)
            return <Tile key={one.id} k={one.id} icon={outputIcon(one)} name={name.title} about={name.detail} here={one.isDefault} onPress={() => sound.pickOutput(one)} />
          })}
        </div>
      </section>
      <section className="fp-sound-part fp-noises">
        <h2>{t('Les petits bruits de Gamer Room')}</h2>
        <Noises without="trailers" />
      </section>
    </Level>
  )
}

/** Un chiffre, et sa ligne : c'est elle qu'on tire. */
function Gauge({ k, name, value, first, onChange }: { k: string; name: string; value: number; first?: boolean; onChange: (value: number) => void }): ReactElement {
  return (
    <label className="fp-gauge" data-role="on">
      <span className="fp-gauge-name">{name}</span>
      <b className="fp-gauge-number">
        {value}
        <i>%</i>
      </b>
      <input
        className={`gm-range${first ? ' is-first' : ''}`}
        type="range"
        data-k={k}
        min={0}
        max={100}
        step={5}
        value={value}
        aria-label={name}
        style={{ ['--at' as string]: value / 100 }}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  )
}

/** Une sortie du son : un casque, une télé, des enceintes… */
function Tile({ k, icon, name, about, here, onPress }: { k: string; icon: IconName; name: string; about: string; here: boolean; onPress: () => void }): ReactElement {
  return (
    <button type="button" data-k={k} data-role="on" aria-pressed={here} className={`fp-tile${here ? ' is-here' : ''}`} onClick={onPress}>
      <Icon name={icon} />
      <span>
        <b>{name}</b>
        <small>{about}</small>
      </span>
      {here && <Icon name="check" className="fp-tile-mark" />}
    </button>
  )
}
