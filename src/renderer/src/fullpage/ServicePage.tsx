// TA MUSIQUE, en plein écran : trois grandes portes côte à côte, puis les services, chacun avec ce qu'il permet (panels/Service.tsx).
import type { ReactElement } from 'react'
import { t } from '@shared/i18n'
import Service from '../panels/Service'
import { PageHead } from './parts'

export default function ServicePage(): ReactElement {
  return (
    <div className="fp-service">
      <PageHead title={t('Musique')} />
      <Service />
    </div>
  )
}
