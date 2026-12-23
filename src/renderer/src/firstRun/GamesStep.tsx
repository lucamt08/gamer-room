// Premier démarrage, étape « Jeux » : tous les jeux trouvés sur ce PC (foundGames.ts), en jaquettes à cocher. Tout ce
// qui est sûr est coché ; un filtre par magasin, et les jeux pas installés à montrer si on veut. « Ajouter » les met
// dans Gamer Room (comme « + Jeux de ce PC », components/PcImport.tsx), et App.tsx cherche ensuite leurs jaquettes.
import { useEffect, useMemo, useState, type ReactElement } from 'react'
import type { Game } from '@shared/types'
import { t, tn } from '@shared/i18n'
import { forgetFoundGames, loadFoundGames, SOURCE_LABEL, STEAM_PREFIX, type FoundGame, type FoundSource } from './foundGames'
import type { StepProps } from './FirstRun'

const CHECK = (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
    <path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

/** Une petite variation par jeu (angle du dégradé des jaquettes faites maison), toujours la même pour un nom. */
function hashOf(text: string): number {
  let h = 0
  for (const c of text) h = (h * 31 + c.charCodeAt(0)) | 0
  return Math.abs(h)
}

/** La jaquette : celle de Steam si on la connaît, sinon un dégradé de la palette avec le nom du jeu. */
function Cover({ game }: { game: FoundGame }): ReactElement {
  const [failed, setFailed] = useState(false)
  if (game.steamAppId && !failed) {
    return (
      <img
        src={`https://cdn.cloudflare.steamstatic.com/steam/apps/${game.steamAppId}/library_600x900.jpg`}
        alt=""
        loading="lazy"
        draggable={false}
        onError={() => setFailed(true)}
      />
    )
  }
  return (
    <span className="fr-game-made" style={{ '--angle': `${130 + (hashOf(game.name) % 100)}deg` } as React.CSSProperties}>
      {game.name}
    </span>
  )
}

export default function GamesStep({ next, onGamesAdded }: StepProps): ReactElement {
  const [games, setGames] = useState<FoundGame[] | null>(null)
  const [checked, setChecked] = useState<Set<string>>(new Set())
  const [filter, setFilter] = useState<'all' | FoundSource>('all')
  const [showUninstalled, setShowUninstalled] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    void loadFoundGames().then(
      (found) => {
        setGames(found)
        setChecked(new Set(found.filter((g) => g.sure).map((g) => g.key)))
      },
      () => setGames([])
    )
  }, [])

  const shown = useMemo(() => (games ?? []).filter((g) => showUninstalled || g.installed), [games, showUninstalled])
  const inGrid = shown.filter((g) => filter === 'all' || g.source === filter)
  const toAdd = shown.filter((g) => checked.has(g.key))
  const sources = (Object.keys(SOURCE_LABEL) as FoundSource[])
    .map((source) => ({ source, n: shown.filter((g) => g.source === source).length }))
    .filter((s) => s.n > 0)
  const allChecked = inGrid.length > 0 && inGrid.every((g) => checked.has(g.key))

  const toggle = (key: string): void =>
    setChecked((current) => {
      const nextSet = new Set(current)
      if (nextSet.has(key)) nextSet.delete(key)
      else nextSet.add(key)
      return nextSet
    })

  const toggleAll = (): void =>
    setChecked((current) => {
      const nextSet = new Set(current)
      for (const g of inGrid) {
        if (allChecked) nextSet.delete(g.key)
        else nextSet.add(g.key)
      }
      return nextSet
    })

  const add = async (): Promise<void> => {
    if (busy) return
    if (toAdd.length === 0) return next()
    setBusy(true)
    setError('')
    try {
      const steamIds = toAdd.filter((g) => g.source === 'steam').map((g) => Number(g.key.slice(STEAM_PREFIX.length)))
      const pcKeys = toAdd.filter((g) => g.source !== 'steam').map((g) => g.key)
      const added: Game[] = []
      if (steamIds.length > 0) added.push(...(await window.api.steamAddGames(steamIds)))
      if (pcKeys.length > 0) added.push(...(await window.api.pcAddGames(pcKeys)))
      forgetFoundGames()
      onGamesAdded(added)
      next()
    } catch {
      setError(t('Impossible d’ajouter ces jeux pour l’instant. Réessaie, ou ajoute-les plus tard avec « + Jeux de ce PC ».'))
      setBusy(false)
    }
  }

  if (!games) {
    return (
      <div className="fr-form fr-wide">
        <h1 className="fr-title">{t('Tes jeux')}</h1>
        <p className="fr-text fr-searching">{t('On cherche tes jeux sur ce PC (Steam, Epic, Battle.net…)…')}</p>
      </div>
    )
  }

  const total = shown.length
  const uninstalled = games.filter((g) => !g.installed).length
  const label = busy ? t('On ajoute tes jeux…') : toAdd.length ? tn(toAdd.length, 'Ajouter ce jeu', 'Ajouter les {n} jeux') : t('Continuer sans jeu')

  return (
    <div className="fr-form fr-wide">
      <h1 className="fr-title">{total === 0 ? t('Pas de jeu installé trouvé') : tn(total, 'On a trouvé {n} jeu', 'On a trouvé {n} jeux')}</h1>
      <p className="fr-text">
        {total > 0
          ? t('Coche ceux que tu veux voir sur ton étagère : ceux dont on est sûrs le sont déjà.')
          : uninstalled > 0
            ? t('Tes jeux pas installés sont là, si tu veux les voir sur ton étagère.')
            : t('Ajoute-les plus tard avec « + Jeux de ce PC », ou glisse un .exe dans la fenêtre de Gamer Room.')}
      </p>

      {games.length > 0 && (
        <div className="fr-chips">
          <button type="button" className={`fr-filter${filter === 'all' ? ' is-on' : ''}`} onClick={() => setFilter('all')}>
            {t('Tous¦les jeux')} <span className="fr-filter-n">{shown.length}</span>
          </button>
          {sources.map((s) => (
            <button key={s.source} type="button" className={`fr-filter${filter === s.source ? ' is-on' : ''}`} onClick={() => setFilter(s.source)}>
              {SOURCE_LABEL[s.source]} <span className="fr-filter-n">{s.n}</span>
            </button>
          ))}
          {uninstalled > 0 && (
            <button
              type="button"
              role="switch"
              aria-checked={showUninstalled}
              className={`fr-filter fr-filter-switch${showUninstalled ? ' is-on' : ''}`}
              onClick={() => setShowUninstalled((on) => !on)}
            >
              {t('Jeux pas installés')} <span className="fr-filter-n">{uninstalled}</span>
            </button>
          )}
        </div>
      )}

      {inGrid.length > 0 && (
        <div className="fr-games">
          {inGrid.map((g) => (
            <button
              key={g.key}
              type="button"
              role="checkbox"
              aria-checked={checked.has(g.key)}
              aria-label={g.name}
              className={`fr-game${checked.has(g.key) ? ' is-on' : ''}${g.installed ? '' : ' is-uninstalled'}`}
              onClick={() => toggle(g.key)}
            >
              <span className="fr-game-cover">
                <Cover game={g} />
                <span className="fr-game-check">{CHECK}</span>
                {!g.installed && <span className="fr-game-tag">{t('Pas installé')}</span>}
              </span>
              <span className="fr-game-name">{g.name}</span>
            </button>
          ))}
        </div>
      )}

      {error && <p className="fr-error">{error}</p>}
      <div className="fr-actions">
        <button type="button" className="fr-btn fr-btn-main" onClick={() => void add()} data-autofocus>
          {label}
        </button>
        {inGrid.length > 0 && (
          <button type="button" className="fr-btn" onClick={toggleAll}>
            {allChecked ? t('Tout décocher') : t('Tout cocher')}
          </button>
        )}
      </div>
    </div>
  )
}
