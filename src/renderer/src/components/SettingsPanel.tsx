// Fenêtre « Paramètres », rangée comme les réglages d'une console :
//  - à gauche, les rubriques : Général, Comptes, Apparence, Clavier / Souris, Manette, Bibliothèques, Sauvegardes,
//    Langue ;
//  - à droite, les réglages de la rubrique, une LIGNE chacun avec sa valeur actuelle (GeneralSettings.tsx,
//    AppearanceSettings.tsx, InputSettings.tsx, LibrarySettings.tsx, saves/SavesSettings.tsx) ; une ligne s'ouvre sur
//    sa petite page.
//    (Comptes : les services de musique, AccountsSettings.tsx, posés tels quels.)
// À la manette (et aux flèches) : haut / bas choisit la rubrique (elle s'affiche tout de suite), droite ou A entre
// dedans, A ouvre une ligne, B revient d'un cran (page → liste → rubriques → fermer), LB / RB changent de rubrique.
// Pas de bouton « Enregistrer » : chaque changement s'applique et s'enregistre tout seul (un champ de texte : quand on
// arrête d'écrire). Seul le style du hub attend qu'on ferme la fenêtre : le hub se recharge alors dans l'autre DA.
// La fenêtre garde la même taille quoi qu'on ouvre dedans (le contenu défile).
import { forwardRef, useEffect, useRef, useState, type MutableRefObject } from 'react'
import type { FwsStatus, Settings } from '@shared/types'
import { t } from '@shared/i18n'
import type { NavAction } from '../input/actions'
import Modal from './Modal'
import ControlHints from './ControlHints'
import LanguageSettings, { LanguageLabel } from './LanguageSettings'
import LibrarySettings from './LibrarySettings'
import AccountsSettings from './AccountsSettings'
import { appearanceItems } from './AppearanceSettings'
import { generalItems } from './GeneralSettings'
import { gamepadItems, mouseItems } from './InputSettings'
import { savesItems, useSavesSettings } from './saves/SavesSettings'
import { SettingsAction, SettingsRow, SettingsSwitch, type SettingsContext, type SettingsItem } from './settingsItems'
import { noteSaved } from '../settingsStore'
import { lookOf, previewLook } from '../theme/look'
import { focusElement, handleModalNav, moveFocus } from '../input/focusNav'
import { cleanError } from '../utils'
import './settingsPanel.css'

interface Props {
  onClose: () => void
  /** Après chaque enregistrement : le hub applique les nouveaux réglages (App.tsx, applySettings). */
  onSaved: (settings: Settings) => void
  /** Rubrique ouverte au départ (tuiles « Paramètres » de l'accueil) : on arrive alors directement dans sa liste. */
  initialTab?: SettingsTab
  /** Ligne « Mes manettes » de la rubrique Manette : ouvre la fenêtre de la manette dessinée (ControllerMenu.tsx). */
  onOpenControllers?: () => void
  /** Les boutons de la manette passent d'abord par cette fenêtre (App.tsx / AppConsole.tsx) : rubriques, pages, retour. */
  actionRef?: MutableRefObject<((action: NavAction) => boolean) | null>
}

export type SettingsTab = 'general' | 'accounts' | 'appearance' | 'mouse' | 'gamepad' | 'libraries' | 'saves' | 'language'

const SECTIONS: { id: SettingsTab; label: string }[] = [
  { id: 'general', get label() { return t('Général') } },
  { id: 'accounts', get label() { return t('Comptes') } },
  { id: 'appearance', get label() { return t('Apparence') } },
  { id: 'mouse', get label() { return t('Clavier / Souris') } },
  { id: 'gamepad', get label() { return t('Manette') } },
  { id: 'libraries', get label() { return t('Bibliothèques') } },
  { id: 'saves', get label() { return t('Sauvegardes') } },
  // (tout en bas, avec un globe et le mot « Language » : trouvable sans rien lire d'autre, LanguageSettings.tsx)
  { id: 'language', get label() { return t('Langue') } }
]

/** Attente avant d'enregistrer (ms) : plusieurs crans de jauge d'affilée = un seul enregistrement. */
const SAVE_DELAY_MS = 250
/** Champ de texte : on enregistre quand on arrête d'écrire (ms). */
const TYPING_DELAY_MS = 900
/** « Enregistré » reste affiché (ms). */
const SAVED_SHOWN_MS = 1600

/** Où mettre le focus après le prochain affichage. */
type FocusTarget = { kind: 'nav' } | { kind: 'content' } | { kind: 'page' } | { kind: 'row'; id: string }

