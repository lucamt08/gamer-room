// Écran « Collection » (Menu → Collection) : un espace à part, sans lampe à lave, avec un meuble à plusieurs
// étages où sont posés TOUS les jeux : ceux de Gamer Room (boîtes PC) et ceux joués sur PlayStation (boîtes PS4 /
// PS5, lus sur le compte du joueur : Paramètres → Général → Compte PlayStation).
// À l'arrivée, les boîtes sont rangées comme des LIVRES (on voit leur tranche), un étage par catégorie : PS4, PS5, PC.
// Clic (Entrée, A) sur un livre : la catégorie s'ouvre, ses boîtes se tournent DE FACE, en grille qu'on fait défiler.
// Là, on choisit une boîte et on la sort pour l'inspecter (clic, Entrée, A) : elle vient au premier plan, et sa fiche
// s'affiche à droite (heures par plateforme, trophées…). Retour (B, Échap) : inspection → catégorie → livres → fermer.
// Navigation : voir le gestionnaire `actionRef` plus bas (App.tsx lui passe toutes les actions).
// L'étagère en 3D est dans CollectionScene.ts ; la liste des boîtes vient de buildCollection.ts.

import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import type { AgeRating, CollectionPlatform, Game, PsnSnapshot, PsnStatus, PsnTrophy } from '@shared/types'
import type { NavAction } from '../input/actions'
import ControlHints from '../components/ControlHints'
import CoverPicker from '../components/CoverPicker'
import { cleanPsnName } from '@shared/collection'
import { buildCollection, formatMinutes, type CollectionItem } from './buildCollection'
import { CollectionScene, type CollectionView } from './CollectionScene'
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

/** Jeux dont on demande la classification d'âge en une fois (elle arrive par petits paquets). */
const RATINGS_PER_REQUEST = 20

/** Ordre des catégories (étages de livres), comme dans CollectionScene.ts. */
const CATEGORY_ORDER: CollectionPlatform[] = ['ps4', 'ps5', 'pc']

const TROPHY_NAMES = { platinum: 'Platine', gold: 'Or', silver: 'Argent', bronze: 'Bronze' } as const

interface Props {
  /** Les jeux de Gamer Room. */
  games: Game[]
  onClose: () => void
  /** Un jeu de la bibliothèque a changé (sa jaquette, choisie depuis la Collection). */
  onGameChanged: (game: Game) => void
  /** « Ouvrir les paramètres » (pour relier le compte PlayStation). */
  onOpenSettings: () => void
  /** Reçoit les actions du clavier et de la manette (App.tsx). */
  actionRef: MutableRefObject<((action: NavAction) => boolean) | null>
}

/** « 3 mars 2026 » */
function dateText(iso: string | null): string {
  return iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '—'
}

