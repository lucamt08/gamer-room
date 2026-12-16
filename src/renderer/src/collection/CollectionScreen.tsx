// Écran « Collection » (Menu → Collection) : un espace à part, sans lampe à lave, avec un meuble à plusieurs
// étages où sont posés TOUS les jeux : ceux de Gamer Room (boîtes PC) et ceux joués sur PlayStation (boîtes PS4 /
// PS5, lus sur le compte du joueur : Paramètres → Général → Compte PlayStation).
// On choisit une boîte (souris, flèches, manette), on la sort de l'étagère pour l'inspecter (clic, Entrée, A) :
// elle vient au premier plan, et sa fiche s'affiche à droite (heures par plateforme, trophées…).
// Navigation : voir le gestionnaire `actionRef` plus bas (App.tsx lui passe toutes les actions).
// L'étagère en 3D est dans CollectionScene.ts ; la liste des boîtes vient de buildCollection.ts.

import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import type { CollectionPlatform, Game, PsnSnapshot, PsnStatus, PsnTrophy } from '@shared/types'
import type { NavAction } from '../input/actions'
import ControlHints from '../components/ControlHints'
import { buildCollection, formatMinutes, type CollectionItem } from './buildCollection'
import { CollectionScene } from './CollectionScene'
import { PLATFORM_NAMES } from './caseStyles'
import './collection.css'

type Filter = 'all' | CollectionPlatform

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Tout' },
  { id: 'pc', label: 'PC' },
  { id: 'ps4', label: 'PS4' },
  { id: 'ps5', label: 'PS5' }
]

/** Durée du fondu de fermeture (ms), comme .collection-closing dans collection.css. */
const CLOSE_MS = 240

const TROPHY_NAMES = { platinum: 'Platine', gold: 'Or', silver: 'Argent', bronze: 'Bronze' } as const

interface Props {
  /** Les jeux de Gamer Room. */
  games: Game[]
  onClose: () => void
  /** « Ouvrir les paramètres » (pour relier le compte PlayStation). */
  onOpenSettings: () => void
  /** Reçoit les actions du clavier et de la manette (App.tsx). */
  actionRef: MutableRefObject<((action: NavAction) => boolean) | null>
}

/** « 3 mars 2026 » */
function dateText(iso: string | null): string {
  return iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '—'
}

