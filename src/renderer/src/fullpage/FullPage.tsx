// UNE PAGE EN PLEIN ÉCRAN, dans le hub : Musique, Amis, Son, Paramètres, les réglages d'un jeu, les téléchargements. Ce sont les boutons
// du hub qui l'ouvrent. Le bandeau reste : un autre mot change de page, « Jeux » y ramène. Elle est posée sur le fond animé, net, comme
// le Carnet et le Magasin. (Le menu sur le côté, c'est autre chose : ce qui se fait à la volée.)
//
// Ouverte, elle reçoit les touches d'App.tsx (`pageKeys`, pageState.ts). Ce qu'il y a dedans : panels/, les mêmes pages que dans le menu
// sur le côté, avec de la place.
import { useEffect, useRef, useState, type PointerEvent, type ReactElement } from 'react'
import { DEFAULT_LAYOUT } from '@shared/gameMenu'
import type { PageDetail, PageId } from '@shared/pages'
import type { Game } from '@shared/types'
import { t } from '@shared/i18n'
import ControlHints, { type ControlHint } from '../components/ControlHints'
import { MenuDataProvider, useMenuData } from '../gamemenu/data/menuData'
import { Icon } from '../gamemenu/icons'
import { quickAction, quickLabel } from '../gamemenu/menuItems'
import { Swap } from '../gamemenu/parts'
import type { PlayerHandle } from '../gamemenu/player/Player'
import { PlayerBox } from '../gamemenu/player/PlayerBox'
import { focusOptions, moveFocus } from '../input/focusNav'
import { isTextField } from '../input/virtualKeyboard'
import { FrameProvider, type Frame, type PageKeys } from '../panels/frame'
import { needsService } from '../panels/names'
import { cameFrom, forgetTrail, goBackPage, openPage, openVolet } from '../panels/openPage'
import { navigatePage, takeFirst, takeFirstSoon } from '../panels/pageNav'
import { useSetting } from '../settingsStore'
import DownloadsPage from './DownloadsPage'
import FriendsPage from './FriendsPage'
import GamePage from './GamePage'
import { byMouseNow, closePage, fillScreen, goToWords, isOnWords, pageKeys, useFullPage, type ShownPage } from './pageState'
import { turnsHere } from './parts'
import ServicePage from './ServicePage'
import SettingsPage from './SettingsPage'
import SoundPage from './SoundPage'
import './fullPage.css'

interface Asks {
  /** Carnet, Jeux, Magasin : la page d'à côté (gâchettes). */
  onTab: (step: 1 | -1) => void
  /** Rechercher un jeu. */
  onSearch: () => void
  /** Un jeu qui s'installe : où il en est, de quoi l'arrêter. */
  onDownload: (gameId: string) => void
}
interface Props extends Asks {
  games: Game[]
  /** La partie qui attend, en pause, derrière le hub. */
  playing: Game | undefined
}

export default function FullPage({ games, playing, ...asks }: Props): ReactElement | null {
  const { page } = useFullPage()
  const kind = useSetting('gameMenu') ?? 'volet'
  const layout = useSetting('gameMenuLayout') ?? DEFAULT_LAYOUT
  if (!page) return null
  return (
    <MenuDataProvider info={{ overHub: true, game: playing, menu: { kind, layout } }} kind={kind} layout={layout} games={games} inHub>
      <Page shown={page} {...asks} />
    </MenuDataProvider>
  )
}

/** Les pages, dans l'ordre des mots du bandeau. */
const WORDS: PageId[] = ['music', 'friends', 'volume', 'settings']

function Content({ id, onDownload }: { id: PageId } & Pick<Asks, 'onDownload'>): ReactElement | null {
  switch (id) {
    case 'friends':
      return <FriendsPage />
    case 'volume':
      return <SoundPage />
    case 'settings':
      return <SettingsPage />
    case 'service':
      return <ServicePage />
    case 'game':
      return <GamePage />
    case 'download':
      return <DownloadsPage onPick={onDownload} />
    default:
      return null
  }
}

