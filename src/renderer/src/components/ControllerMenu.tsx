// Fenêtre « Mes manettes » : la manette branchée, dessinée (le bon modèle : PS5, PS4, Xbox, Switch Pro), ses
// boutons qui s'allument quand on appuie dessus, et ce que fait chaque bouton dans Gamer Room (qu'on peut changer).
//
//  - Plusieurs manettes branchées : un onglet par manette (LB / RB à la manette, comme dans les Paramètres).
//    Seulement les manettes que Gamer Room écoute (usablePads : les « standard » s'il y en a) : certains
//    récepteurs de clavier sans fil (Keychron Link…) se disent aussi « manette ».
//  - Le vrai modèle (« GameSir G7 Pro »…) vient de Windows (main : windowManager.listGameControllers), relu
//    toutes les 2 s ; le lien entre une manette de l'interface et un appareil Windows : controllers/identify.ts.
//  - Les touches changées sont rangées par famille de manette dans les réglages (`padRemap`) et prises tout de
//    suite par toutes les fenêtres (input/padRemap.ts). Seulement DANS Gamer Room : dans les jeux, rien ne change.
//  - « Valider » et « Retour » doivent toujours rester sur au moins un bouton (sinon plus moyen de s'en servir).

import { forwardRef, useEffect, useRef, useState } from 'react'
import type { ControllerDevice, PadRemap } from '@shared/types'
import { locale, t } from '@shared/i18n'
import Modal from './Modal'
import PadGlyph, { type PadGlyphName } from './PadGlyph'
import ControllerArt from '../controllers/ControllerArt'
import { BUTTON_COUNT, FAMILY_LABEL, buttonName, hasButton, type ControllerFamily } from '../controllers/controllerFamily'
import { describeControllers, type ConnectedController } from '../controllers/identify'
import { usablePads } from '../input/useGamepad'
import { changeSettings } from '../settingsStore'
import {
  ASSIGNABLE_ACTIONS,
  DEFAULT_BUTTON_ACTIONS,
  GUIDE_BUTTON,
  REQUIRED_ACTIONS,
  actionFor,
  getPadRemap,
  usePadRemapVersion
} from '../input/padRemap'
import './controllerMenu.css'

interface Props {
  onClose: () => void
}

/** Les appareils Windows sont relus toutes les… (ms) : une manette branchée pendant que la fenêtre est ouverte. */
const DEVICES_REFRESH = 2000

/** Ce qu'on montre de la manette à chaque image (seulement redessiné quand ça change). */
interface Live {
  controllers: ConnectedController[]
  pressed: Set<number>
  values: number[]
  axes: number[]
}

/** Les boutons rangés par familles, dans l'ordre de la liste. */
const GROUPS: { label: string; buttons: number[] }[] = [
  { get label() { return t('Boutons de façade') }, buttons: [0, 1, 2, 3] },
  { get label() { return t('Croix directionnelle') }, buttons: [12, 13, 14, 15] },
  { get label() { return t('Boutons du dessus et gâchettes') }, buttons: [4, 5, 6, 7] },
  { get label() { return t('Sticks (clic)') }, buttons: [10, 11] },
  { get label() { return t('Petits boutons') }, buttons: [8, 9, 17] }
]

/** L'icône (PadGlyph) de chaque bouton dans la liste. */
const BUTTON_ICON: Partial<Record<number, PadGlyphName>> = {
  0: 'face-down', 1: 'face-right', 2: 'face-left', 3: 'face-up',
  4: 'lb', 5: 'rb', 6: 'lt', 7: 'rt', 8: 'view', 9: 'menu', 10: 'stick-left-click', 11: 'stick-right',
  12: 'dpad-up', 13: 'dpad-down', 14: 'dpad-left', 15: 'dpad-right'
}

/** Sous le titre « Croix directionnelle », « Croix directionnelle : haut » devient « Haut ». */
function shortName(name: string): string {
  // (ce qui suit les deux-points, dans toutes les langues : « D-pad: up » → « Up »)
  const short = name.replace(/^.*[:：]\s*/, '')
  return short.charAt(0).toLocaleUpperCase(locale()) + short.slice(1)
}

