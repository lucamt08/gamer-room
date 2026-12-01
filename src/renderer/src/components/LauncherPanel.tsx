// Panneau « fenêtre dans Gamer Room » : la VRAIE fenêtre d'un autre programme (Steam, Epic…, une question
// pendant un lancement) est montrée au milieu de ce panneau. Affiché par le hub (App.tsx) ou par l'écran de
// chargement (CurtainApp.tsx) : toujours le même rendu, partout.
//
// Le cadre du milieu (.launcher-slot) est une place vide : le main y pose la fenêtre de l'autre programme
// (voir main/launcherEmbed.ts). On lui envoie donc la position et la taille de ce cadre dès qu'elles changent.
// Gamer Room ne voit pas ce qui est tapé dans la fenêtre (mot de passe…) : c'est celle de l'autre programme.
//
// Fenêtre « traduite » (phases 'reading' et 'translated', voir main/windowReader.ts) : la vraie fenêtre reste
// cachée ; le panneau affiche ce qui y est écrit et ses boutons, en gros. La croix (ou les flèches) choisit, A
// (ou Entrée) valide : Gamer Room appuie sur ce bouton dans la vraie fenêtre. « Afficher la fenêtre » montre la
// vraie fenêtre à la place. Les parents (App.tsx, CurtainApp.tsx) passent leurs actions par launcherPanelAction.
import { useEffect, useRef, useState } from 'react'
import type { LauncherPanelState, PanelPadState, TranslatedItem } from '@shared/types'
import type { NavAction } from '../input/actions'

/** Ce que fait le panneau d'une action du clavier / de la manette (voir launcherPanelAction) */
let navHandler: ((action: NavAction) => boolean) | null = null

/**
 * Les parents donnent d'abord leurs actions au panneau (fenêtre traduite : la croix choisit un bouton, A
 * valide). Renvoie true si l'action a servi.
 */
export function launcherPanelAction(action: NavAction): boolean {
  return navHandler?.(action) ?? false
}

/** Durée du fondu de fermeture (ms), comme .launcher-panel.closing dans styles.css */
const CLOSE_FADE_MS = 220

/**
 * L'état du panneau, envoyé par le processus principal. Fermé : il reste affiché le temps d'un fondu
 * (`closing`), au lieu de disparaître d'un coup en laissant voir un cadre vide.
 */
export function useLauncherPanel(): { state: LauncherPanelState; closing: boolean } | null {
  const [panel, setPanel] = useState<{ state: LauncherPanelState; closing: boolean } | null>(null)
  useEffect(
    () =>
      window.api.onLauncherPanel((state) => {
        if (state.open) setPanel({ state, closing: false })
        else setPanel((previous) => (previous ? { ...previous, closing: true } : null))
      }),
    []
  )
  const closing = panel?.closing ?? false
  useEffect(() => {
    if (!closing) return
    const timer = setTimeout(() => setPanel((p) => (p?.closing ? null : p)), CLOSE_FADE_MS)
    return () => clearTimeout(timer)
  }, [closing])
  return panel
}

interface Props {
  state: LauncherPanelState
  /** En train de se fermer (fondu) */
  closing?: boolean
}

