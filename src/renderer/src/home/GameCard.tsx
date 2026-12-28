// La fiche d'un jeu de la nouvelle DA (AppConsole.tsx) : une grande carte au milieu de l'écran, par-dessus l'accueil.
//
//  - en fond de la carte : la grande image du jeu (gameArt.ts), assombrie à gauche et en bas pour le texte ;
//  - en haut à gauche son logo (ou son nom), en haut à droite le magasin d'où il vient et la croix ✕ ;
//  - en bas à gauche : genres, joueurs en ce moment (Steam), description, date de sortie, développeur, éditeur ;
//  - tout en bas, une barre : le bouton Jouer (avec ⌄ = options), les chiffres du jeu, et trois petits boutons
//    (Modifier, Jaquette, Fiche complète = l'ancien panneau de détails, GameDetails.tsx).
//
// Manette / clavier : App passe les actions par `navRef`. ← → parcourent la barre, ↑ monte sur la croix, A valide,
// X (touche C) ouvre les options de lancement. B, Menu ☰, Y… sont traités par AppConsole.tsx (fermer, jouer…).

import { useEffect, useRef, useState, type MutableRefObject } from 'react'
import type { Game, GameArt, GameExtras, GameSheet, SteamAchievement } from '@shared/types'
import { t, tn } from '@shared/i18n'
import { originLabel } from '@shared/duplicates'
import { formatSize, totalPlaytimeSeconds } from '@shared/playtime'
import { useLanguage } from '../i18n/language'
import { rich } from '../i18n/rich'
import type { NavAction } from '../input/actions'
import TileIcon, { type TileIconName } from './TileIcon'
import { coverUrl, loadArt } from './useShowcase'

interface Props {
  game: Game
  /** « Jouer », « Installer », « Installation… 42 % » ou « Reprendre » (préparé par AppConsole.tsx). */
  playLabel: string
  /** Sa mise à jour, à faire ou en route (downloads/downloadTexts.ts), ou null */
  update: string | null
  navRef: MutableRefObject<((action: NavAction) => boolean) | null>
  onClose: () => void
  onPlay: () => void
  onEdit: () => void
  onCover: () => void
  /** Ouvre l'ancienne fiche complète (succès en détail, bande-annonce, actualités…). */
  onFull: () => void
}

/** Ce qu'on peut choisir dans la carte (dans l'ordre de la barre du bas, puis la croix en haut). */
type Focus = 'play' | 'options' | 'edit' | 'cover' | 'full' | 'close'
const BAR: Focus[] = ['play', 'options', 'edit', 'cover', 'full']

/** Les choix du menu « Options de lancement » (le ⌄ à côté de Jouer). */
const OPTIONS: { id: 'edit' | 'cover' | 'full'; label: string; icon: TileIconName }[] = [
  { id: 'edit', get label() { return t('Modifier le jeu et ses options de lancement') }, icon: 'gear' },
  { id: 'cover', get label() { return t('Changer la jaquette') }, icon: 'image' },
  { id: 'full', get label() { return t('Fiche complète (succès, actualités…)') }, icon: 'info' }
]

/** « 61,3 heures » (une décimale, comme la vidéo d'exemple). */
export function hoursText(seconds: number): string {
  const hours = Math.round((seconds / 3600) * 10) / 10
  return tn(hours, '{n} heure', '{n} heures')
}

/** « Aujourd'hui », « Hier », « Il y a 12 jours », « Jamais ». */
export function lastPlayedText(lastPlayedAt: string | null): string {
  if (!lastPlayedAt) return t('Jamais')
  const startOfDay = (date: Date): number => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  const days = Math.round((startOfDay(new Date()) - startOfDay(new Date(lastPlayedAt))) / 86_400_000)
  if (days <= 0) return t("Aujourd'hui")
  if (days === 1) return t('Hier')
  return tn(days, 'Il y a {n} jour', 'Il y a {n} jours')
}