export default function CollectionScreen({ games, onClose, onGameChanged, onOpenSettings, actionRef }: Props) {
  const [snapshot, setSnapshot] = useState<PsnSnapshot | null>(null)
  const [status, setStatus] = useState<PsnStatus | null>(null)
  const [filter, setFilter] = useState<Filter>('all')
  const [selected, setSelected] = useState(0)
  /** Livres (toutes les catégories) ou une catégorie de face. */
  const [view, setView] = useState<CollectionView>('spines')
  const [category, setCategory] = useState<CollectionPlatform>('ps4')
  const [inspecting, setInspecting] = useState(false)
  const [closing, setClosing] = useState(false)
  // Trophées du jeu inspecté : null = pas encore lus (ou illisibles), 'loading' = en cours
  const [trophies, setTrophies] = useState<PsnTrophy[] | null | 'loading'>(null)
  /** La boîte inspectée est-elle ouverte (on voit le disque) ? */
  const [opened, setOpened] = useState(false)
  /** Fenêtre « Jaquette » ouverte (pour le jeu choisi) ? */
  const [pickingCover, setPickingCover] = useState(false)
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

  const built = useMemo(() => buildCollection(games, snapshot?.games ?? []), [games, snapshot])

  // Classification d'âge (PEGI…) de chaque jeu, lue sur Steam en arrière-plan, pour l'imprimer sur les boîtes
  const [ratings, setRatings] = useState<Record<string, AgeRating | null>>({})
  const askedRatings = useRef(new Set<string>())
  const ratingsRef = useRef(ratings)
  ratingsRef.current = ratings
  useEffect(() => {
    const wanted = built.filter((i) => !askedRatings.current.has(i.key))
    if (wanted.length === 0) return
    for (const i of wanted) askedRatings.current.add(i.key)
    let alive = true
    void (async () => {
      for (let start = 0; start < wanted.length && alive; start += RATINGS_PER_REQUEST) {
        const requests = wanted.slice(start, start + RATINGS_PER_REQUEST).map((i) => {
          const pcGame = i.entries.find((e) => e.pcGame)?.pcGame
          return { key: i.key, name: pcGame?.name ?? i.name, steamAppId: i.entries.find((e) => e.pcGame?.steamAppId)?.pcGame?.steamAppId ?? null }
        })
        const found = await window.api.collectionRatings(requests).catch(() => null)
        if (!alive) return
        if (found) setRatings((previous) => ({ ...previous, ...found }))
      }
    })()
    return () => {
      alive = false
      // (pas fini : on pourra redemander ces jeux)
      for (const i of wanted) if (!(i.key in ratingsRef.current)) askedRatings.current.delete(i.key)
    }
  }, [built])
  const all = useMemo(() => built.map((i) => (i.key in ratings ? { ...i, rating: ratings[i.key] } : i)), [built, ratings])
  const items = useMemo(() => {
    if (view === 'face') return all.filter((i) => i.box === category)
    // Livres : rangés par catégorie (le format de la boîte), puis par nom
    const shown = filter === 'all' ? all : all.filter((i) => i.platforms.includes(filter))
    return [...shown].sort((a, b) => CATEGORY_ORDER.indexOf(a.box) - CATEGORY_ORDER.indexOf(b.box))
  }, [all, filter, view, category])
  const item: CollectionItem | undefined = items[selected]

  // Ouverture / fermeture : l'étagère 3D vit tant que l'écran est ouvert
  const close = (): void => {
    if (closing) return
    setClosing(true)
    setTimeout(onClose, CLOSE_MS)
  }
  const handlers = useRef({ hover: (_i: number) => {}, click: (_i: number) => {}, inspected: () => {}, outside: () => {} })
  useEffect(() => {
    const scene = new CollectionScene(stageRef.current!, {
      onHover: (i) => i !== null && handlers.current.hover(i),
      onClick: (i) => handlers.current.click(i),
      onClickInspected: () => handlers.current.inspected(),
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
      if (view === 'spines') openCategory(i)
      else setInspecting(true)
    },
    inspected: () => toggleOpen(),
    outside: () => setInspecting(false)
  }
  /** Ouvre la catégorie d'un livre : ses boîtes se tournent de face (la même boîte reste choisie). */
  const openCategory = (index: number): void => {
    const chosen = items[index]
    if (!chosen) return
    selectedKey.current = chosen.key
    setCategory(chosen.box)
    setView('face')
  }
  /** Retour aux livres (la boîte choisie reste la même). */
  const backToSpines = (): void => {
    setInspecting(false)
    setView('spines')
  }
  /** Ouvre ou ferme la boîte inspectée. */
  const toggleOpen = (): void => {
    sceneRef.current?.setOpen(!opened)
    setOpened(!opened)
  }

  // Nouvelle liste (filtre, jaquette arrivée…) : on reste sur le même jeu s'il y est encore
  const selectedKey = useRef<string | null>(null)
  selectedKey.current = item?.key ?? selectedKey.current
  useEffect(() => {
    sceneRef.current?.setItems(items, view)
    const same = items.findIndex((i) => i.key === selectedKey.current)
    if (same >= 0) setSelected(same)
    else {
      setSelected((s) => Math.max(0, Math.min(s, items.length - 1)))
      setInspecting(false)
    }
  }, [items])
  useEffect(() => sceneRef.current?.setSelected(selected), [selected, items])
  useEffect(() => {
    sceneRef.current?.inspect(inspecting ? selected : -1) // (elle sort toujours fermée)
    setOpened(false)
  }, [inspecting]) // eslint-disable-line react-hooks/exhaustive-deps
  /**
   * Change de filtre (la boîte inspectée est d'abord rangée). Sur une catégorie ouverte : « Tout » revient aux
   * livres, une plateforme ouvre sa catégorie.
   */
  const changeFilter = (next: Filter): void => {
    setInspecting(false)
    setFilter(next)
    if (view === 'face') {
      if (next === 'all') setView('spines')
      else setCategory(next)
    }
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
    if (pickingCover) {
      // (la fenêtre « Jaquette » se manipule à la souris et au clavier ; B / Échap la ferme)
      if (action === 'back') setPickingCover(false)
      return action === 'back'
    }
    if (action === 'cover') {
      if (item) setPickingCover(true)
      return true
    }
    if (inspecting) {
      if (action === 'back') setInspecting(false)
      else if (action === 'confirm') toggleOpen()
      else if (action === 'left') sceneRef.current?.turn(-1)
      else if (action === 'right') sceneRef.current?.turn(1)
      return true
    }
    const last = items.length - 1
    switch (action) {
      case 'left':
        setSelected((s) => Math.max(0, s - 1))
        break
      case 'right':
        setSelected((s) => Math.min(last, s + 1))
        break
      case 'up':
      case 'down':
        setSelected((s) => sceneRef.current?.neighbor(s, action) ?? s)
        break
      case 'confirm':
        if (!item) break
        if (view === 'spines') openCategory(selected)
        else setInspecting(true)
        break
      case 'back':
        if (view === 'face') backToSpines()
        else close()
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
          <h2>{view === 'face' ? `Collection · ${PLATFORM_NAMES[category]}` : 'Collection'}</h2>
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
              aria-selected={view === 'face' ? f.id === category : filter === f.id}
              className={`tab${(view === 'face' ? f.id === category : filter === f.id) ? ' tab-active' : ''}`}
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
        {view === 'face' && (
          <button type="button" className="btn btn-ghost" tabIndex={-1} onClick={backToSpines}>
            ← Étagère
          </button>
        )}
        {item && (
          <button type="button" className="btn btn-ghost" tabIndex={-1} onClick={() => setPickingCover(true)}>
            Changer la jaquette
          </button>
        )}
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

      {pickingCover && item && <CollectionCoverPicker item={item} onClose={() => setPickingCover(false)} onGameChanged={onGameChanged} />}

      <ControlHints
        hints={
          inspecting
            ? [
                { pad: 'face-down', label: opened ? 'Fermer la boîte' : 'Ouvrir la boîte', keys: ['Entrée', 'clic'] },
                { pad: 'dpad-h', label: 'Tourner', keys: ['← →', 'glisser'] },
                { pad: 'face-left', label: 'Jaquette', keys: ['C'] },
                { pad: 'face-right', label: 'Ranger', keys: ['Échap', 'clic à côté'] }
              ]
            : view === 'face'
              ? [
                  { pad: 'dpad', label: 'Choisir', keys: ['flèches'] },
                  { pad: 'face-down', label: 'Inspecter', keys: ['Entrée', 'clic'] },
                  { pad: 'face-left', label: 'Jaquette', keys: ['C'] },
                  { pad: 'lb-rb', label: 'Catégorie', keys: ['Tab'] },
                  { pad: 'face-right', label: 'Étagère', keys: ['Échap'] }
                ]
              : [
                  { pad: 'dpad', label: 'Choisir', keys: ['flèches'] },
                  { pad: 'face-down', label: 'Voir de face', keys: ['Entrée', 'clic'] },
                  { pad: 'face-left', label: 'Jaquette', keys: ['C'] },
                  { pad: 'lb-rb', label: 'Filtre', keys: ['Tab'] },
                  { pad: 'face-right', label: 'Fermer', keys: ['Échap'] }
                ]
        }
      />
    </div>
  )
}

/**
 * Changer la jaquette d'un jeu de la Collection (la fenêtre « Jaquette » du hub, SteamGridDB). On change celle de son
 * exemplaire le PLUS joué, celui dont la boîte prend le format (buildCollection.ts) : c'est elle qu'on verra ensuite.
 *  - jeu de la bibliothèque : sa jaquette change aussi dans le hub (c'est le même jeu) ;
 *  - jeu PlayStation : elle est écrite dans la copie des jeux PlayStation (main/psn/psnGames.ts).
 */
function CollectionCoverPicker({ item, onClose, onGameChanged }: { item: CollectionItem; onClose: () => void; onGameChanged: (game: Game) => void }) {
  const main = item.entries[0]
  if (main?.pcGame) {
    return (
      <CoverPicker
        game={main.pcGame}
        onClose={onClose}
        onApplied={(game) => {
          if (game) onGameChanged(game)
          onClose()
        }}
      />
    )
  }
  const psn = main?.psn
  if (!psn) return null
  return (
    <CoverPicker
      game={{ id: psn.titleId, name: cleanPsnName(psn.name) }}
      onClose={onClose}
      onApplied={onClose}
      onPickGrid={(grid) => window.api.psnSetCover(psn.titleId, grid.url)}
    />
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