function Page({ shown, onTab, onSearch, onDownload }: Asks & { shown: ShownPage }): ReactElement {
  const data = useMenuData()
  const { open, onWords, peeking } = useFullPage()
  // (choisie une fois pour toutes à l'ouverture : se connecter à un service ne fait pas changer de page sous les yeux)
  const view = useRef<{ count: number; page: PageId; detail: PageDetail } | null>(null)
  if (view.current?.count !== shown.count && (shown.id !== 'music' || data.music.known)) {
    view.current = { count: shown.count, page: shown.id === 'music' && needsService(data) ? 'service' : shown.id, detail: shown.detail ?? {} }
  }
  const page = view.current?.page ?? null
  const count = view.current?.count ?? 0
  const words: PageId[] = data.downloads.length > 0 ? ['download', ...WORDS] : WORDS
  // (« Ta musique », le choix du service, est un pas de plus dans « Musique »)
  const at = words.indexOf(page === 'service' || !page ? 'music' : page)

  const body = useRef<HTMLDivElement>(null)
  const player = useRef<PlayerHandle | null>(null)
  const keys = useRef<PageKeys | null>(null)
  const byMouse = useRef(byMouseNow())
  const [mouse, setMouse] = useState(byMouse.current)
  const setByMouse = (yes: boolean): void => {
    byMouse.current = yes
    setMouse(yes)
  }

  // Elle n'arrive qu'une fois dessinée (et s'en va tout de suite)
  const [there, setThere] = useState(false)
  useEffect(() => {
    if (!open) return setThere(false)
    const id = requestAnimationFrame(() => setThere(true))
    return () => cancelAnimationFrame(id)
  }, [open])
  const [full, setFull] = useState(false)
  const fill = (yes: boolean): void => {
    setFull(yes)
    fillScreen(yes)
  }
  useEffect(() => fill(false), [count])

  const close = (): void => {
    // (rien de relié : « Musique » montrerait encore le choix du service)
    const same = page === 'service' && needsService(data) && cameFrom() === 'music'
    if (!same && goBackPage()) return
    forgetTrail()
    void closePage()
  }
  const hop = (step: 1 | -1): void => openPage(at < 0 ? words[0] : words[(at + step + words.length) % words.length])
  const toWords = (): void => {
    if (at < 0) return // (les réglages d'un jeu : ils n'ont pas de mot dans le bandeau)
    goToWords(true)
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  }

  const volet = (): void => openVolet(!!data.social?.invite)
  /** X coupe le son, ou le micro : le même geste que dans le menu sur le côté. */
  const quick = page === 'friends' || page === 'volume' ? page : null
  const act: PageKeys = (action, key) => {
    // (« Voir mon hub » : n'importe quelle touche ramène aux réglages)
    if (peeking) return keys.current?.(action, key)
    // (une main sur la souris, l'autre sur Échap : on reste à la souris)
    if (action !== 'letter' && !(action === 'back' && byMouse.current)) setByMouse(false)
    if (action === 'menu') return volet()
    if (action === 'pagePrev' || action === 'pageNext') return onTab(action === 'pageNext' ? 1 : -1)
    if (action === 'settings') return page === 'settings' ? undefined : openPage('settings')
    if (onWords) {
      const next = words[at + (action === 'right' ? 1 : -1)]
      if ((action === 'left' || action === 'right') && next) {
        openPage(next)
        goToWords(true)
      } else if (action === 'down' || action === 'confirm') {
        goToWords(false)
        if (page !== 'music') takeFirst(body.current, null)
      } else if (action === 'back') close()
      return
    }
    if (action === 'prevLibrary' || action === 'nextLibrary') {
      if (page === 'music' && player.current?.act(action, key) === undefined) return
      return hop(action === 'nextLibrary' ? 1 : -1)
    }
    if (page === 'music') {
      const did = player.current?.act(action, key)
      return did === false && action === 'letter' && key === 'm' ? volet() : did
    }
    if (keys.current?.(action, key)) return
    if (action === 'letter') return key === 'm' ? volet() : false
    if (action === 'search') return onSearch()
    if (action === 'back') return close()
    if (action === 'cover') return quick ? void quickAction(quick, data) : undefined
    const here = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const arrow = action === 'up' || action === 'down' || action === 'left' || action === 'right'
    if ((arrow || action === 'confirm') && !(here && body.current?.contains(here))) return takeFirst(body.current, null)
    if (here && arrow) {
      const turns = (action === 'left' || action === 'right') && turnsHere(here)
      if (!turns) {
        if (!moveFocus(body.current!, here, action, false) && action === 'up') toWords()
        return
      }
    }
    navigatePage(body.current, action)
  }
  const latest = useRef(act)
  latest.current = act
  useEffect(() => {
    const mine: PageKeys = (action, key) => latest.current(action, key)
    pageKeys.current = mine
    return () => {
      if (pageKeys.current === mine) pageKeys.current = null
    }
  }, [])

  const hover = (event: PointerEvent): void => {
    if (!event.movementX && !event.movementY) return
    if (!byMouse.current) setByMouse(true)
    if (page === 'music') return
    const one = (event.target as HTMLElement).closest<HTMLElement>('button:not(.gm-back), input, [tabindex="0"]')
    const here = document.activeElement
    // (on écrit : la souris qui passe ne fait pas quitter le champ ; et passer sur un champ ne fait pas écrire dedans)
    if (one && here !== one && !isTextField(here) && !isTextField(one) && body.current?.contains(one)) one.focus({ ...focusOptions(), preventScroll: true })
  }

  const frame: Frame = {
    large: true,
    inGame: false,
    detail: view.current?.detail ?? {},
    leave: close,
    climb: toWords,
    byMouse: () => byMouse.current,
    keys,
    arrive: (root, kept, still) => {
      if (body.current && !still) body.current.scrollTop = 0
      const aimed = kept ? root?.querySelector<HTMLElement>(`[data-k="${CSS.escape(kept)}"]`) : null
      aimed?.scrollIntoView({ block: still ? 'nearest' : 'center' })
      if (!isOnWords()) takeFirstSoon(() => body.current, () => byMouse.current, root, kept)
    }
  }
  const cuts = quick && quickLabel(quick, data)
  const legend: (ControlHint | false)[] = onWords
    ? [
        { pad: 'dpad-h', keys: ['←→'], label: t('Autre page') },
        { pad: 'face-down', keys: [t('Entrée')], label: t('Entrer') },
        { pad: 'face-right', keys: [t('Échap')], label: t('Revenir') }
      ]
    : [
        !!cuts && { pad: 'face-left', keys: ['C'], label: cuts },
        { pad: 'lb-rb', keys: ['Tab'], label: t('Autre page') },
        { pad: 'menu', keys: ['M'], label: t('Menu') },
        { pad: 'face-right', keys: [t('Échap')], label: t('Revenir') }
      ]
  return (
    <div className={`gm fp is-open${there && open ? ' is-there' : ''}${full ? ' is-full' : ''}${mouse ? ' with-mouse' : ''}`} onPointerMove={hover}>
      <Swap id={`${page}-${count}`} out={130} className="fp-swap">
        {page === 'music' ? (
          <div className="fp-music">
            <button type="button" className="gm-back fp-back-arrow" tabIndex={-1} aria-label={t('Revenir')} onClick={() => void player.current?.act('back')}>
              <Icon name="left" />
            </button>
            <PlayerBox player={player} byMouse={byMouse} onClose={close} onHop={hop} onLarge={fill} />
          </div>
        ) : (
          page && (
            <div ref={body} className={`fp-body pn is-${page}`}>
              <div className="fp-in">
                <FrameProvider value={frame}>
                  <Content id={page} onDownload={onDownload} />
                </FrameProvider>
              </div>
            </div>
          )
        )}
      </Swap>
      {(page !== 'music' || onWords) && <ControlHints hints={legend} />}
      {data.notice && (
        <p className="gm-notice is-on" role="status">
          {data.notice}
        </p>
      )}
    </div>
  )
}
