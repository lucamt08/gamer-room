// SON : tout ce qui s'entend, au même endroit. Le volume, la musique, par où ça sort, les petits bruits de Gamer Room.
// En plein écran : fullpage/SoundPage.tsx. `outputFirst` : ouvert par « Sortie du son », son choix est pris en arrivant.
import { useEffect, type ReactElement } from 'react'
import { t } from '@shared/i18n'
import { Icon } from '../gamemenu/icons'
import { useMenuData } from '../gamemenu/data/menuData'
import { outputIcon, outputName } from '../gamemenu/data/useSound'
import { Head, Level, Row, Slider, SubTitle } from './bricks'
import { Noises } from './Noises'

export default function Sound({ outputFirst = false }: { outputFirst?: boolean }): ReactElement {
  const { sound } = useMenuData()
  const { volume, refresh } = sound
  const muted = !!volume?.muted
  useEffect(refresh, [refresh])
  return (
    <Level id="sound">
      <Head title={t('Son')} />
      <div className="gm-list">
        <Slider k="pc" first={!outputFirst} title={t('Tout le PC')} value={!volume || muted ? 0 : volume.level} text={muted ? t('Coupé') : undefined} onChange={sound.setLevel} />
        <Slider k="music" title={t('La musique')} value={sound.music ?? 0} onChange={sound.setMusic} />
        <Row k="mute" icon={muted ? 'volume' : 'muted'} role="on" title={muted ? t('Remettre le son') : t('Couper le son')} lit={muted} onPress={sound.toggleMute} />
      </div>
      <SubTitle>{t('Le son sort par')}</SubTitle>
      <div className="gm-list">
        {sound.outputs.length === 0 && <p className="gm-say">{t('Aucune sortie du son trouvée.')}</p>}
        {sound.outputs.map((one) => {
          const name = outputName(one)
          return <Row key={one.id} k={one.id} first={outputFirst && one.isDefault} icon={outputIcon(one)} role="on" title={name.title} about={name.detail} lit={one.isDefault} end={one.isDefault && <Icon name="check" />} onPress={() => sound.pickOutput(one)} />
        })}
      </div>
      <SubTitle>{t('Les bruits de Gamer Room')}</SubTitle>
      <Noises />
    </Level>
  )
}