const SettingsPanel = forwardRef<HTMLDivElement, Props>(function SettingsPanel(
  { onClose, onSaved, initialTab, onOpenControllers, actionRef },
  ref
) {
  const [settings, setSettings] = useState<Settings | null>(null)
  /** État de Flawless Widescreen, lu AVANT d'ouvrir la fenêtre : tout son contenu est là dès la première image. */
  const [fws, setFws] = useState<FwsStatus | null>(null)
  const [version, setVersion] = useState('')
  const [tab, setTab] = useState<SettingsTab>(initialTab ?? 'general')
  /** La page ouverte (une ligne de la rubrique), ou null : la liste. */
  const [page, setPage] = useState<string | null>(null)
  /** Sens de la dernière animation : on entre dans une page (« in ») ou on en revient (« out »). */
  const [motion, setMotion] = useState<'in' | 'out'>('in')
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null)
  /** Rubrique Sauvegardes : le dossier des copies (et les jeux copiés), la liste de Ludusavi. */
  const savesData = useSavesSettings(tab === 'saves')

  const settingsRef = useRef(settings)
  settingsRef.current = settings
  const tabRef = useRef(tab)
  tabRef.current = tab
  const pageRef = useRef(page)
  pageRef.current = page
  const onSavedRef = useRef(onSaved)
  onSavedRef.current = onSaved
  const boxRef = useRef<HTMLDivElement | null>(null)
  /** Style du hub à l'ouverture : s'il a changé à la fermeture, le hub se recharge (voir main.tsx). */
  const savedStyle = useRef<Settings['homeStyle'] | null>(null)
  /** Changements pas encore envoyés au processus principal, et l'attente avant de les envoyer. */
  const pending = useRef<Partial<Settings>>({})
  const saveTimer = useRef(0)
  const statusTimer = useRef(0)
  const focusNext = useRef<FocusTarget | null>(null)
  /** La dernière ligne ouverte de chaque rubrique : on y revient en rentrant dans la rubrique. */
  const lastRow = useRef<Partial<Record<SettingsTab, string>>>({})

  /** Envoie les changements en attente (le hub les applique ensuite). */
  const flush = useRef(async (): Promise<void> => {
    const patch = pending.current
    pending.current = {}
    if (Object.keys(patch).length === 0) return
    try {
      const saved = await window.api.saveSettings(patch)
      noteSaved(saved)
      onSavedRef.current(saved)
      window.clearTimeout(statusTimer.current)
      setStatus({ text: t('✓ Enregistré') })
      statusTimer.current = window.setTimeout(() => setStatus(null), SAVED_SHOWN_MS)
    } catch (e) {
      window.clearTimeout(statusTimer.current)
      setStatus({ text: cleanError(e), error: true })
    }
  }).current

  useEffect(() => {
    // (les deux lectures ensemble : la fenêtre ne s'ouvre qu'une fois complète, sinon elle changeait de taille)
    void Promise.all([window.api.getSettings(), window.api.fwsStatus().catch(() => null)]).then(([loaded, flawless]) => {
      savedStyle.current = loaded.homeStyle
      setFws(flawless)
      // Arrivée depuis une tuile (« Apparence »…) : directement dans la liste de la rubrique ; sinon sur les rubriques
      focusNext.current = initialTab ? { kind: 'content' } : { kind: 'nav' }
      setSettings(loaded)
    })
    window.api.getVersion().then(setVersion)
    // Fermeture : ce qui attendait est enregistré, et le hub change de DA si le style a changé
    return () => {
      window.clearTimeout(saveTimer.current)
      window.clearTimeout(statusTimer.current)
      const style = settingsRef.current?.homeStyle
      const styleChanged = !!savedStyle.current && !!style && style !== savedStyle.current
      void flush().finally(() => {
        if (styleChanged) window.location.reload()
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Le fond de la DA affichée change tout de suite, pour le voir en vrai (comme la palette). Seulement si la DA
  // choisie dans la fenêtre est celle qui est à l'écran : une autre DA attend la fermeture (rechargement du hub).
  const background = settings ? lookOf(settings) : null
  useEffect(() => {
    if (!background || !savedStyle.current) return
    previewLook(background.style === savedStyle.current ? background : null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [background?.style, background?.background])

  // Le focus demandé (ouverture, page ouverte ou refermée…), une fois le nouveau contenu affiché.
  // (useEffect et pas useLayoutEffect : à l'ouverture, il passe APRÈS celui de Modal.tsx, qui choisit le 1er bouton)
  useEffect(() => {
    const target = focusNext.current
    const box = boxRef.current
    if (!target || !box) return
    focusNext.current = null
    const nav = box.querySelector<HTMLElement>(`.settings-nav [data-tab="${tabRef.current}"]`)
    const content = box.querySelector<HTMLElement>('.settings-content')
    let el: HTMLElement | null = null
    if (target.kind === 'nav') el = nav
    else if (target.kind === 'row') el = content?.querySelector<HTMLElement>(`[data-row="${target.id}"]`) ?? null
    else if (target.kind === 'page') {
      // Dans une page : le choix actuel, sinon le premier réglage (pas le bouton « retour »), sinon la première ligne
      // d'une liste à lire (tabindex 0 : les jeux copiés de Sauvegardes), pour que la manette la fasse défiler
      el =
        content?.querySelector<HTMLElement>('[aria-checked="true"]:not([role="switch"])') ??
        content?.querySelector<HTMLElement>('.settings-page-body :is(button, input, select, a[href], [tabindex="0"]):not([disabled])') ??
        null
    } else {
      const remembered = lastRow.current[tabRef.current]
      el =
        (remembered ? content?.querySelector<HTMLElement>(`[data-row="${remembered}"]`) : null) ??
        content?.querySelector<HTMLElement>(':is(button, input, select, a[href]):not([disabled])') ??
        null
    }
    if (el) focusElement(el)
  })

  // Les boutons de la manette (et les flèches) : d'abord ici (App.tsx). false = pas pour nous (B sur les rubriques :
  // la fenêtre se ferme).
  useEffect(() => {
    if (!actionRef) return
    actionRef.current = navAction
    return () => {
      if (actionRef.current === navAction) actionRef.current = null
    }
  })

  if (!settings) return null

  const update: SettingsContext['update'] = (patch, mode) => {
    setSettings((current) => (current ? { ...current, ...patch } : current))
    if (mode === 'local') return
    pending.current = { ...pending.current, ...patch }
    window.clearTimeout(saveTimer.current)
    if (mode === 'now') return void flush()
    saveTimer.current = window.setTimeout(() => void flush(), mode === 'typing' ? TYPING_DELAY_MS : SAVE_DELAY_MS)
  }

  const ctx: SettingsContext = { settings, update }
  // Les lignes de la rubrique affichée (Comptes et Bibliothèques : leur contenu tel quel, sans pages)
  const itemsOf: Record<SettingsTab, () => SettingsItem[]> = {
    general: () => generalItems(ctx, { fws, version }),
    accounts: () => [{ kind: 'node', id: 'accounts', node: <AccountsSettings /> }],
    appearance: () => appearanceItems(ctx),
    mouse: () => mouseItems(ctx),
    gamepad: () => gamepadItems(ctx, onOpenControllers),
    libraries: () => [
      {
        kind: 'node',
        id: 'libraries',
        node: <LibrarySettings enabled={settings.libraries} onChange={(libraries) => update({ libraries })} />
      }
    ],
    saves: () => savesItems(ctx, savesData),
    language: () => [
      {
        kind: 'node',
        id: 'language',
        node: <LanguageSettings choice={settings.language} onChange={(language) => update({ language }, 'now')} />
      }
    ]
  }
  const items = itemsOf[tab]()
  const openPage = items.find((item): item is Extract<SettingsItem, { kind: 'page' }> => item.kind === 'page' && item.id === page)
  const section = SECTIONS.find((s) => s.id === tab)!

  /** Affiche une rubrique (sa liste). */
  function showTab(id: SettingsTab, focus: FocusTarget | null): void {
    setTab(id)
    setPage(null)
    setMotion('in')
    focusNext.current = focus
  }

  function openRow(id: string): void {
    lastRow.current[tabRef.current] = id
    setPage(id)
    setMotion('in')
    focusNext.current = { kind: 'page' }
  }

  function closePage(): void {
    const id = pageRef.current
    setPage(null)
    setMotion('out')
    focusNext.current = id ? { kind: 'row', id } : { kind: 'content' }
  }

  /** Revient sur la rubrique, à gauche. */
  function focusNav(): void {
    const el = boxRef.current?.querySelector<HTMLElement>(`.settings-nav [data-tab="${tabRef.current}"]`)
    if (el) focusElement(el)
  }

  function navAction(action: NavAction): boolean {
    const box = boxRef.current
    const nav = box?.querySelector<HTMLElement>('.settings-nav')
    const content = box?.querySelector<HTMLElement>('.settings-content')
    if (!box || !nav || !content) return false
    const focused = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const inNav = !!focused && nav.contains(focused)
    const inContent = !!focused && content.contains(focused)

    // LB / RB : rubrique précédente / suivante (on reste dans la liste si on y était)
    if (action === 'prevLibrary' || action === 'nextLibrary') {
      const index = SECTIONS.findIndex((s) => s.id === tabRef.current)
      const next = SECTIONS[(index + (action === 'nextLibrary' ? 1 : -1) + SECTIONS.length) % SECTIONS.length]
      showTab(next.id, inContent ? { kind: 'content' } : { kind: 'nav' })
      return true
    }

    // B : un cran en arrière (page → liste → rubriques ; sur les rubriques, la fenêtre se ferme)
    if (action === 'back') {
      if (pageRef.current) {
        closePage()
        return true
      }
      if (inContent) {
        focusNav()
        return true
      }
      return false
    }

    const isMove = action === 'up' || action === 'down' || action === 'left' || action === 'right'

    // Rien de choisi dans les rubriques ni la liste (la croix de fermeture…)
    if (!inNav && !inContent) {
      if (action === 'confirm' && focused && box.contains(focused)) {
        focused.click()
        return true
      }
      if (isMove || action === 'confirm') {
        focusNav()
        return true
      }
      return false
    }

    // Sur les rubriques : haut / bas change de rubrique (affichée tout de suite), droite ou A entre dedans
    if (inNav) {
      if (action === 'up' || action === 'down') {
        const tabs = Array.from(nav.querySelectorAll<HTMLElement>('[data-tab]'))
        const next = tabs[tabs.indexOf(focused!) + (action === 'down' ? 1 : -1)]
        if (next) {
          focusElement(next)
          showTab(next.dataset.tab as SettingsTab, null)
        }
        return true
      }
      if (action === 'right' || action === 'confirm') {
        // (la dernière ligne ouverte de la rubrique, sinon la première)
        const remembered = lastRow.current[tabRef.current]
        const el =
          (remembered ? content.querySelector<HTMLElement>(`[data-row="${remembered}"]`) : null) ??
          content.querySelector<HTMLElement>(':is(button, input, select, a[href]):not([disabled])')
        if (el) focusElement(el)
        return true
      }
      return isMove
    }

    // Dans la liste ou une page : jauge et liste déroulante changent de valeur avec gauche / droite (focusNav.ts)
    if (
      (focused instanceof HTMLInputElement && focused.type === 'range' && (action === 'left' || action === 'right')) ||
      (focused instanceof HTMLSelectElement && (action === 'left' || action === 'right' || action === 'confirm'))
    ) {
      return handleModalNav(content, action)
    }
    if (isMove) {
      // Rien plus à gauche : on revient d'un cran (page → liste → rubriques), comme B
      if (!moveFocus(content, focused!, action, false) && action === 'left') {
        if (pageRef.current) closePage()
        else focusNav()
      }
      return true
    }
    if (action === 'confirm') return handleModalNav(content, 'confirm')
    return false
  }

  const setBox = (node: HTMLDivElement | null): void => {
    boxRef.current = node
    if (typeof ref === 'function') ref(node)
    else if (ref) ref.current = node
  }

  return (
    <Modal title={t('Paramètres')} onClose={onClose} ref={setBox} className="settings-modal">
      <div className="settings-layout">
        <div className="settings-nav" role="tablist" aria-orientation="vertical" aria-label={t('Rubriques des paramètres')}>
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              data-tab={s.id}
              aria-selected={tab === s.id}
              className={`settings-nav-item${tab === s.id ? ' is-current' : ''}`}
              onClick={() => showTab(s.id, null)}
            >
              {s.id === 'language' ? <LanguageLabel /> : s.label}
            </button>
          ))}
        </div>

        {/* (la clé change avec la rubrique et la page : le nouveau contenu arrive en glissant, du bon côté) */}
        <div className={`settings-content settings-motion-${motion}`} key={`${tab}/${openPage?.id ?? ''}`}>
          {openPage ? (
            <div className="settings-page">
              <button type="button" className="settings-back" onClick={closePage}>
                <span aria-hidden="true">‹</span> {section.label}
              </button>
              <h3 className="settings-page-title">{openPage.label}</h3>
              <div className="form settings-page-body">{openPage.render()}</div>
            </div>
          ) : (
            <div className="form settings-list">
              {items.map((item) => {
                switch (item.kind) {
                  case 'page':
                    return <SettingsRow key={item.id} id={item.id} label={item.label} value={item.value} onOpen={() => openRow(item.id)} />
                  case 'switch':
                    return <SettingsSwitch key={item.id} {...item} />
                  case 'action':
                    return <SettingsAction key={item.id} {...item} />
                  case 'heading':
                    return (
                      <h3 key={item.id} className="form-section">
                        {item.label}
                      </h3>
                    )
                  default:
                    return <div key={item.id}>{item.node}</div>
                }
              })}
            </div>
          )}
        </div>
      </div>

      <footer className="settings-footer">
        <span className={`settings-status${status?.error ? ' error' : ''}`} role="status">
          {status?.text ?? t('Chaque changement est enregistré tout de suite.')}
        </span>
        <ControlHints
          placement="inline"
          hints={[
            { pad: 'dpad', keys: ['↑↓←→'], label: t('Choisir') },
            { pad: 'face-down', keys: [t('Entrée')], label: t('Valider') },
            { pad: 'face-right', keys: [t('Échap')], label: t('Retour') },
            { pad: 'lb-rb', label: t('Rubrique') }
          ]}
        />
      </footer>
    </Modal>
  )
})

export default SettingsPanel
