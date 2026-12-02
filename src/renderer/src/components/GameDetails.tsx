// Panneau de détails d'un jeu, ouvert par un clic sur sa boîte (ou la touche I / le bouton View de la manette).
//
// Le jeu glisse sur la GAUCHE de l'écran (jaquette + boutons Jouer, Modifier, Jaquette),
// et sur la DROITE on voit ses infos :
//  - pour tous les jeux : d'où il vient (Steam, Epic…), temps de jeu, dernière partie, taille ;
//  - la FICHE du jeu, au même format pour tous (voir main/gameInfo.ts) : description, développeur, genres,
//    modes de jeu, note Metacritic… venant de la page Steam du jeu, ou de Wikipédia s'il n'est pas sur Steam ;
//  - pour les jeux Steam : les SUCCÈS (trophées) débloqués ou non, avec leur rareté.
// Échap / bouton B (ou « ← Retour ») referme le panneau. Gauche / droite passe au jeu précédent / suivant.
import { forwardRef, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Game, GameInfo, GameSheet, SteamAchievement } from '@shared/types'
import { gameOrigin, originLabel } from '@shared/duplicates'
import { morphIn, morphOut } from './morph'
import { flyIn, flyOut } from './coverFlight'

interface Props {
  game: Game
  /** Les autres exemplaires du même jeu (ex. aussi sur Epic Games), voir shared/duplicates.ts. */
  otherCopies: Game[]
  /** Ligne « 12 h de jeu · Joué hier · 48 Go », préparée par App.tsx. */
  stats: string
  /** Texte du bouton : « Jouer », « Installer » ou « Installation… 42 % » (préparé par App.tsx) */
  playLabel: string
  running: boolean
  onClose: () => void
  onPlay: () => void
  onEdit: () => void
  onCover: () => void
}

/** "12 mars 2025" */
function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
}

/** "76,7 %" */
function formatPercent(value: number): string {
  return `${value.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`
}

/** Les succès débloqués d'abord (les plus récents en haut), puis les autres (les plus faciles en haut). */
function sortAchievements(list: SteamAchievement[]): SteamAchievement[] {
  return [...list].sort((a, b) => {
    if (a.unlockedAt && b.unlockedAt) return b.unlockedAt.localeCompare(a.unlockedAt)
    if (a.unlockedAt || b.unlockedAt) return a.unlockedAt ? -1 : 1
    return (b.globalPercent ?? -1) - (a.globalPercent ?? -1)
  })
}

/**
 * Les infos de la fiche, toujours dans le même ordre (que la fiche vienne de Steam ou de Wikipédia).
 * Une info absente n'est pas affichée.
 */
function sheetFacts(sheet: GameSheet | null): [string, string][] {
  if (!sheet) return []
  const facts: [string, string][] = []
  if (sheet.developers.length) facts.push(['Développeur', sheet.developers.join(', ')])
  if (sheet.publishers.length) facts.push(['Éditeur', sheet.publishers.join(', ')])
  if (sheet.releaseDate) facts.push(['Sortie', sheet.releaseDate])
  if (sheet.genres.length) facts.push(['Genres', sheet.genres.join(', ')])
  if (sheet.modes.length) facts.push(['Modes de jeu', sheet.modes.join(', ')])
  if (sheet.series) facts.push(['Série', sheet.series])
  if (sheet.platforms.length) facts.push(['Plateformes', sheet.platforms.join(', ')])
  if (sheet.controllerSupport) facts.push(['Manette', sheet.controllerSupport === 'full' ? 'Compatible' : 'Compatibilité partielle'])
  if (sheet.metacritic) facts.push(['Metacritic', `${sheet.metacritic} / 100`])
  if (sheet.recommendations) facts.push(['Évaluations Steam', sheet.recommendations.toLocaleString('fr-FR')])
  return facts
}

