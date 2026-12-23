// Fenêtre « Gérer la bibliothèque » : supprimer plusieurs jeux d'un coup.
//
//  - Groupes « intelligents » en haut (Non installés, Sans jaquette, Doublons, par origine…) :
//    un clic coche tous les jeux du groupe, un 2e clic les décoche (voir shared/libraryGroups.ts) ;
//  - liste de TOUS les jeux (doublons cachés compris) avec cases à cocher et recherche par nom ;
//    Maj + clic sur une case coche (ou décoche) toute la plage depuis la case précédente ;
//  - « Choisir sur l'étagère » : mode sélection directement sur l'étagère 3D (voir App.tsx) ;
//  - « Supprimer » demande une confirmation avant de supprimer.
// Les jeux sont seulement retirés de Gamer Room : ils ne sont PAS désinstallés du PC.
import { forwardRef, useMemo, useRef, useState, type MouseEvent } from 'react'
import type { Game } from '@shared/types'
import { compareNames, t, tn } from '@shared/i18n'
import { formatPlaytime, totalPlaytimeSeconds } from '@shared/playtime'
import { gameKey, groupDuplicates, originLabel } from '@shared/duplicates'
import { buildLibraryGroups } from '@shared/libraryGroups'
import { useLanguage } from '../i18n/language'
import { rich } from '../i18n/rich'
import Modal from './Modal'
import { cleanError } from '../utils'

interface Props {
  /** Tous les jeux de la bibliothèque (y compris les doublons cachés de l'étagère). */
  games: Game[]
  /** Jeux déjà cochés à l'ouverture (ex. ceux choisis sur l'étagère). */
  initialChecked?: string[]
  onClose: () => void
  /** Appelé avec les identifiants des jeux supprimés. */
  onRemoved: (ids: string[]) => void
  /** Ferme la fenêtre et passe en mode sélection sur l'étagère. Absent = pas de bouton (accueil sans étagère). */
  onPickOnShelf?: () => void
}

/** Petit texte sous le nom : origine, installé ou non, temps de jeu, doublon. */
function details(game: Game, hiddenCopy: boolean): string {
  const playtime = formatPlaytime(totalPlaytimeSeconds(game))
  return [
    originLabel(game),
    game.installed === false && t('non installé'),
    playtime ? t('{playtime} de jeu', { playtime }) : t('jamais joué'),
    hiddenCopy && t('doublon caché')
  ]
    .filter(Boolean)
    .join(' · ')
}

