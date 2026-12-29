// Les PAGES du volet : ce qu'on voit quand on ouvre une chose. Ici, tout est de vrais boutons et de vraies jauges : celui
// qui est choisi est celui qui a le focus (input/focusNav.ts), comme dans les fenêtres du hub.
//
// Les amis, le son, les paramètres et « Ta musique » sont les mêmes que dans les pages du hub : panels/PanelPage.tsx. Les
// petites pages du jeu (playlists, succès, note, clip…) sont dans ce fichier ; leur allure est dans volet.css (« Une page »).
import { useLayoutEffect, useRef, type MutableRefObject, type ReactElement, type ReactNode } from 'react'
import type { SteamAchievement } from '@shared/types'
import type { MenuItemId } from '@shared/gameMenu'
import { formatPercent, t } from '@shared/i18n'
import type { PageDetail } from '@shared/pages'
import { Word } from '../../panels/bricks'
import { isPanel, PanelPage } from '../../panels/PanelPage'
import { Icon } from '../icons'
import type { MenuAction } from '../GameMenu'
import { ITEM_ROLES, itemName, noteText } from '../menuItems'
import { Line, PlaylistCover, Ring, Stars } from '../parts'
import { useMenuData } from '../data/menuData'
import type { VoletPage } from './behaviour'

interface Props {
  id: VoletPage
  detail: PageDetail
  onBack: () => void
  /** La page est posée : Volet.tsx y prend le premier choix (à la manette et au clavier). null : elle s'en charge. */
  onShown: (root: HTMLElement | null) => void
  /** Les pages de panels/ ont leur propre navigation : elles la rangent ici. */
  pageAction: MutableRefObject<MenuAction | null>
  byMouse: MutableRefObject<boolean>
}

export function PageBody({ id, detail, onBack, onShown, pageAction, byMouse }: Props): ReactElement | null {
  // La musique : c'est le lecteur (player/), posé par-dessus par Volet.tsx
  if (id === 'music') return null
  if (isPanel(id)) return <PanelPage id={id} detail={detail} onBack={onBack} onShown={onShown} actionRef={pageAction} byMouse={byMouse} />
  return <SmallPage id={id as SmallPageId} onBack={onBack} onShown={onShown} />
}

type SmallPageId = Exclude<MenuItemId, 'music' | 'friends' | 'volume' | 'output' | 'settings'>

function SmallPage({ id, onBack, onShown }: { id: SmallPageId } & Pick<Props, 'onBack' | 'onShown'>): ReactElement {
  const data = useMenuData()
  const content = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    onShown(content.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div className={`gm-pg gm-pg-${id}`} data-role={ITEM_ROLES[id]}>
      <h2 className="gm-h" onClick={onBack}>
        <button type="button" className="gm-back" tabIndex={-1} aria-label={t('Retour')}>
          <Icon name="left" />
        </button>
        {itemName(id, data)}
      </h2>
      <div ref={content} className="gm-pn">
        <Content id={id} />
      </div>
    </div>
  )
}

function Content({ id }: { id: SmallPageId }): ReactElement | null {
  switch (id) {
    case 'playlists':
      return <Playlists />
    case 'trophies':
      return <TrophiesPage />
    case 'note':
      return <NotePage />
    case 'clip':
      return <ClipPage />
    case 'download':
      return <DownloadPage />
    case 'quit':
      return <QuitPage />
    default:
      return null
  }
}

// ---------- Les briques d'une page ----------

interface RowProps {
  picture?: ReactNode
  title: string
  sub?: string
  end?: ReactNode
  lit?: boolean
  first?: boolean
  onPress?: () => void
}
/** Une ligne d'une liste. Choisie, elle s'allume sur place (elle ne grossit jamais). */
function Row({ picture, title, sub, end, lit, first, onPress }: RowProps): ReactElement {
  const inside = (
    <>
      {picture && <span className="gm-row-pic">{picture}</span>}
      <span className="gm-row-text">
        <b>{title}</b>
        {sub && <small>{sub}</small>}
      </span>
      {end && <span className="gm-row-end">{end}</span>}
    </>
  )
  const className = `gm-row${lit ? ' is-lit' : ''}${first ? ' is-first' : ''}`
  if (onPress) {
    return (
      <button type="button" className={className} onClick={onPress}>
        {inside}
      </button>
    )
  }
  // (rien à y faire, mais on doit pouvoir y aller pour lire la suite)
  return (
    <div className={className} tabIndex={0}>
      {inside}
    </div>
  )
}

// ---------- Les pages ----------

function Playlists(): ReactElement {
  const { music } = useMenuData()
  return (
    <div className="gm-grid">
      {music.playlists.map((one) => {
        const here = one.uri === music.track?.contextUri
        return (
          <button key={one.uri} type="button" className={`gm-tile${here ? ' is-lit' : ''}`} onClick={() => (here ? music.press('playPause') : music.play(one))}>
            <PlaylistCover playlist={one} />
            <span>{one.name}</span>
          </button>
        )
      })}
    </div>
  )
}

/** Les prochains à viser : les plus faciles d'abord (ceux que le plus de joueurs ont). */
const GOALS_SHOWN = 8

