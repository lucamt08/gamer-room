// Le RIDEAU pendant une animation de lancement choisie dans les Paramètres : les éléments que director.ts pose, image par
// image (la photo de la boîte, le logo, le trait…), et ce que le joueur lit pendant l'attente. Toujours dans la page, même
// quand elle ne sert pas : au moment de prendre la suite du hub, il ne reste qu'à la poser.
import { useEffect, useLayoutEffect, useState } from 'react'
import { t } from '@shared/i18n'
import ActionRow from '../../components/ActionRow'
import { ControlKey } from '../../components/ControlHints'
import PadGlyph from '../../components/PadGlyph'
import { useInputMode } from '../../input/inputMode'
import FilmLayer from '../FilmLayer'
import { curtainDirector, type CurtainShow } from './director'
import './curtain.css'

interface Props {
  show: CurtainShow
  onShow: (show: CurtainShow) => void
  /** Ce qui se passe (« Steam démarre le jeu… »). */
  text: string
  /** L'avancement d'une mise à jour (0 à 100). */
  percent: number | undefined
  /** Le lancement attend sûrement le joueur : « Afficher le launcher » est choisi. */
  asks: boolean
  /** Le bouton « Retour » de la manette annule. */
  backCancels: boolean
  /** Le magasin met le jeu à jour : annuler, c'est seulement revenir au hub. */
  updating: boolean
  /** Le jeu peut encore être annulé, le launcher peut être montré. */
  canCancel: boolean
  canShowLauncher: boolean
  /** La fenêtre d'un launcher est montrée par-dessus (LauncherPanel.tsx) : ces mots lui laissent la place. */
  covered: boolean
}

/** Temps d'attente avant de montrer les mots sous le texte (ms) : un jeu qui démarre vite n'en a pas besoin. */
const WORDS_AFTER = 1100
/** Le même texte, à un nombre près (« … 12 % », puis « … 13 % »). */
const sameWords = (a: string, b: string): boolean => a.replace(/\d+/g, '') === b.replace(/\d+/g, '')

export default function CurtainFilm({ show, onShow, text, percent, asks, backCancels, updating, canCancel, canShowLauncher, covered }: Props) {
  const [shown, setShown] = useState(text)
  const padUi = useInputMode() === 'pad'
  useLayoutEffect(() => curtainDirector.mount(onShow), [onShow])
  useEffect(() => {
    if (text !== shown) curtainDirector.changeText(() => setShown(text), sameWords(text, shown))
  }, [text, shown])
  useEffect(() => curtainDirector.setPercent(percent), [percent])
  useEffect(() => curtainDirector.setWords(asks ? 0 : WORDS_AFTER), [asks, show.waiting])

  return (
    <>
      {/* Tout au fond : la photo du jeu figé, sur laquelle il s'ouvre */}
      <div className="film-shot" data-film-part="shot" aria-hidden="true" />
      <FilmLayer />
      <div className="film film-boxes" data-film-part="box" aria-hidden="true" />
      <div className="film film-name" data-film-part="name" aria-hidden="true" />
      {/* (un attribut, pas une classe : celles de cet élément sont posées par director.ts) */}
      <div className="film film-status" data-film-part="status" data-covered={covered || undefined}>
        <p role="status" aria-live="polite">
          {show.waiting ? shown : ''}
        </p>
        <div className="film-ask" data-film-part="words">
          {canCancel && (
            <ActionRow active={asks && canShowLauncher ? 0 : null}>
              {canShowLauncher && (
                <button className={`action-word${asks ? ' is-focus' : ''}`} onClick={() => window.api.showLauncher()}>
                  {asks && <ControlKey pad="face-down" keyName={t('Entrée')} />}
                  {t('Afficher le launcher')}
                </button>
              )}
              <button className="action-word" onClick={() => window.api.killGame()}>
                {padUi && backCancels && <PadGlyph name="face-right" />}
                {updating ? t('Retour au hub') : t('Annuler')}
              </button>
            </ActionRow>
          )}
        </div>
      </div>
    </>
  )
}
