// « Toi », dans la page Amis : le nom que les amis voient.
import type { ReactElement } from 'react'
import { t } from '@shared/i18n'
import { Face } from '../../gamemenu/parts'
import { useMenuData } from '../../gamemenu/data/menuData'
import { Field, Head } from '../bricks'
import { usePageKeys } from '../frame'
import { ME } from './FriendList'

/** Au plus (comme main/social/). */
const NAME_LENGTH = 24

export function Profile({ back }: { back: () => void }): ReactElement {
  const name = useMenuData().social?.myName ?? ''
  usePageKeys(back)
  return (
    <>
      <Head title={t('Toi')} back={back} />
      <div className="pn-friend">
        <span className="pn-face-xl">
          <Face id={ME} name={name || t('Moi')} />
        </span>
        <p>{t('Voilà comment tes amis te voient.')}</p>
      </div>
      <div className="gm-list">
        <Field k="name" first title={t('Ton nom')} value={name} max={NAME_LENGTH} onDone={(value) => (value.trim() ? void window.api.setMyName(value.trim()) : false)} />
      </div>
    </>
  )
}
