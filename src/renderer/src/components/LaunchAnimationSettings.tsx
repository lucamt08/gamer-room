// Paramètres → Apparence, DA principale : l'animation de lancement d'un jeu (réglage : shared/launchAnimations.ts, les
// animations elles-mêmes : film/). Elle vaut pour tout le voyage entre le hub et le jeu : ouvrir un jeu, le
// lancer, revenir au hub, reprendre, fermer. Chaque choix a un petit aperçu qui la rejoue en boucle, dessiné en CSS
// (launchAnimationSettings.css), avec les images du jeu choisi dans le carrousel (launchPreviewArt.ts).
import { useEffect, useState, type CSSProperties } from 'react'
import type { Settings } from '@shared/types'
import { t } from '@shared/i18n'
import type { LaunchAnimation } from '@shared/launchAnimations'
import { hubNow } from '../film/hub/orders'
import { launchPreviewArt } from './launchPreviewArt'
import type { Choice, SettingsContext } from './settingsItems'
import './launchAnimationSettings.css'

const ANIMATIONS: Choice<LaunchAnimation>[] = [
  {
    id: 'line',
    get label() { return t('Le trait') },
    get hint() { return t('La jaquette s’enfonce dans le trait de « Jouer », comme une cartouche. Quand le jeu est prêt, l’écran s’ouvre le long de lui.') }
  },
  {
    id: 'drape',
    get label() { return t('Lever de rideau') },
    get hint() { return t('La grande image du jeu tombe comme un rideau de théâtre, puis se lève sur le jeu.') }
  },
  {
    id: 'title',
    get label() { return t('Le titre') },
    get hint() { return t('Tout s’éteint et le nom du jeu s’avance seul dans le noir. Ses lettres deviennent des fenêtres, et on entre dans le jeu à travers elles.') }
  },
  {
    id: 'classic',
    get label() { return t('L’originale') },
    get hint() { return t('La jaquette s’envole, un écran de chargement, puis le jeu apparaît en fondu.') }
  }
]

/** Valeur de la ligne « Animation de lancement ». */
export const launchAnimationLabel = (settings: Settings): string =>
  ANIMATIONS.find((a) => a.id === settings.launchAnimation)?.label ?? ''

/** Page « Animation de lancement ». */
export function LaunchAnimationPage({ settings, update }: SettingsContext) {
  const { launchAnimation } = settings
  const [art, setArt] = useState<CSSProperties>({})
  useEffect(() => {
    let open = true
    void launchPreviewArt(hubNow.shown.game).then((found) => open && setArt(found))
    return () => {
      open = false
    }
  }, [])
  return (
    <>
      <div className="palette-list launch-previews" style={art} role="radiogroup" aria-label={t('Animation de lancement')}>
        {ANIMATIONS.map((a) => (
          <button
            key={a.id}
            type="button"
            role="radio"
            aria-checked={launchAnimation === a.id}
            className={`palette-card${launchAnimation === a.id ? ' palette-card-active' : ''}`}
            onClick={() => update({ launchAnimation: a.id })}
          >
            <span className={`launch-preview launch-preview-${a.id}`} aria-hidden="true">
              <i />
              <b />
              <u />
            </span>
            {a.label}
          </button>
        ))}
      </div>
      <p className="hint">{ANIMATIONS.find((a) => a.id === launchAnimation)?.hint}</p>
      <p className="hint">{t('Elle joue aussi quand tu ouvres un jeu, que tu reviens au hub, que tu reprends ou que tu fermes le jeu.')}</p>
    </>
  )
}