/** Une ligne de succès. */
function AchievementRow({ achievement }: { achievement: SteamAchievement }) {
  const unlocked = achievement.unlockedAt !== null
  const secret = achievement.hidden && !unlocked
  const rare = achievement.globalPercent !== null && achievement.globalPercent < 10
  return (
    <li className={`gd-ach${unlocked ? ' unlocked' : ''}`}>
      {achievement.iconUrl ? <img className="gd-ach-icon" src={achievement.iconUrl} alt="" loading="lazy" /> : <span className="gd-ach-icon" />}
      <div className="gd-ach-text">
        <div className="gd-ach-name">
          {secret ? 'Succès caché' : achievement.name}
          {rare && <span className="gd-ach-rare">Rare</span>}
        </div>
        <div className="gd-ach-desc">{secret ? 'Continue de jouer pour le découvrir.' : achievement.description}</div>
      </div>
      <div className="gd-ach-side">
        {unlocked && (
          <div>{new Date(achievement.unlockedAt!).getTime() > 0 ? `Débloqué le ${formatDate(achievement.unlockedAt!)}` : 'Débloqué'}</div>
        )}
        {achievement.globalPercent !== null && <div className="hint">{formatPercent(achievement.globalPercent)} des joueurs</div>}
      </div>
    </li>
  )
}

/** Fermeture de la fiche : la jaquette retourne sur l'étagère pendant que le reste s'estompe (jouée sur la copie). */
function closeFlight(ghost: HTMLElement): Promise<void> {
  const cover = ghost.querySelector<HTMLElement>('.gd-cover')
  const others = ghost.querySelectorAll<HTMLElement>('.gd-bg, .gd-back, .gd-left > :not(.gd-cover), .gd-right')
  for (const el of Array.from(others)) {
    el.animate([{ opacity: 1 }, { opacity: 0, filter: 'blur(6px)' }], { duration: 180, fill: 'forwards' })
  }
  if (cover) flyOut(cover)
  return new Promise((resolve) => window.setTimeout(resolve, cover ? 460 : 200))
}

