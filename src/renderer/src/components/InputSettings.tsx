// Rubriques « Clavier / Souris » et « Manette » des Paramètres (SettingsPanel.tsx), une ligne par réglage :
//  - Clavier / Souris : la molette (vitesse, accélération), le glisser à la souris ;
//  - Manette : « Mes manettes » (la manette dessinée, ses touches), le défilement, le clavier virtuel au gyroscope,
//    le bouton Xbox / PS.
// Tout s'enregistre tout seul.
import SettingSlider from './SettingSlider'
import { SettingsSwitch, type SettingsContext, type SettingsItem } from './settingsItems'
import { WHEEL_LEVELS } from '../input/useWheelScroll'
import { locale, t } from '@shared/i18n'

/** « 5 / 9 », ou « Moyen » pour la valeur du milieu. */
const level = (value: number): string => (value === 5 ? t('Moyen') : `${value} / 9`)

/** Les lignes de la rubrique Clavier / Souris. */
export function mouseItems({ settings, update }: SettingsContext): SettingsItem[] {
  const wheel = WHEEL_LEVELS[settings.wheelLevel - 1]?.name ?? ''
  return [
    {
      kind: 'page',
      id: 'wheel',
      label: t('Molette'),
      value: settings.wheelAcceleration ? t('{wheel} · accélère', { wheel }) : wheel,
      render: () => (
        <>
          <SettingSlider
            label={t('Vitesse de la molette')}
            min={1}
            max={5}
            value={settings.wheelLevel}
            onChange={(wheelLevel) => update({ wheelLevel })}
            valueText={wheel}
            hint={t("Chaque cran compte toujours pareil. Moyen = la vitesse d'origine.")}
          />
          <SettingsSwitch
            label={t('Accélérer quand je tourne la molette vite')}
            hint={t('Pratique avec une molette libre.')}
            on={settings.wheelAcceleration}
            onChange={(wheelAcceleration) => update({ wheelAcceleration })}
          />
        </>
      )
    },
    {
      kind: 'page',
      id: 'drag',
      label: t('Glisser à la souris'),
      value: settings.dragScroll ? t('Oui · sensibilité {dragSensitivity} / 5', { dragSensitivity: settings.dragSensitivity }) : t('Non'),
      render: () => (
        <>
          <SettingsSwitch
            label={t('Faire défiler les jaquettes en cliquant-glissant')}
            hint={t('Vers la gauche ou la droite.')}
            on={settings.dragScroll}
            onChange={(dragScroll) => update({ dragScroll })}
          />
          <SettingSlider
            label={t('Sensibilité du glisser')}
            min={1}
            max={5}
            value={settings.dragSensitivity}
            onChange={(dragSensitivity) => update({ dragSensitivity })}
            valueText={`${settings.dragSensitivity} / 5`}
            disabled={!settings.dragScroll}
          />
        </>
      )
    }
  ]
}

/** Les lignes de la rubrique Manette. `onOpenControllers` : ouvre la fenêtre de la manette dessinée. */
export function gamepadItems({ settings, update }: SettingsContext, onOpenControllers?: () => void): SettingsItem[] {
  const items: SettingsItem[] = []
  if (onOpenControllers) {
    items.push({ kind: 'action', id: 'controllers', label: t('Mes manettes'), value: t('Voir ma manette, changer ses touches'), run: onOpenControllers })
  }
  items.push(
    {
      kind: 'page',
      id: 'scroll',
      label: t('Défilement'),
      value: settings.gamepadAcceleration ? t('{level} · accélère', { level: level(settings.gamepadSpeed) }) : level(settings.gamepadSpeed),
      render: () => (
        <>
          <SettingSlider
            label={t('Vitesse de défilement')}
            min={1}
            max={9}
            value={settings.gamepadSpeed}
            onChange={(gamepadSpeed) => update({ gamepadSpeed })}
            valueText={level(settings.gamepadSpeed)}
            hint={t('Quand on maintient la croix ou le stick. 5 = moyen (5 jeux par seconde).')}
          />
          <SettingsSwitch
            label={t('Accélérer quand je maintiens la direction longtemps')}
            on={settings.gamepadAcceleration}
            onChange={(gamepadAcceleration) => update({ gamepadAcceleration })}
          />
        </>
      )
    },
    {
      kind: 'page',
      id: 'gyro',
      label: t('Clavier virtuel'),
      value: settings.gyroKeyboard ? t('Gyroscope · {valeur}', { valeur: level(settings.gyroSensitivity).toLocaleLowerCase(locale()) }) : t('Croix et stick'),
      render: () => (
        <>
          <SettingsSwitch
            label={t('Viser les touches en bougeant la manette')}
            hint={t('Gyroscope des manettes PlayStation.')}
            on={settings.gyroKeyboard}
            onChange={(gyroKeyboard) => update({ gyroKeyboard })}
          />
          <SettingSlider
            label={t('Sensibilité du gyroscope')}
            min={1}
            max={9}
            value={settings.gyroSensitivity}
            onChange={(gyroSensitivity) => update({ gyroSensitivity })}
            valueText={level(settings.gyroSensitivity)}
            hint={t("5 = moyen : tourner la manette d'environ 30° traverse tout le clavier.")}
            disabled={!settings.gyroKeyboard}
          />
        </>
      )
    },
    {
      kind: 'page',
      id: 'guide',
      label: t('Bouton Xbox / PS'),
      value: !settings.guideButton ? t('Pas utilisé') : settings.guideButtonPriority ? t('Gamer Room en priorité') : t('Ouvre Gamer Room'),
      render: () => (
        <>
          <SettingsSwitch
            label={t('Ouvrir Gamer Room en plein écran')}
            hint={t('Et le maintenir appuyé en jeu pour le menu sur le côté.')}
            on={settings.guideButton}
            onChange={(guideButton) => update({ guideButton })}
          />
          <SettingsSwitch
            label={t('Priorité à Gamer Room')}
            hint={t("Ce bouton n'ouvre plus la Xbox Game Bar ni Steam.")}
            on={settings.guideButtonPriority}
            disabled={!settings.guideButton}
            onChange={(guideButtonPriority) => update({ guideButtonPriority })}
          />
          <p className="hint">
            {t('Gamer Room change pour toi les réglages de Windows et de Steam. Game Bar : effet au prochain démarrage du PC. Steam : effet dès que Steam a été fermé une fois. Éteins « Priorité à Gamer Room » pour tout remettre comme avant.')}
          </p>
        </>
      )
    }
  )
  return items
}
