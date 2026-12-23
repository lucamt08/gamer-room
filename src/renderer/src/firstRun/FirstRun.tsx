// Le premier démarrage de Gamer Room : quelques écrans juste après l'installation, posés sur le vrai fond animé du
// hub (maquette choisie par Isaac : maquettes/premier-demarrage ; doc : docs/fonctionnalites/premier-demarrage.md).
//   accueil → Compte → Ton PC → Magasins → Jeux → Style → Amis → « C'est prêt » → le hub
// Il s'ouvre tout seul tant que le réglage firstRunDone est faux (un joueur qui avait déjà Gamer Room ne le voit
// pas, main/settings.ts) ; Paramètres › Général permet de le revoir.
// L'écran où l'on en est est noté (firstRunStep) : Gamer Room redémarre après une connexion à un compte qui a une
// autre identité d'amis (main/account/), et le premier démarrage reprend où il en était.
//
// Ici : la barre des étapes, le passage d'un écran à l'autre, la manette et le clavier (App.tsx envoie tout ici
// tant qu'il est ouvert). Chaque écran est dans son fichier.
import { useEffect, useRef, useState, type MutableRefObject, type ReactElement } from 'react'
import type { Game, Settings } from '@shared/types'
import { t } from '@shared/i18n'
import type { NavAction } from '../input/actions'
import { focusElement, handleModalNav } from '../input/focusNav'
import ControlHints from '../components/ControlHints'
import { FIRST_RUN_STEPS, SCREENS, screenOf, type FirstRunScreen } from './steps'
import WelcomeScreen from './WelcomeScreen'
import AccountStep from './AccountStep'
import PcStep from './PcStep'
import StoresStep from './StoresStep'
import GamesStep from './GamesStep'
import StyleStep from './StyleStep'
import FriendsStep from './FriendsStep'
import ReadyScreen from './ReadyScreen'
import './firstRun.css'

/** Ce que chaque écran reçoit. */
export interface StepProps {
  /** Passe à l'écran suivant. */
  next: () => void
  /** L'écran qui vient après (noté avant un redémarrage). */
  nextScreen: FirstRunScreen
  /** B / Échap : l'écran peut d'abord reculer d'un cran chez lui (renvoie true s'il l'a fait). */
  backRef: MutableRefObject<(() => boolean) | null>
  /** Le focus sur le premier élément marqué data-autofocus (sinon le premier bouton), après l'affichage. */
  focusFirst: () => void
  settings: Settings
  /** Enregistre un morceau des réglages et l'applique tout de suite au hub (couleurs, fond animé…). */
  save: (patch: Partial<Settings>) => Promise<void>
  /** Des jeux viennent d'être ajoutés (étape Jeux) : le hub les montre et cherche leurs jaquettes. */
  onGamesAdded: (games: Game[]) => void
}

interface Props {
  /** Les boutons de la manette et les touches, envoyés par App.tsx. */
  actionRef: MutableRefObject<((action: NavAction) => boolean) | null>
  /** Réglages enregistrés : App.tsx les applique (palette, fond animé…). */
  onSettings: (settings: Settings) => void
  /** « Entrer dans Gamer Room » : le premier démarrage est fini. */
  onDone: () => void
  /** Jeux ajoutés à l'étape Jeux (App.tsx les ajoute à l'étagère et cherche leurs jaquettes). */
  onGamesAdded: (games: Game[]) => void
}

