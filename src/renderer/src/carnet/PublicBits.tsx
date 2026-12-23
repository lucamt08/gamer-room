// Le carnet PUBLIC dans l'interface (main/carnet/publicCarnet.ts publie le nôtre sur les relais Nostr) :
//  - <PublicInvite> : la petite invitation « Rends ton carnet public » (en haut de « Tout le monde ») ;
//  - <PublicSheet>  : le calque « Rendre mon carnet public ? », qui dit clairement ce que ça veut dire AVANT qu'on
//    dise oui (tout le monde pourra lire nos notes et nos avis, sous notre pseudo ; nos conseils et nos clips restent
//    entre amis), et « Ne plus le rendre public » quand il l'est.
import type { ReactNode } from 'react'
import type { CarnetBook } from './useCarnetBook'
import { Icon } from './carnetIcons'
import { t } from '@shared/i18n'
import { rich } from '../i18n/rich'

export function PublicInvite({ book }: { book: CarnetBook }) {
  return (
    <div className="ck-public-card">
      <Icon name="globe" />
      <div>
        <p className="ck-public-title">{t("Ton carnet n'est vu que par tes amis")}</p>
        <p>{t('Rends-le public : tout le monde pourra lire tes avis, même quand ton PC est éteint, et tu pourras réagir aux leurs.')}</p>
      </div>
      <button type="button" className="ck-btn-soft" onClick={() => book.openModal({ kind: 'public' })}>
        {t('Rendre public')}
      </button>
    </div>
  )
}

const strong = (children: ReactNode): ReactNode => <strong>{children}</strong>

export function PublicSheet({ book }: { book: CarnetBook }) {
  const state = book.state!
  const on = state.public
  const choose = (next: boolean): void => {
    book.closeModal(() => book.setPublic(next), true)
  }
  return (
    <div className="ck-sheet ck-public-sheet" role="dialog" aria-label={on ? t('Ton carnet est public') : t('Rendre ton carnet public ?')}>
      <div className="ck-sheet-head">
        <div>
          <h2>{on ? t('Ton carnet est public') : t('Rendre ton carnet public ?')}</h2>
          <div className="ck-sub">
            {on
              ? t('Tout le monde peut le lire, sous le pseudo « {pseudo} »', { pseudo: state.myName })
              : t('Tout le monde pourra le lire, sous le pseudo « {pseudo} »', { pseudo: state.myName })}
          </div>
        </div>
        <button type="button" className="ck-icon-btn ck-close" aria-label={t('Fermer')} onClick={() => book.closeModal()}>
          <Icon name="close" />
        </button>
      </div>
      <ul className="ck-public-list">
        <li>
          {rich("<b>Ce que tout le monde voit</b> : tes notes, tes coups de cœur, tes avis, où tu en es avec chaque jeu, tes jeux de chevet, et tes J'aime sur les avis publics.", { b: strong })}
        </li>
        <li>
          {rich('<b>Ce qui reste entre amis</b> : tes conseils, tes « Merci ! » et tes clips.', { b: strong })}
        </li>
        <li>
          {rich('<b>Même PC éteint</b> : tes avis restent sur les relais (des serveurs publics et gratuits). Tes amis les reçoivent sans être connectés en même temps que toi.', { b: strong })}
        </li>
        <li>
          {rich("<b>Et si tu changes d'avis</b> : tout est effacé des relais. Quelqu'un qui l'a déjà lu peut en avoir gardé une copie.", { b: strong })}
        </li>
      </ul>
      <div className="ck-compose-options">
        {on ? (
          <button type="button" className="ck-btn-soft" data-first onClick={() => choose(false)}>
            {t('Ne plus le rendre public')}
          </button>
        ) : (
          <button type="button" className="ck-btn-main" data-first onClick={() => choose(true)}>
            {t('Rendre mon carnet public')}
          </button>
        )}
        <button type="button" className="ck-btn-soft" onClick={() => book.closeModal()}>
          {on ? t('Le garder public') : t('Pas maintenant')}
        </button>
      </div>
    </div>
  )
}