const LibraryManager = forwardRef<HTMLDivElement, Props>(function LibraryManager(
  { games, initialChecked = [], onClose, onRemoved, onPickOnShelf },
  ref
) {
  const [checked, setChecked] = useState<Set<string>>(() => new Set(initialChecked))
  const [search, setSearch] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /** Dernière case cliquée (pour Maj + clic). */
  const lastClicked = useRef<number | null>(null)

  const lang = useLanguage()
  const groups = useMemo(() => buildLibraryGroups(games), [games, lang])
  // Exemplaires cachés de l'étagère (doublons), pour les signaler dans la liste
  const hiddenCopies = useMemo(() => new Set([...groupDuplicates(games).otherCopies.values()].flat().map((g) => g.id)), [games])

  // Liste triée par nom, filtrée par la recherche (sans tenir compte des majuscules ni des accents)
  const sorted = useMemo(() => [...games].sort((a, b) => compareNames(a.name, b.name)), [games])
  const query = gameKey(search)
  const shown = query ? sorted.filter((g) => gameKey(g.name).includes(query)) : sorted

  /** Coche ou décoche une liste de jeux. */
  const setMany = (ids: string[], value: boolean): void =>
    setChecked((current) => {
      const next = new Set(current)
      for (const id of ids) {
        if (value) next.add(id)
        else next.delete(id)
      }
      return next
    })

  const isGroupFull = (ids: string[]): boolean => ids.every((id) => checked.has(id))

  /** Clic sur une case. Avec Maj : toute la plage depuis la dernière case cliquée prend le même état. */
  const onRowClick = (event: MouseEvent, index: number): void => {
    const id = shown[index].id
    const value = !checked.has(id)
    if (event.shiftKey && lastClicked.current !== null) {
      const [from, to] = [Math.min(lastClicked.current, index), Math.max(lastClicked.current, index)]
      setMany(shown.slice(from, to + 1).map((g) => g.id), value)
    } else {
      setMany([id], value)
    }
    lastClicked.current = index
    setConfirming(false)
  }

  const remove = async (): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      const ids = [...checked]
      await window.api.removeGames(ids)
      onRemoved(ids)
    } catch (e) {
      setError(cleanError(e))
      setBusy(false)
    }
  }

  const count = checked.size

  return (
    <Modal title={t('Gérer la bibliothèque')} onClose={onClose} ref={ref}>
      {/* Regroupements : un clic coche tout le groupe, un 2e clic le décoche */}
      <h3 className="form-section">{t('Cocher un groupe')}</h3>
      <div className="lib-groups">
        {groups.map((group) => {
          const full = isGroupFull(group.gameIds)
          return (
            <button
              key={group.id}
              className={`lib-group${full ? ' active' : ''}`}
              title={group.hint}
              onClick={() => {
                setMany(group.gameIds, !full)
                setConfirming(false)
              }}
            >
              {full ? '✓ ' : ''}
              {group.label} <span className="lib-group-count">{group.gameIds.length}</span>
            </button>
          )
        })}
      </div>

      <div className="steam-tools">
        <input
          className="lib-search"
          type="search"
          placeholder={t('Rechercher un jeu…')}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            lastClicked.current = null
          }}
        />
        <button className="btn btn-ghost" onClick={() => setMany(shown.map((g) => g.id), true)}>
          {query ? t('Tout cocher (résultats)') : t('Tout cocher')}
        </button>
        <button className="btn btn-ghost" onClick={() => setChecked(new Set())} disabled={count === 0}>
          {t('Tout décocher')}
        </button>
      </div>

      <ul className="steam-list lib-list">
        {shown.map((game, index) => (
          <li key={game.id}>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={checked.has(game.id)}
                // Le clic (et pas « onChange ») pour savoir si Maj est enfoncée
                onClick={(e) => {
                  e.preventDefault()
                  onRowClick(e, index)
                }}
                onChange={() => {}}
              />
              {game.coverFile ? (
                <img className="lib-thumb" src={`cover://img/${encodeURIComponent(game.coverFile)}`} alt="" loading="lazy" />
              ) : (
                <span className="lib-thumb lib-thumb-empty" />
              )}
              <span className="steam-name">{game.name}</span>
              <span className="hint">{details(game, hiddenCopies.has(game.id))}</span>
            </label>
          </li>
        ))}
        {shown.length === 0 && <li className="hint lib-empty">{t('Aucun jeu ne correspond à « {search} ».', { search })}</li>}
      </ul>
      <p className="hint">{t("Astuce : Maj + clic sur une case coche toute la plage d'un coup.")}</p>

      {confirming && (
        <div className="lib-confirm">
          <strong>
            {tn(count, 'Retirer {n} jeu de Gamer Room ?', 'Retirer {n} jeux de Gamer Room ?')}
          </strong>
          <p className="hint">
            {rich('Les jeux ne sont <b>pas désinstallés</b> du PC. Leur temps de jeu compté par Gamer Room, leur jaquette et leurs réglages seront perdus. Tu pourras les réajouter avec « + Jeux de ce PC ».', {
              b: (children) => <strong>{children}</strong>
            })}
          </p>
        </div>
      )}

      {error && <p className="error">{error}</p>}
      <div className="form-actions">
        {onPickOnShelf && (
          <button className="btn btn-ghost" onClick={onPickOnShelf} title={t("Cocher les jeux directement sur l'étagère")}>
            {t("Choisir sur l'étagère")}
          </button>
        )}
        <span className="spacer" />
        <span className="hint">
          {tn(count, '{n} coché', '{n} cochés')}
        </span>
        {confirming ? (
          <>
            <button className="btn" onClick={() => setConfirming(false)} disabled={busy}>
              {t('Non')}
            </button>
            <button className="btn btn-danger" onClick={remove} disabled={busy}>
              {busy ? t('Suppression…') : tn(count, 'Oui, retirer {n} jeu', 'Oui, retirer {n} jeux')}
            </button>
          </>
        ) : (
          <>
            <button className="btn" onClick={onClose}>
              {t('Fermer')}
            </button>
            <button className="btn btn-danger" onClick={() => setConfirming(true)} disabled={count === 0}>
              {t('Supprimer ({count})', { count })}
            </button>
          </>
        )}
      </div>
    </Modal>
  )
})

export default LibraryManager