export default function GameCard({ game, playLabel, update, navRef, onClose, onPlay, onEdit, onCover, onFull }: Props) {
  const [art, setArt] = useState<GameArt | null>(null)
  const [sheet, setSheet] = useState<GameSheet | null>(null)
  const [achievements, setAchievements] = useState<SteamAchievement[] | null>(null)
  const [extras, setExtras] = useState<GameExtras | null>(null)
  const [focus, setFocus] = useState<Focus>('play')
  // Menu des options de lancement ouvert, et le choix en surbrillance dedans
  const [menu, setMenu] = useState<number | null>(null)

  const lang = useLanguage()

  // Les infos du jeu (images, fiche, chiffres de Steam), redemandées si on change de jeu ou de langue
  useEffect(() => {
    let cancelled = false
    setArt(null)
    setSheet(null)
    setAchievements(null)
    setExtras(null)
    setFocus('play')
    setMenu(null)
    void loadArt(game.id).then((a) => !cancelled && setArt(a))
    window.api
      .gameInfo(game.id)
      .then((info) => {
        if (cancelled) return
        setSheet(info.sheet)
        setAchievements(info.achievements)
      })
      .catch(() => {})
    window.api
      .gameExtras(game.id)
      .then((e) => !cancelled && setExtras(e))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [game.id, lang])

  const run = (what: Focus | 'edit' | 'cover' | 'full'): void => {
    setMenu(null)
    if (what === 'play') onPlay()
    else if (what === 'options') setMenu(0)
    else if (what === 'edit') onEdit()
    else if (what === 'cover') onCover()
    else if (what === 'full') onFull()
    else if (what === 'close') onClose()
  }

  // Actions de la manette / du clavier (toujours à jour : la fonction est remplacée à chaque affichage)
  const latest = useRef({ focus, menu, run })
  latest.current = { focus, menu, run }
  useEffect(() => {
    const handler = (action: NavAction): boolean => {
      const { focus: f, menu: m, run: go } = latest.current
      // Menu des options ouvert : ↑ ↓ choisissent, A valide, B ou X le referment
      if (m !== null) {
        if (action === 'up') setMenu(Math.max(0, m - 1))
        else if (action === 'down') setMenu(Math.min(OPTIONS.length - 1, m + 1))
        else if (action === 'confirm') go(OPTIONS[m].id)
        else if (action === 'back' || action === 'cover') setMenu(null)
        else return action !== 'menu' && action !== 'details'
        return true
      }
      switch (action) {
        case 'left':
        case 'right': {
          if (f === 'close') return true
          const i = BAR.indexOf(f) + (action === 'left' ? -1 : 1)
          if (i >= 0 && i < BAR.length) setFocus(BAR[i])
          return true
        }
        case 'up':
          setFocus('close')
          return true
        case 'down':
          if (f === 'close') setFocus('play')
          return true
        case 'confirm':
          go(f)
          return true
        case 'cover':
          setMenu(0)
          return true
        default:
          return false
      }
    }
    navRef.current = handler
    // (seulement si c'est toujours le nôtre : la fiche complète a peut-être déjà mis le sien)
    return () => {
      if (navRef.current === handler) navRef.current = null
    }
  }, [navRef])

  const background = art?.hero ?? sheet?.background ?? null
  const cover = coverUrl(game)
  const unlocked = achievements?.filter((a) => a.unlockedAt).length ?? 0
  const size = formatSize(game.sizeBytes)
  const reviews = extras?.reviews
  const people = [...(sheet?.developers ?? []).slice(0, 1), ...(sheet?.publishers ?? []).slice(0, 1)]
  const focusClass = (f: Focus): string => (focus === f && menu === null ? ' game-card-focus pad-focus' : '')

  return (
    <div className="game-card-layer" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="game-card" role="dialog" aria-label={game.name}>
        {/* Fond : la grande image du jeu, sinon sa jaquette floutée */}
        {background ? (
          <div className="game-card-hero" style={{ backgroundImage: `url("${background}")` }} />
        ) : (
          cover && <div className="game-card-hero game-card-hero-blur" style={{ backgroundImage: `url("${cover}")` }} />
        )}
        <div className="game-card-shade" />

        <header className="game-card-top">
          {art?.logo ? (
            <img className="game-card-logo" src={art.logo} alt={game.name} draggable={false} />
          ) : (
            <h2 className="game-card-title">{game.name}</h2>
          )}
          <div className="game-card-corner">
            <span className="game-card-store">
              <TileIcon name="store" size={16} />
              {originLabel(game)}
            </span>
            <button type="button" className={`game-card-round${focusClass('close')}`} onClick={onClose} title={t('Fermer')}>
              <TileIcon name="stop" size={14} />
            </button>
          </div>
        </header>

        <div className="game-card-about">
          <div className="game-card-tags">
            {update && <span className="game-card-tag">{update}</span>}
            {(sheet?.genres ?? []).slice(0, 2).map((genre) => (
              <span key={genre} className="game-card-tag">
                {genre}
              </span>
            ))}
            {extras?.playersNow != null && (
              <span className="game-card-tag">
                <TileIcon name="users" size={13} />
                {tn(extras.playersNow, '{n} joueur en ce moment', '{n} joueurs en ce moment')}
              </span>
            )}
          </div>
          {sheet?.shortDescription && <p className="game-card-text">{sheet.shortDescription}</p>}
          {sheet && (
            <p className="game-card-release">
              {sheet.releaseDate && (
                <span>
                  {rich('Sortie : {date}', { date: <b>{sheet.releaseDate}</b> })}
                </span>
              )}
              {people.map((name, i) => (
                <span key={`${i}-${name}`}>{name}</span>
              ))}
            </p>
          )}
        </div>

        {/* La barre du bas : Jouer, les chiffres du jeu, les petits boutons */}
        <div className="game-card-bar">
          <div className="game-card-play">
            <button type="button" className={`game-card-play-main${focusClass('play')}`} onClick={onPlay}>
              {playLabel}
            </button>
            <button
              type="button"
              className={`game-card-play-more${focusClass('options')}`}
              onClick={() => setMenu(menu === null ? 0 : null)}
              title={t('Options de lancement')}
            >
              <TileIcon name="chevron-down" size={16} />
            </button>
            {menu !== null && (
              <div className="game-card-menu" role="menu">
                {OPTIONS.map((option, i) => (
                  <button
                    key={option.id}
                    type="button"
                    role="menuitem"
                    className={`game-card-menu-item${menu === i ? ' game-card-focus pad-focus' : ''}`}
                    onMouseEnter={() => setMenu(i)}
                    onClick={() => run(option.id)}
                  >
                    <TileIcon name={option.icon} size={18} />
                    {option.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <Stat label={t('Temps de jeu total')} value={hoursText(totalPlaytimeSeconds(game))} />
          <Stat label={t('Succès')} value={achievements ? `${unlocked}/${achievements.length}` : '—'} />
          <span className="game-card-divider" />
          <Stat label={t('Dernière partie')} value={lastPlayedText(game.lastPlayedAt)} />
          <Stat label={game.installed === false ? t('Taille estimée') : t('Taille')} value={size || '—'} />
          {reviews ? (
            <Stat label={t('Avis Steam')} value={t('{percentPositive} % positifs', { percentPositive: reviews.percentPositive })} />
          ) : (
            <Stat label="Metacritic" value={sheet?.metacritic ? `${sheet.metacritic}/100` : '—'} />
          )}

          <div className="game-card-tools">
            <button type="button" className={`game-card-round${focusClass('edit')}`} onClick={onEdit} title={t('Modifier')}>
              <TileIcon name="gear" size={15} />
            </button>
            <button type="button" className={`game-card-round${focusClass('cover')}`} onClick={onCover} title={t('Jaquette')}>
              <TileIcon name="image" size={15} />
            </button>
            <button type="button" className={`game-card-round${focusClass('full')}`} onClick={onFull} title={t('Fiche complète')}>
              <TileIcon name="info" size={15} />
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}

/** Un chiffre de la barre du bas : petit titre en capitales, valeur en dessous. */
function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="game-card-stat">
      <span className="game-card-stat-label">{label}</span>
      <span className="game-card-stat-value">{value}</span>
    </div>
  )
}