export default function LauncherPanel({ state, closing = false }: Props) {
  const slotRef = useRef<HTMLDivElement>(null)
  // La manette dans le panneau (aide + boutons de la fenêtre), envoyée par main/panelGamepad.ts
  const [pad, setPad] = useState<PanelPadState | null>(null)
  useEffect(() => window.api.onLauncherPanelPad(setPad), [])

  // Taille du cadre : celle de la fenêtre (pixels réels → pixels CSS), sans dépasser l'écran
  const ratio = window.devicePixelRatio || 1
  const width = state.width ? state.width / ratio : 960
  const height = state.height ? state.height / ratio : 600

  // Envoie la place du cadre au main (à l'ouverture, quand la fenêtre change de taille, quand le cadre bouge)
  useEffect(() => {
    const slot = slotRef.current
    if (!slot || closing) return
    const send = (): void => {
      const r = slot.getBoundingClientRect()
      window.api.setLauncherPanelSlot({ x: r.left, y: r.top, width: r.width, height: r.height })
    }
    send()
    const observer = new ResizeObserver(send)
    observer.observe(slot)
    window.addEventListener('resize', send)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', send)
    }
  }, [state.phase, width, height, closing])

  const translatedView = state.phase === 'reading' || state.phase === 'translated'

  return (
    <div className={`launcher-panel${closing ? ' closing' : ''}`}>
      <header className="launcher-panel-header">
        <div>
          <h2>{state.title}</h2>
          <p className="hint">
            {translatedView
              ? `Gamer Room a lu la fenêtre de ${state.store} pour toi : choisis, il appuie à ta place.`
              : `C'est la vraie fenêtre de ${state.store} : ce que tu y tapes (identifiant, mot de passe) va directement à ${state.store}, Gamer Room ne le voit pas.`}
          </p>
        </div>
        <div className="launcher-panel-actions">
          {state.canDetach && (
            <button className="btn" onClick={() => window.api.closeLauncherPanel(true)} title="Afficher la fenêtre normalement, en dehors de Gamer Room">
              Ouvrir à part
            </button>
          )}
          {state.canClose && (
            <button className="btn" onClick={() => window.api.closeLauncherPanel()}>
              Fermer <kbd>Échap</kbd>/<kbd>B</kbd>
            </button>
          )}
        </div>
      </header>

      <div className="launcher-panel-stage">
        {translatedView ? (
          <TranslatedWindow state={state} closing={closing} />
        ) : (
          <div
            ref={slotRef}
            className="launcher-slot"
            style={{ width: `min(${width}px, 94vw)`, height: `min(${height}px, calc(100vh - 210px))` }}
          >
            {/* Visible seulement tant que la fenêtre n'est pas posée par-dessus */}
            {state.phase === 'waiting' && !closing && (
              <div className="launcher-slot-waiting">
                <div className="loading-bar">
                  <div className="loading-bar-fill" />
                </div>
                <p className="hint">Ouverture de {state.store}…</p>
              </div>
            )}
          </div>
        )}
      </div>

      <PadFooter pad={closing || translatedView ? null : pad} />
    </div>
  )
}

type Control = Extract<TranslatedItem, { kind: 'action' | 'choice' | 'checkbox' }>

/**
 * La fenêtre traduite, dans l'ordre de la vraie fenêtre : ses textes (le premier en titre), ses cases à cocher,
 * ses choix (le disque…) et ses actions (« Installer » en avant), puis « Afficher la fenêtre » (la vraie).
 * Pendant la lecture ('reading') : « Lecture de la fenêtre… ».
 */