function TrophiesPage(): ReactElement | null {
  const { trophies } = useMenuData()
  if (!trophies) return trophies === undefined ? <p className="gm-say">{t('Lecture de tes succès…')}</p> : null
  return (
    <>
      <div className="gm-tro">
        <span className="gm-tro-ring">
          <Ring value={trophies.won / trophies.total} />
          <b>{trophies.won}</b>
        </span>
        <p>{t('sur {total} succès', { total: trophies.total })}</p>
      </div>
      {trophies.next.length === 0 ? (
        <p className="gm-say">{t('Tu les as tous.')}</p>
      ) : (
        <div className="gm-list">
          {trophies.next.slice(0, GOALS_SHOWN).map((one, i) => (
            <Row
              key={one.id}
              first={i === 0}
              picture={one.iconUrl ? <TrophyIcon trophy={one} /> : <Icon name="trophies" />}
              title={one.name}
              sub={one.description || t('Succès caché')}
              end={one.globalPercent === null ? null : <small title={t('Les joueurs qui l’ont')}>{formatPercent(one.globalPercent)}</small>}
            />
          ))}
        </div>
      )}
    </>
  )
}

function TrophyIcon({ trophy }: { trophy: SteamAchievement }): ReactElement {
  return <img src={trophy.iconUrl!} alt="" draggable={false} />
}

/** Les étoiles sont une jauge de 0 à 10 : gauche / droite, ou la souris, avancent d'une demi-étoile. */
function NotePage(): ReactElement {
  const { note } = useMenuData()
  return (
    <>
      <div className="gm-rate">
        <Stars rating={note.rating} />
        <input
          className="is-first"
          type="range"
          min={0}
          max={10}
          step={1}
          value={note.rating ?? 0}
          aria-label={t('Ta note')}
          aria-valuetext={noteText(note.rating)}
          onChange={(event) => note.set(Number(event.target.value))}
        />
      </div>
      <p className="gm-sub">{note.rating ? t('{note}, dans ton carnet', { note: noteText(note.rating) }) : t('Ta note va dans ton carnet.')}</p>
      <Row picture={<Icon name="heart" />} title={t('Coup de cœur')} lit={note.liked} end={note.liked && <Icon name="check" />} onPress={note.toggleLiked} />
    </>
  )
}

function ClipPage(): ReactElement | null {
  const { clip } = useMenuData()
  /** (la réponse donnée, la page s'en va : elle garde son image jusqu'au bout) */
  const kept = useRef(clip.saved)
  if (clip.saved) kept.current = clip.saved
  const saved = kept.current
  if (!saved) return null
  return (
    <>
      <img className="gm-poster" src={saved.clip.poster} alt="" draggable={false} />
      <p className="gm-say">{t('Le publier dans ton carnet ? Tes amis le verront dans leur fil.')}</p>
      <div className="gm-list">
        <Row first picture={<Icon name="friends" />} title={t('Publier dans mon carnet')} onPress={() => clip.answer('publish')} />
        <Row picture={<Icon name="check" />} title={t('Garder sans publier')} onPress={() => clip.answer('keep')} />
        <Row picture={<Icon name="quit" />} title={t('Effacer ce clip')} onPress={() => clip.answer('erase')} />
      </div>
    </>
  )
}

function DownloadPage(): ReactElement {
  const { downloads, games } = useMenuData()
  if (downloads.length === 0) return <p className="gm-say">{t('Rien ne s’installe en ce moment.')}</p>
  return (
    <div className="gm-list">
      {downloads.map((one, i) => {
        const cover = games.find((game) => game.id === one.id)?.coverFile
        return (
          <div key={one.id} className={`gm-row gm-row-tall${i === 0 ? ' is-first' : ''}`} tabIndex={0}>
            <span className="gm-row-pic is-cover">{cover ? <img src={`cover://img/${encodeURIComponent(cover)}`} alt="" draggable={false} /> : <Icon name="download" />}</span>
            <span className="gm-row-text">
              <b>{one.name}</b>
              <Line value={one.percent / 100} />
            </span>
            <span className="gm-row-end">{one.text}</span>
          </div>
        )
      })}
    </div>
  )
}

function QuitPage(): ReactElement {
  const { game, overHub } = useMenuData()
  if (overHub) {
    return (
      <>
        <p className="gm-say">{t('Gamer Room se ferme. Ce qui se télécharge continue dans Steam et les autres.')}</p>
        <div className="gm-words">
          <Word first onPress={() => void window.api.overlayAction('resume')}>
            {t('Rester')}
          </Word>
          <Word danger onPress={() => void window.api.overlayAction('quit-app')}>
            {t('Quitter Gamer Room')}
          </Word>
        </div>
      </>
    )
  }
  return (
    <>
      <p className="gm-say">{t('Pense à sauvegarder dans {jeu} d’abord. Gamer Room ferme sa fenêtre, comme avec sa croix.', { jeu: game?.name ?? t('le jeu') })}</p>
      <div className="gm-words">
        <Word first onPress={() => void window.api.overlayAction('resume')}>
          {t('Rester')}
        </Word>
        <Word danger onPress={() => void window.api.overlayAction('quit')}>
          {t('Quitter le jeu')}
        </Word>
      </div>
    </>
  )
}