const EMPTY_LIVE: Live = { controllers: [], pressed: new Set(), values: [], axes: [] }

const ControllerMenu = forwardRef<HTMLDivElement, Props>(function ControllerMenu({ onClose }, ref) {
  usePadRemapVersion() // (redessinée quand les touches changent)
  const [devices, setDevices] = useState<ControllerDevice[]>([])
  const [live, setLive] = useState<Live>(EMPTY_LIVE)
  const [selected, setSelected] = useState(0)
  const [focusedButton, setFocusedButton] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const devicesRef = useRef(devices)
  devicesRef.current = devices
  const selectedRef = useRef(selected)
  selectedRef.current = selected

  // Les appareils Windows (vrai modèle), relus régulièrement
  useEffect(() => {
    let alive = true
    const refresh = (): void => {
      void window.api.listControllers().then((list) => alive && setDevices(list))
    }
    refresh()
    const timer = setInterval(refresh, DEVICES_REFRESH)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [])

  // À chaque image : les manettes branchées, et les boutons / sticks de celle qu'on regarde
  useEffect(() => {
    let frame = 0
    let last = ''
    const loop = (): void => {
      frame = requestAnimationFrame(loop)
      const controllers = describeControllers(usablePads(), devicesRef.current)
      const shown = controllers[Math.min(selectedRef.current, controllers.length - 1)]
      const values = shown ? shown.pad.buttons.map((b) => Math.round(b.value * 20) / 20) : []
      const axes = shown ? shown.pad.axes.map((a) => Math.round(a * 20) / 20) : []
      const signature = JSON.stringify([controllers.map((c) => [c.key, c.name, c.connection]), values, axes])
      if (signature === last) return
      last = signature
      const pressed = new Set<number>()
      shown?.pad.buttons.forEach((b, i) => b.pressed && pressed.add(i))
      setLive({ controllers, pressed, values, axes })
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [])

  const controllers = live.controllers
  const index = Math.min(selected, Math.max(0, controllers.length - 1))
  const current = controllers[index] ?? null
  const family: ControllerFamily = current?.family ?? 'xbox'

  /** Donne `action` au bouton `button` de cette famille, puis enregistre (refusé s'il ne resterait plus de « Valider »…). */
  const assign = (button: number, action: string): void => {
    const remap: PadRemap = { ...getPadRemap() }
    const familyMap = { ...(remap[family] ?? {}) }
    if (action === (DEFAULT_BUTTON_ACTIONS[button] ?? 'none')) delete familyMap[String(button)]
    else familyMap[String(button)] = action
    // Vérification : « Valider » et « Retour » restent sur au moins un bouton
    const actionOf = (b: number): string => familyMap[String(b)] ?? DEFAULT_BUTTON_ACTIONS[b] ?? 'none'
    for (const required of REQUIRED_ACTIONS) {
      if (!Array.from({ length: BUTTON_COUNT }, (_, b) => b).some((b) => b !== GUIDE_BUTTON && actionOf(b) === required)) {
        const label = ASSIGNABLE_ACTIONS.find((a) => a.action === required)?.label ?? required
        setMessage(t("« {label} » doit rester sur au moins un bouton : donne-le d'abord à un autre bouton.", { label }))
        return
      }
    }
    setMessage('')
    if (Object.keys(familyMap).length > 0) remap[family] = familyMap
    else delete remap[family]
    changeSettings({ padRemap: remap }, 'now')
  }

  /** Remet tous les boutons de cette famille comme à l'origine. */
  const reset = (): void => {
    const remap: PadRemap = { ...getPadRemap() }
    delete remap[family]
    setMessage('')
    changeSettings({ padRemap: remap }, 'now')
  }

  const changed = Object.keys(getPadRemap()[family] ?? {}).length > 0
  /** Une ligne de la liste : l'icône du bouton, son nom sur CETTE manette, et ce qu'il fait (à changer). */
  const row = (button: number): React.JSX.Element | null => {
    if (!hasButton(family, button)) return null
    const action = actionFor(family, button) ?? 'none'
    const moved = action !== (DEFAULT_BUTTON_ACTIONS[button] ?? 'none')
    const glyph = BUTTON_ICON[button]
    return (
      <label
        key={button}
        role="listitem"
        className={`cm-row${live.pressed.has(button) ? ' cm-row-pressed' : ''}${moved ? ' cm-row-changed' : ''}${focusedButton === button ? ' cm-row-focus' : ''}`}
      >
        <span className="cm-icon">{glyph && <PadGlyph name={glyph} size={22} raw />}</span>
        <span className="cm-button-name">{shortName(buttonName(family, button))}</span>
        <select
          value={action}
          onFocus={() => setFocusedButton(button)}
          onBlur={() => setFocusedButton((f) => (f === button ? null : f))}
          onChange={(e) => assign(button, e.target.value)}
        >
          {ASSIGNABLE_ACTIONS.map((a) => (
            <option key={a.action} value={a.action}>
              {a.label}
            </option>
          ))}
        </select>
      </label>
    )
  }

  return (
    <Modal title={t('Mes manettes')} onClose={onClose} ref={ref} className="controller-modal">
      {controllers.length > 1 && (
        <div className="tabs" role="tablist">
          {controllers.map((controller, i) => (
            <button
              key={controller.key}
              type="button"
              role="tab"
              aria-selected={i === index}
              className={`tab${i === index ? ' tab-active' : ''}`}
              onClick={() => setSelected(i)}
            >
              {controller.name || FAMILY_LABEL[controller.family]}
            </button>
          ))}
        </div>
      )}

      <div className={`cm-layout${current ? '' : ' cm-layout-empty'}`}>
        {/* La scène : la manette sur un socle éclairé, son nom dessous */}
        <div className="cm-stage">
          <div className="cm-spot" aria-hidden="true" />
          <div className="cm-art">
            <ControllerArt
              family={family}
              pressed={live.pressed}
              values={live.values}
              axes={live.axes}
              focus={focusedButton}
            />
          </div>
          <div className="cm-floor" aria-hidden="true" />
          {current ? (
            <div className="cm-model">
              <strong>{current.name || FAMILY_LABEL[family]}</strong>
              <div className="cm-badges">
                <span className="cm-badge">{current.name ? FAMILY_LABEL[family] : t('Modèle exact inconnu')}</span>
                {current.connection && (
                  <span className="cm-badge cm-badge-live">
                    <span className="cm-dot" /> {current.connection}
                  </span>
                )}
              </div>
              <p className="cm-try">{t("Appuie sur un bouton : il s'allume sur le dessin.")}</p>
            </div>
          ) : (
            <p className="cm-empty">
              {t('Aucune manette branchée. Allume ta manette (ou branche-la), puis appuie sur un de ses boutons : elle apparaîtra ici.')}
            </p>
          )}
        </div>

        {current && (
          <div className="cm-side">
            <p className="cm-list-title">{t('Ce que fait chaque bouton dans Gamer Room')}</p>
            <div className="cm-list" role="list">
              {GROUPS.map((group, index) => (
                <section key={index} className="cm-group">
                  <h3>{group.label}</h3>
                  {group.buttons.map(row)}
                </section>
              ))}
              <section className="cm-group">
                <h3>{t('Bouton central')}</h3>
                <div className="cm-row cm-row-fixed" role="listitem">
                  <span className="cm-icon">
                    <PadGlyph name="guide" size={22} raw />
                  </span>
                  <span className="cm-button-name">{buttonName(family, GUIDE_BUTTON)}</span>
                  <span className="cm-fixed">{t('Ouvre Gamer Room ; maintenu : le menu sur le côté')}</span>
                </div>
              </section>
            </div>
            {message && <p className="error">{message}</p>}
            <div className="cm-actions">
              <button type="button" className="btn" disabled={!changed} onClick={reset}>
                {t("Remettre les touches d'origine")}
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="hint cm-note">
        {t("Les touches changées valent partout dans Gamer Room (accueil, fenêtres, clavier virtuel, menu en jeu), pour toutes les manettes de cette famille. Dans les jeux, ta manette garde ses boutons normaux. Une manette n'apparaît pas ? Appuie sur un de ses boutons : Windows ne la montre qu'à partir de là.")}
      </p>
    </Modal>
  )
})

export default ControllerMenu
