// Les onglets des pages du hub, dans la barre du haut : « Carnet · Jeux · Magasin » (hubPages.ts).
// À la manette, de chaque côté, la gâchette qui mène à la page voisine (LT / RT) ; elle s'efface au bout de la rangée (plus
// de page de ce côté). Au clavier : Ctrl+← / Ctrl+→, jamais écrit à l'écran. Un clic sur un nom y va.
// « Carnet » porte un point de la couleur de la palette quand il y a du nouveau dans le fil depuis notre dernière
// visite (un ami a noté un jeu, publié un clip, aimé un de nos avis) : c'est ce qui donne envie d'y repasser.
import PadGlyph from '../components/PadGlyph'
import { HUB_PAGES, neighbourPage, type HubPageId } from './hubPages'
import { useCarnet } from '../carnet/useCarnet'
import { freshCount } from '../carnet/feed'
import './pages.css'
import { t } from '@shared/i18n'

interface Props {
  page: HubPageId
  /** On joue à la manette : montrer les gâchettes. */
  padUi: boolean
  onPick: (page: HubPageId) => void
}

export default function PageTabs({ page, padUi, onPick }: Props) {
  const carnet = useCarnet()
  /** Du nouveau dans le fil du carnet (pas montré quand on y est déjà). */
  const carnetNews = !!carnet && page !== 'carnet' && freshCount(carnet) > 0
  const side = (step: -1 | 1) => (
    <span className={`page-tabs-key${neighbourPage(page, step) ? '' : ' is-off'}`} aria-hidden="true">
      <PadGlyph name={step < 0 ? 'lt' : 'rt'} size={18} />
    </span>
  )
  return (
    <nav className={`page-tabs${padUi ? ' page-tabs-pad' : ''}`} aria-label={t('Pages')}>
      {side(-1)}
      {HUB_PAGES.map((item) => (
        <button
          key={item.id}
          type="button"
          className={`page-tab${item.id === page ? ' page-tab-active' : ''}`}
          aria-current={item.id === page ? 'page' : undefined}
          // (un clic ne lui donne pas le focus : Entrée doit continuer d'agir sur la page, pas sur cet onglet)
          tabIndex={-1}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onPick(item.id)}
        >
          {item.label}
          {item.id === 'carnet' && carnetNews && <span className="page-tab-dot" aria-label={t('Du nouveau')} />}
        </button>
      ))}
      {side(1)}
    </nav>
  )
}