const CHECK = (
  <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
    <path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

export default function FirstRun({ actionRef, onSettings, onDone, onGamesAdded }: Props): ReactElement | null {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [screen, setScreen] = useState<FirstRunScreen>('welcome')
  /** Sens du dernier passage (l'écran suivant arrive de la droite, le précédent de la gauche). */
  const [direction, setDirection] = useState<1 | -1>(1)
  const [leaving, setLeaving] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const backRef = useRef<(() => boolean) | null>(null)

  useEffect(() => {
    void window.api.getSettings().then((loaded) => {
      setSettings(loaded)
      setScreen(screenOf(loaded.firstRunStep))
    })
  }, [])

  const index = SCREENS.indexOf(screen)
  const nextScreen = SCREENS[index + 1] ?? 'ready'

  const go = (to: FirstRunScreen, dir: 1 | -1): void => {
    backRef.current = null
    setDirection(dir)
    setScreen(to)
    void window.api.saveSettings({ firstRunStep: to === 'welcome' ? '' : to })
  }
  const next = (): void => go(nextScreen, 1)
  const back = (): void => {
    if (backRef.current?.()) return
    if (index > 0) go(SCREENS[index - 1], -1)
  }

  const save = async (patch: Partial<Settings>): Promise<void> => {
    const saved = await window.api.saveSettings(patch)
    setSettings(saved)
    onSettings(saved)
  }

  /** « Entrer dans Gamer Room » : l'écran s'efface en fondu, puis le hub fait son entrée. */
  const finish = async (): Promise<void> => {
    if (leaving) return
    setLeaving(true)
    const saved = await window.api.saveSettings({ firstRunDone: true, firstRunStep: '' })
    window.setTimeout(() => {
      onSettings(saved)
      onDone()
    }, 420)
  }

  /**
   * Le focus sur le premier élément de l'écran (data-autofocus d'abord), une fois dessiné. Un écran qui attend une
   * réponse du main (l'étape Compte lit l'état du compte) n'a encore rien : on réessaie à l'image suivante, 1 s au plus.
   */
  const focusFirst = (): void => {
    let tries = 60
    const attempt = (): void => {
      const page = rootRef.current?.querySelector<HTMLElement>('.fr-page')
      const el =
        page?.querySelector<HTMLElement>('[data-autofocus]') ??
        page?.querySelector<HTMLElement>('button, input, [tabindex="0"]') ??
        null
      if (el) focusElement(el)
      else if (--tries > 0) requestAnimationFrame(attempt)
    }
    requestAnimationFrame(attempt)
  }

  useEffect(() => {
    if (settings) focusFirst()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, settings === null])

  // Les boutons de la manette et les touches (App.tsx) : B recule, le reste se déplace dans l'écran
  useEffect(() => {
    actionRef.current = (action) => {
      if (leaving) return true
      if (action !== 'back') return handleModalNav(rootRef.current, action)
      back()
      return true
    }
    return () => {
      actionRef.current = null
    }
  })

  if (!settings) return null

  const props: StepProps = { next, nextScreen, backRef, focusFirst, settings, save, onGamesAdded }
  const stepIndex = FIRST_RUN_STEPS.findIndex((s) => s.id === screen)

  return (
    <div className={`first-run${leaving ? ' is-leaving' : ''}`} ref={rootRef}>
      {screen !== 'welcome' && (
        <ol className="fr-rail" aria-label={t('Étapes')}>
          {FIRST_RUN_STEPS.map((step, i) => {
            const done = screen === 'ready' || i < stepIndex
            return (
              <li key={step.id} className={`fr-rail-step${i === stepIndex ? ' is-current' : ''}${done ? ' is-done' : ''}`}>
                <span className="fr-rail-dot">{done ? CHECK : i + 1}</span>
                <span className="fr-rail-label">{step.label}</span>
              </li>
            )
          })}
        </ol>
      )}

      {/* (une clé par écran : le nouvel écran arrive avec son animation, l'ancien part tout de suite) */}
      <div key={screen} className={`fr-page fr-page-${screen} fr-from-${direction > 0 ? 'right' : 'left'}`}>
        {stepIndex >= 0 && (
          <p className="fr-kicker">
            {t('Étape {numero} sur {total}', { numero: stepIndex + 1, total: FIRST_RUN_STEPS.length })}
          </p>
        )}
        {screen === 'welcome' && <WelcomeScreen {...props} />}
        {screen === 'account' && <AccountStep {...props} />}
        {screen === 'pc' && <PcStep {...props} />}
        {screen === 'stores' && <StoresStep {...props} />}
        {screen === 'games' && <GamesStep {...props} />}
        {screen === 'style' && <StyleStep {...props} />}
        {screen === 'friends' && <FriendsStep {...props} />}
        {screen === 'ready' && <ReadyScreen {...props} finish={() => void finish()} />}
      </div>

      {screen !== 'welcome' && (
        <ControlHints
          className="fr-hints"
          hints={[
            { label: t('Choisir'), pad: 'dpad', keys: ['↑↓←→'] },
            { label: t('Valider'), pad: 'face-down', keys: [t('Entrée')] },
            { label: t('Retour'), pad: 'face-right', keys: [t('Échap')] }
          ]}
        />
      )}
    </div>
  )
}