function TranslatedWindow({ state, closing }: { state: LauncherPanelState; closing: boolean }) {
  const items = state.phase === 'translated' ? (state.items ?? []) : []
  const controls = items.filter((i): i is Control => i.kind !== 'text')
  // Le choix : un des éléments cliquables (sa place dans `controls`), ou `controls.length` = « Afficher la fenêtre »
  const [selected, setSelected] = useState(0)
  // Nouvelle fenêtre (autres libellés) : on se place sur l'action principale (« Installer »). Une case cochée ou un
  // disque choisi ne change pas les libellés : le choix reste où il est.
  const labels = controls.map((c) => c.label).join('\n')
  useEffect(() => {
    const primary = controls.findIndex((c) => c.kind === 'action' && c.on)
    const firstAction = controls.findIndex((c) => c.kind === 'action')
    setSelected(primary >= 0 ? primary : Math.max(0, firstAction))
  }, [labels]) // (seulement quand les libellés changent, voir plus haut)

  const choose = (position: number): void => {
    const control = controls[position]
    if (!control) void window.api.showLauncherPanelWindow()
    else void window.api.chooseLauncherPanelButton(control.index)
  }

  // Croix / flèches : élément précédent ou suivant ; A / Entrée : valider
  useEffect(() => {
    if (closing) return
    const count = controls.length + 1
    navHandler = (action) => {
      if (state.phase !== 'translated') return action !== 'back' // (pendant la lecture : on attend)
      if (action === 'left' || action === 'up') setSelected((i) => (i - 1 + count) % count)
      else if (action === 'right' || action === 'down') setSelected((i) => (i + 1) % count)
      else if (action === 'confirm') {
        if (state.pending === undefined) choose(selected) // (un appui à la fois : on attend l'effet du précédent)
      }
      else return false
      return true
    }
    return () => {
      navHandler = null
    }
  })

  if (state.phase === 'reading') {
    return (
      <div className="translated-card">
        <div className="loading-bar">
          <div className="loading-bar-fill" />
        </div>
        <p className="hint">Lecture de la fenêtre de {state.store}…</p>
      </div>
    )
  }

  // Les éléments à la suite du même genre vont ensemble (les cases d'un côté, les actions sur une rangée…)
  const groups: { kind: TranslatedItem['kind']; items: TranslatedItem[] }[] = []
  for (const item of items) {
    const last = groups[groups.length - 1]
    if (last && last.kind === item.kind && item.kind !== 'text') last.items.push(item)
    else groups.push({ kind: item.kind, items: [item] })
  }
  const firstText = items.find((i) => i.kind === 'text')
  const props = (control: Control): { className: string; onClick: () => void; onMouseEnter: () => void } => {
    const position = controls.indexOf(control)
    return {
      className:
        `translated-${control.kind}${control.on ? ' on' : ''}${position === selected ? ' selected' : ''}` +
        (control.index === state.pending ? ' pending' : ''),
      onClick: () => choose(position),
      onMouseEnter: () => setSelected(position)
    }
  }

  return (
    <div className="translated-card">
      {groups.map((group, g) => {
        if (group.kind === 'text') {
          const item = group.items[0] as Extract<TranslatedItem, { kind: 'text' }>
          return item === firstText ? (
            <h3 key={g} className="translated-title">{item.text}</h3>
          ) : (
            <p key={g} className="translated-text">{item.text}</p>
          )
        }
        return (
          <div key={g} className={`translated-group translated-${group.kind}s`}>
            {(group.items as Control[]).map((control) => (
              <button key={`${control.index}-${control.label}`} {...props(control)}>
                {control.kind === 'checkbox' && <span className="translated-box">{control.on ? '✓' : ''}</span>}
                {control.kind === 'choice' && <span className="translated-radio" />}
                <span className="translated-label">{control.label}</span>
                {controls.indexOf(control) === selected && <kbd>A</kbd>}
              </button>
            ))}
          </div>
        )
      })}
      <footer className="translated-footer">
        <button
          className={`translated-show${selected === controls.length ? ' selected' : ''}`}
          onClick={() => choose(controls.length)}
          onMouseEnter={() => setSelected(controls.length)}
        >
          Afficher la fenêtre de {state.store}
        </button>
        <p className="launcher-pad-help">
          <span className="active">
            <kbd>✚</kbd> Choisir · <kbd>A</kbd> Valider
          </span>
          {state.canClose && (
            <span>
              <kbd>B</kbd> Fermer
            </span>
          )}
        </p>
      </footer>
    </div>
  )
}

/**
 * Sous la fenêtre : les boutons lus dans la fenêtre (gros, façon console : la croix en choisit un, A appuie,
 * ou un clic) et l'aide de la manette (voir main/panelGamepad.ts). Rien sans manette branchée (sauf les
 * boutons, qui marchent aussi à la souris).
 */
function PadFooter({ pad }: { pad: PanelPadState | null }) {
  if (!pad) return <footer className="launcher-pad" />
  const choosing = pad.connected && pad.mode === 'buttons'
  return (
    <footer className="launcher-pad">
      {pad.buttons.length > 0 && (
        <div className="launcher-pad-buttons">
          {pad.buttons.map((name, index) => (
            <button
              key={`${index}-${name}`}
              className={`launcher-pad-button${choosing && index === pad.selected ? ' selected' : ''}`}
              onClick={() => window.api.pressLauncherPanelButton(index)}
            >
              {name}
              {choosing && index === pad.selected && <kbd>A</kbd>}
            </button>
          ))}
        </div>
      )}
      {pad.connected && (
        <p className="launcher-pad-help">
          <span className={pad.mode === 'mouse' ? 'active' : ''}>
            {/* A ne clique qu'après avoir visé (voir main/panelGamepad.ts) */}
            <kbd>Stick&nbsp;G</kbd> {pad.aimed ? 'Curseur' : 'Viser d’abord'} · <kbd>A</kbd> Cliquer
          </span>
          <span className={choosing ? 'active' : ''}>
            <kbd>✚</kbd> {pad.buttons.length > 0 ? 'Choisir un bouton' : 'Aller aux boutons'}
          </span>
          <span>
            <kbd>X</kbd> Clic droit · <kbd>Stick&nbsp;D</kbd> Défiler
          </span>
          <span>
            <kbd>B</kbd> {pad.canClose ? 'Fermer' : 'Annuler'}
          </span>
        </p>
      )}
    </footer>
  )
}