const GameDetails = forwardRef<HTMLDivElement, Props>(function GameDetails(
  { game, otherCopies, stats, playLabel, running, onClose, onPlay, onEdit, onCover },
  ref
) {
  const [info, setInfo] = useState<GameInfo | null>(null)
  const [loading, setLoading] = useState(false)
  const isSteam = gameOrigin(game) === 'steam'
  const coverUrl = game.coverFile ? `cover://img/${encodeURIComponent(game.coverFile)}` : null

  // Fiche du jeu + succès (relus à chaque changement de jeu, ou quand il est renommé)
  useEffect(() => {
    setInfo(null)
    let cancelled = false
    setLoading(true)
    window.api
      .gameInfo(game.id)
      .then((result) => !cancelled && setInfo(result))
      .catch(() => !cancelled && setInfo({ sheet: null, achievements: null }))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [game.id, game.name])

  const sheet = info?.sheet ?? null
  const achievements = info?.achievements ?? null
  const unlockedCount = achievements?.filter((a) => a.unlockedAt).length ?? 0
  const facts = sheetFacts(sheet)
  // Infos du PC, quand la fiche ne les donne pas : éditeur lu dans le .exe, dossier d'un jeu local
  if (game.publisher && !facts.some(([label]) => label === 'Éditeur')) facts.push(['Éditeur', game.publisher])
  if (gameOrigin(game) === 'pc' && game.installed !== false) {
    const exe = game.realExePath ?? game.exePath
    facts.push(['Dossier', game.gameFolder ?? exe.slice(0, exe.lastIndexOf('\\'))])
  }
  const store = sheet // l'image de fond et les captures n'existent que pour les fiches Steam

  // Ouverture : la fiche grandit depuis le bouton « Infos » (ou au centre) ; fermeture : elle s'y rétracte (morph.ts)
  // (ici : pas de bulle. La jaquette voyage depuis la boîte de l'étagère, le reste apparaît en cascade : coverFlight.ts)
  const overlayRef = useRef<HTMLDivElement>(null)
  const coverRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const overlay = overlayRef.current!
    morphIn(overlay, true)
    return () => morphOut(overlay, overlay, closeFlight)
  }, [])

  // Ouverture : la jaquette part de la boîte de l'étagère. Quand on passe à un autre jeu (flèches), elle est
  // remplacée par celle du nouveau jeu avec la cascade, sans voyage (la boîte de l'étagère bouge en même temps).
  // Défilement des captures d'écran avec les flèches : une capture et demie à chaque fois
  const shotsRef = useRef<HTMLDivElement>(null)
  const scrollShots = (direction: number): void => {
    const strip = shotsRef.current
    if (strip) strip.scrollBy({ left: direction * strip.clientWidth * 0.7, behavior: 'smooth' })
  }

  const opened = useRef(false)
  useLayoutEffect(() => {
    const first = !opened.current
    opened.current = true
    if (first && coverRef.current) flyIn(coverRef.current)
  }, [game.id])

  return (
    <div className="gd-overlay" ref={overlayRef}>
      {/* Fond : l'image de la page Steam, ou la jaquette floutée */}
      {(store?.background || coverUrl) && (
        <div
          className={`gd-bg${store?.background ? '' : ' blurred'}`}
          style={{ backgroundImage: `url("${store?.background ?? coverUrl}")` }}
        />
      )}

      <button className="btn btn-ghost gd-back" onClick={onClose}>
        ← Retour
      </button>

      {/* À gauche : le jeu */}
      <div className="gd-left" key={game.id}>
        <div className="gd-cover" ref={coverRef}>
          {coverUrl ? <img src={coverUrl} alt="" /> : <span>{game.name.charAt(0)}</span>}
        </div>
        <button className="play-btn" onClick={onPlay} disabled={running}>
          <span className="play-btn-icon" aria-hidden="true">
            {game.installed === false ? '⬇' : '▶'}
          </span>
          {playLabel}
        </button>
        <div className="gd-left-actions">
          <button className="btn" onClick={onEdit}>
            Modifier
          </button>
          <button className="btn" onClick={onCover}>
            Jaquette
          </button>
        </div>
      </div>

      {/* À droite : les infos (on peut les faire défiler) */}
      <div className="gd-right" ref={ref} key={`info-${game.id}`}>
        <h2 className="gd-title">{game.name}</h2>
        <div className="details-origin">
          <span className={`origin-tag origin-${gameOrigin(game)}`}>{originLabel(game)}</span>
          {otherCopies.length > 0 && (
            <span className="hint">
              Aussi : {otherCopies.map((c) => originLabel(c) + (c.installed === false ? ' (non installé)' : '')).join(', ')}
            </span>
          )}
        </div>
        <p className="gd-stats">{stats}</p>

        {loading && <p className="hint">Chargement de la fiche du jeu…</p>}
        {!loading && !sheet && (
          <p className="hint">
            Pas de fiche trouvée pour ce jeu (jeu peu connu, nom différent, ou pas d'Internet). Astuce : vérifie que
            son nom est exact dans « Modifier ».
          </p>
        )}

        {sheet?.shortDescription && <p className="gd-desc">{sheet.shortDescription}</p>}
        {sheet && (
          <p className="gd-source">
            {sheet.source === 'steam' ? 'Source : page Steam du jeu' : 'Source : Wikipédia et Wikidata (licence CC BY-SA)'}
          </p>
        )}

        {facts.length > 0 && (
          <dl className="gd-facts">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )}

        {store && store.screenshots.length > 0 && (
          <div className="gd-shots-wrap">
            <div className="gd-shots" ref={shotsRef}>
              {store.screenshots.map((url) => (
                <img key={url} src={url} alt="" loading="lazy" />
              ))}
            </div>
            <button className="gd-shots-arrow prev" aria-label="Précédent" onClick={() => scrollShots(-1)}>
              ‹
            </button>
            <button className="gd-shots-arrow next" aria-label="Suivant" onClick={() => scrollShots(1)}>
              ›
            </button>
          </div>
        )}

        {isSteam && !loading && (
          <section className="gd-section">
            <h3>
              <svg className="gd-trophy" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M7 4h10v5a5 5 0 0 1-10 0V4Zm0 2H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v4m-3.5 2h7"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              Succès
              {achievements && (
                <span className="gd-ach-count">
                  {unlockedCount} / {achievements.length}
                </span>
              )}
            </h3>
            {achievements ? (
              <>
                <div className="gd-progress">
                  <div style={{ width: `${(unlockedCount / achievements.length) * 100}%` }} />
                </div>
                <ul className="gd-ach-list">
                  {sortAchievements(achievements).map((a) => (
                    <AchievementRow key={a.id} achievement={a} />
                  ))}
                </ul>
              </>
            ) : (
              <p className="hint">
                Pas de succès pour ce jeu, ou Steam ne les a pas encore enregistrés sur ce PC (lance le jeu une fois
                depuis Steam).
              </p>
            )}
          </section>
        )}
      </div>
    </div>
  )
})

export default GameDetails