export default function CollectionScreen({ games, onClose, onOpenSettings, actionRef }: Props) {
  const [snapshot, setSnapshot] = useState<PsnSnapshot | null>(null)
  const [status, setStatus] = useState<PsnStatus | null>(null)
  const [filter, setFilter] = useState<Filter>('all')
  const [selected, setSelected] = useState(0)
  const [inspecting, setInspecting] = useState(false)
  const [closing, setClosing] = useState(false)
  // Trophées du jeu inspecté : null = pas encore lus (ou illisibles), 'loading' = en cours
  const [trophies, setTrophies] = useState<PsnTrophy[] | null | 'loading'>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<CollectionScene | null>(null)

  // La copie des jeux PlayStation, relue quand elle change (mise à jour, jaquette trouvée)
  useEffect(() => {
    const load = (): void => void window.api.psnSnapshot().then(setSnapshot)
    load()
    void window.api.psnStatus().then(setStatus)
    return window.api.onPsnChanged((next) => {
      setStatus(next)
      load()
    })
  }, [])

  const all = useMemo(() => buildCollection(games, snapshot?.games ?? []), [games, snapshot])
  const items = useMemo(() => (filter === 'all' ? all : all.filter((i) => i.platforms.includes(filter))), [all, filter])
  const item: CollectionItem | undefined = items[selected]

  // Ouverture / fermeture : l'étagère 3D vit tant que l'écran est ouvert
  const close = (): void => {
    if (closing) return
    setClosing(true)
    setTimeout(onClose, CLOSE_MS)
  }
  const handlers = useRef({ hover: (_i: number) => {}, click: (_i: number) => {}, outside: () => {} })
  useEffect(() => {
    const scene = new CollectionScene(stageRef.current!, {
      onHover: (i) => i !== null && handlers.current.hover(i),
      onClick: (i) => handlers.current.click(i),
      onClickOutside: () => handlers.current.outside()
    })
    sceneRef.current = scene
    return () => {
      scene.dispose()
      sceneRef.current = null
    }
  }, [])
  handlers.current = {
    hover: (i) => !inspecting && setSelected(i),
    click: (i) => {
      setSelected(i)
      setInspecting(true)
    },
    outside: () => setInspecting(false)
  }

  // Nouvelle liste (filtre, jaquette arrivée…) : on reste sur le même jeu s'il y est encore
  const selectedKey = useRef<string | null>(null)
  selectedKey.current = item?.key ?? selectedKey.current
  useEffect(() => {
    sceneRef.current?.setItems(items)
    const same = items.findIndex((i) => i.key === selectedKey.current)
    if (same >= 0) setSelected(same)
    else {
      setSelected((s) => Math.max(0, Math.min(s, items.length - 1)))
      setInspecting(false)
    }
  }, [items])
  useEffect(() => sceneRef.current?.setSelected(selected), [selected, items])
  useEffect(() => sceneRef.current?.inspect(inspecting ? selected : -1), [inspecting]) // eslint-disable-line react-hooks/exhaustive-deps
  /** Change de filtre (la boîte inspectée est d'abord rangée). */
  const changeFilter = (next: Filter): void => {
    setInspecting(false)
    setFilter(next)
  }

  // Trophées du jeu inspecté (le plus joué de ses exemplaires PlayStation qui en ont)
  const trophyEntry = inspecting ? item?.entries.find((e) => e.psn?.trophies)?.psn : undefined
  useEffect(() => {
    setTrophies(null)
    const summary = trophyEntry?.trophies
    if (!summary) return
    let alive = true
    setTrophies('loading')
    void window.api
      .psnTrophies(summary.npCommunicationId, summary.npServiceName)
      .then((list) => alive && setTrophies(list))
      .catch(() => alive && setTrophies(null))
    return () => {
      alive = false
    }
  }, [trophyEntry?.titleId]) // eslint-disable-line react-hooks/exhaustive-deps

  // Clavier et manette
  actionRef.current = (action: NavAction): boolean => {
    if (closing) return true
    if (inspecting) {
      if (action === 'back' || action === 'confirm') setInspecting(false)
      else if (action === 'left') sceneRef.current?.turn(-1)
      else if (action === 'right') sceneRef.current?.turn(1)
      return true
    }
    const last = items.length - 1
    const cols = sceneRef.current?.columns ?? 1
    switch (action) {
      case 'left':
        setSelected((s) => Math.max(0, s - 1))
        break
      case 'right':
        setSelected((s) => Math.min(last, s + 1))
        break
      case 'up':
        setSelected((s) => (s - cols >= 0 ? s - cols : s))
        break
      case 'down':
        setSelected((s) => (s + cols <= last ? s + cols : Math.floor(s / cols) < Math.floor(last / cols) ? last : s))
        break
      case 'confirm':
        if (item) setInspecting(true)
        break
      case 'back':
        close()
        break
      case 'prevLibrary':
      case 'nextLibrary': {
        const index = FILTERS.findIndex((f) => f.id === filter)
        const next = (index + (action === 'nextLibrary' ? 1 : FILTERS.length - 1)) % FILTERS.length
        changeFilter(FILTERS[next].id)
        break
      }
    }
    return true
  }
  useEffect(() => () => void (actionRef.current = null), [actionRef])

  const count = (platform: CollectionPlatform): number => all.filter((i) => i.platforms.includes(platform)).length

  return (
    <div className={`collection-screen${closing ? ' collection-closing' : ''}${inspecting ? ' collection-inspecting' : ''}`}>
      <div className="collection-stage" ref={stageRef} />

      <header className="collection-header">
        <div>
          <h2>Collection</h2>
          <p className="collection-counts">
            {all.length} jeu{all.length > 1 ? 'x' : ''} · {count('pc')} PC · {count('ps4')} PS4 · {count('ps5')} PS5
            {snapshot?.onlineId ? ` · ${snapshot.onlineId}` : ''}
            {snapshot?.trophyLevel ? ` · niveau de trophées ${snapshot.trophyLevel}` : ''}
          </p>
        </div>
        <div className="tabs collection-filters" role="tablist">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              tabIndex={-1}
              aria-selected={filter === f.id}
              className={`tab${filter === f.id ? ' tab-active' : ''}`}
              onClick={() => changeFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <span className="spacer" />
        {!snapshot?.updatedAt && status && !status.refreshing && (
          <div className="collection-banner glass">
            Ajoute tes jeux PS4 et PS5 : colle ton code PlayStation dans Paramètres → Général.
            <button type="button" className="btn" tabIndex={-1} onClick={onOpenSettings}>
              Ouvrir les paramètres
            </button>
          </div>
        )}
        {status?.refreshing && <div className="collection-banner glass">Mise à jour de tes jeux PlayStation…</div>}
        <button type="button" className="btn btn-ghost" tabIndex={-1} onClick={close} aria-label="Fermer la Collection">
          ✕
        </button>
      </header>

      {items.length === 0 && <p className="collection-empty">Aucun jeu ici.</p>}

      {!inspecting && item && (
        <div className="collection-caption">
          <strong>{item.name}</strong>
          <span>
            {item.platforms.map((p) => PLATFORM_NAMES[p]).join(' · ')} · {formatMinutes(item.minutes)}
          </span>
        </div>
      )}

      {inspecting && item && <CollectionDetails item={item} trophies={trophies} connected={!!status?.connected} />}

      <ControlHints
        hints={
          inspecting
            ? [
                { pad: 'dpad-h', label: 'Tourner', keys: ['← →', 'glisser'] },
                { pad: 'face-right', label: 'Ranger', keys: ['Échap', 'clic à côté'] }
              ]
            : [
                { pad: 'dpad', label: 'Choisir', keys: ['flèches'] },
                { pad: 'face-down', label: 'Inspecter', keys: ['Entrée', 'clic'] },
                { pad: 'lb-rb', label: 'Filtre', keys: ['Tab'] },
                { pad: 'face-right', label: 'Fermer', keys: ['Échap'] }
              ]
        }
      />
    </div>
  )
}

/** La fiche du jeu inspecté, à droite. */
function CollectionDetails({
  item,
  trophies,
  connected
}: {
  item: CollectionItem
  trophies: PsnTrophy[] | null | 'loading'
  connected: boolean
}) {
  const summary = item.entries.find((e) => e.psn?.trophies)?.psn?.trophies ?? null
  const total = (c: { platinum: number; gold: number; silver: number; bronze: number }): number =>
    c.platinum + c.gold + c.silver + c.bronze
  // Trophées qu'il manque pour le platine (sans compter le platine lui-même)
  const missingForPlatinum =
    summary && summary.defined.platinum > 0 && summary.earned.platinum === 0
      ? total(summary.defined) - summary.defined.platinum - (total(summary.earned) - summary.earned.platinum)
      : null
  const list = Array.isArray(trophies) ? trophies : []
  const rarest = list
    .filter((t) => t.earned && t.rarity !== null)
    .sort((a, b) => (a.rarity ?? 100) - (b.rarity ?? 100))
    .slice(0, 3)
  const platinum = list.find((t) => t.type === 'platinum')

  return (
    <aside className="collection-details glass">
      <h2>{item.name}</h2>
      <div className="collection-chips">
        {item.entries.map((e, i) => (
          <span key={i} className={`collection-chip chip-${e.platform}`}>
            {PLATFORM_NAMES[e.platform]}
            {e.platform === 'pc' ? ` · ${e.origin}` : ''}
          </span>
        ))}
      </div>

      <div className="collection-big">
        <span className="collection-big-value">{formatMinutes(item.minutes)}</span>
        <span className="collection-big-label">de jeu{item.entries.length > 1 ? ' en tout' : ''}</span>
      </div>

      <table className="collection-table">
        <tbody>
          {item.entries.map((e, i) => (
            <tr key={i}>
              <th>{e.platform === 'pc' ? `PC (${e.origin})` : PLATFORM_NAMES[e.platform]}</th>
              <td>
                {formatMinutes(e.minutes)}
                {e.playCount ? ` · ${e.playCount} session${e.playCount > 1 ? 's' : ''}` : ''}
                {e.playCount && e.minutes ? ` · ~${formatMinutes(Math.round(e.minutes / e.playCount))} par session` : ''}
                <br />
                <span className="hint">
                  {e.firstPlayed ? `Première partie : ${dateText(e.firstPlayed)} · ` : ''}
                  Dernière : {dateText(e.lastPlayed)}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {summary && (
        <section className="collection-trophies">
          <h3 className="form-section">Trophées</h3>
          <div className="collection-progress">
            <div style={{ width: `${summary.progress}%` }} />
          </div>
          <p>
            {summary.progress} % ·{' '}
            {(['platinum', 'gold', 'silver', 'bronze'] as const)
              .filter((k) => summary.defined[k] > 0)
              .map((k) => `${TROPHY_NAMES[k]} ${summary.earned[k]}/${summary.defined[k]}`)
              .join(' · ')}
          </p>
          {platinum?.earned && <p className="success">Platine obtenu le {dateText(platinum.earnedAt)} 🏆</p>}
          {missingForPlatinum !== null && missingForPlatinum > 0 && (
            <p>
              Encore {missingForPlatinum} trophée{missingForPlatinum > 1 ? 's' : ''} pour le platine
            </p>
          )}
          {trophies === 'loading' && <p className="hint">Lecture des trophées…</p>}
          {rarest.length > 0 && (
            <>
              <h4>Tes trophées les plus rares</h4>
              <ul className="collection-rare">
                {rarest.map((t, i) => (
                  <li key={i}>
                    <strong>{t.name}</strong> <span className="hint">— {t.rarity} % des joueurs</span>
                    <br />
                    <span className="hint">{t.detail}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {trophies === null && !connected && (
            <p className="hint">Le détail des trophées demande une connexion PlayStation à jour (Paramètres → Général).</p>
          )}
        </section>
      )}
    </aside>
  )
}
