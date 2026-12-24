// La page MAGASIN du hub (DA principale) : à droite des jeux (gâchette RT, hubPages.ts), en plein écran.
// Trouver un jeu à acheter, et voir où il est le moins cher. Gamer Room n'achète rien : « Acheter chez… » ouvre le
// magasin (Steam, ou le navigateur du joueur) dans le panneau des fenêtres (docs/fonctionnalites/magasin.md).
//
// Ce qu'on voit :
//  - le jeu REGARDÉ, en grand : son image dans tout le haut de l'écran (ShopHero.tsx), son nom et son prix
//    (ShopSpotlight.tsx) ;
//  - les CATÉGORIES (components/wordTabs) et la recherche ;
//  - les LIGNES de cartes (ShopRows.tsx), une par famille de jeux, l'une sous l'autre. « Tout voir », à côté du nom d'une
//    ligne, la DÉPLOIE sur toute la page ; « Replier » la referme. Déployée, elle se prolonge à mesure qu'on descend
//    (useShopMore.ts).
// A (ou un clic) sur une carte ouvre la FICHE du jeu par-dessus (ShopSheet.tsx) : où l'acheter, le moins cher d'abord.
// Pendant que ça charge, la place de chaque chose est déjà dessinée (shopGhosts.ts), et une lumière la dévoile
// (shopLight.ts).
//
// Tout ce qui bouge est dans shopStage.ts (et shopPointer.ts pour la souris). React ne tient que ce qui s'écrit : la
// ligne où l'on est (l'onglet allumé), le jeu regardé, la recherche, la fiche.
//
// À la manette : croix / stick = parcourir ; LB / RB = catégorie précédente / suivante ; Y (E au clavier) = déployer,
// replier ; clic du stick gauche (L3) = rechercher (clavier virtuel) ; A = la fiche ; B = replier, effacer la recherche,
// puis retour aux jeux. Tout en haut, Haut monte dans le bandeau (c'est App.tsx qui le fait : on répond false). Dans la
// fiche : shopSheetNav.ts. Les données (accueil du magasin, recherche, fiche) : components/useShop.ts.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import type { Game, ShopGame } from '@shared/types'
import { t } from '@shared/i18n'
import ControlHints from '../components/ControlHints'
import PadGlyph from '../components/PadGlyph'
import { useShop, type ShopOpen } from '../components/useShop'
import { SCROLL_STEP, focusSheetStart, shopSheetNav, useStepScroll } from '../components/shopSheetNav'
import WordTabs from '../components/wordTabs/WordTabs'
import { handleModalNav } from '../input/focusNav'
import { useInputMode } from '../input/inputMode'
import { openVirtualKeyboard } from '../input/virtualKeyboard'
import type { PageAction } from './hubPages'
import { ShopBig, ShopCardsLayer, ShopNamesLayer, type ShopRow } from './ShopRows'
import ShopSheet, { type SheetSource } from './ShopSheet'
import ShopSpotlight from './ShopSpotlight'
import { NO_GAME, OPENING_ROWS, SEARCHING_ROWS } from './shopGhosts'
import { preparePictures } from './shopPictures'
import { ShopPointer } from './shopPointer'
import { ShopStage, type StageView } from './shopStage'
import { useShopMore } from './useShopMore'
import './pages.css'
import './shopPage.css'
import './shopSheet.css'
import './shopLoading.css'

/** Les cartes changent (recherche, nouveaux prix) : elles s'effacent d'abord (ms ; shopPage.css, .is-swapping) */
const SWAP_MS = 150
/** Prix plus vieux que ça (ms) : redemandés tout seuls en revenant sur la page (le main les garde aussi 15 min) */
const PRICES_STAY_MS = 15 * 60_000

interface Props {
  /** La page est affichée (sinon elle est rangée à droite, et ne fait rien). */
  active: boolean
  /** La bibliothèque du joueur : les jeux qu'il a déjà sont marqués. */
  library: Game[]
  /** Un jeu à ouvrir tout de suite (carte choisie ailleurs dans le hub). `id` change à chaque demande. */
  request: { game: ShopGame; id: number } | null
  /** Rempli par la page : App.tsx lui passe d'abord les boutons de la manette / du clavier. */
  actionRef: MutableRefObject<PageAction | null>
  /** Message en bas de l'écran (ex. offre périmée). */
  onMessage: (text: string) => void
  /** Petit « tic » quand le choix bouge (le son du défilement, s'il est activé). */
  onTick: () => void
}

/** Ce qui est posé dans la page : des lignes, ou une grille (les résultats d'une recherche). */
interface Content {
  rows: ShopRow[]
  flat: boolean
  /** Rien que des places vides : on attend Internet. */
  empty?: boolean
}
/** (toujours les mêmes objets : la page ne les repose pas à chaque dessin) */
const OPENING: Content = { rows: OPENING_ROWS, flat: false, empty: true }
const SEARCHING: Content = { rows: SEARCHING_ROWS, flat: true, empty: true }
const NOTHING_FOUND: Content = { rows: [], flat: true }

export default function ShopPage({ active, library, request, actionRef, onMessage, onTick }: Props) {
  // Rien n'est demandé à Internet avant la 1re visite de la page
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    if (active) setSeen(true)
  }, [active])
  const shop = useShop(library, onMessage, seen)
  const { home, loading, load, query, setQuery, results, searchMode, open, owned } = shop
  const padUi = useInputMode() === 'pad'

  // On revient sur la page et les prix ont vieilli : ils sont redemandés sans rien toucher
  useEffect(() => {
    if (active && home && !loading && Date.now() - home.fetchedAt > PRICES_STAY_MS) load(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active])

  // Les lignes : toutes les familles de tous les onglets, à la suite (une recherche : ses résultats, seuls)
  const homeRows = useMemo<ShopRow[]>(
    () =>
      (home?.tabs ?? []).flatMap((tab) =>
        tab.sections
          .filter((section) => section.games.length > 0)
          .map((section) => ({
            id: `${tab.id}/${section.id}`,
            tab: tab.id,
            tabLabel: tab.label,
            label: section.label,
            hint: section.hint,
            games: section.games,
            list: section.more ? section.id : undefined
          }))
      ),
    [home]
  )
  // (les grandes images qui manquent : demandées tout de suite, pour qu'elles soient là quand on arrive sur le jeu)
  useEffect(() => preparePictures(homeRows.flatMap((row) => row.games)), [homeRows])
  const opening = !home && (loading || !seen)
  const wanted = useMemo<Content>(() => {
    if (!searchMode) return opening ? OPENING : { rows: homeRows, flat: false }
    if (!results) return SEARCHING
    return results.length ? { rows: [{ id: 'search', tab: 'search', tabLabel: t('Rechercher'), label: t('Résultats'), games: results }], flat: true } : NOTHING_FOUND
  }, [searchMode, results, homeRows, opening])
  // Ce qui est à l'écran s'efface avant d'être remplacé. (Des places vides, non : les jeux y prennent place.)
  const [content, setContent] = useState<Content>(wanted)
  const changing = content !== wanted
  const swapping = changing && !(content.empty && wanted.flat === content.flat && wanted.rows.length > 0)
  useEffect(() => {
    if (!changing) return
    // (moins de résultats que de places vides : celles en trop s'effacent d'abord)
    const found = wanted.rows[0]?.games.length ?? 0
    const undo = !swapping && content === SEARCHING && found < content.rows[0].games.length ? stageRef.current?.fadeExtra(found, SWAP_MS) : undefined
    const timer = setTimeout(() => setContent(wanted), undo || (swapping && content.rows.length) ? SWAP_MS : 0)
    return () => {
      clearTimeout(timer)
      undo?.()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [changing, wanted])

  /** Les catégories (les onglets du magasin qui ont au moins une ligne), et leur première ligne. */
  const tabs = useMemo(() => {
    const list: { id: string; label: string; first: number }[] = []
    homeRows.forEach((item, index) => {
      if (!list.some((tab) => tab.id === item.tab)) list.push({ id: item.tab, label: item.tabLabel, first: index })
    })
    return list
  }, [homeRows])

  // --- La scène : elle place les cartes, et dit où l'on en est ---
  const [view, setView] = useState<StageView>({ row: 0, open: false, feature: null, look: 'cut' })
  const pageRef = useRef<HTMLElement>(null)
  const stageBoxRef = useRef<HTMLDivElement>(null)
  const backRef = useRef<HTMLDivElement>(null)
  const cardsRef = useRef<HTMLDivElement>(null)
  const namesRef = useRef<HTMLDivElement>(null)
  const spotRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const searchBoxRef = useRef<HTMLLabelElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const stageRef = useRef<ShopStage | null>(null)
  const pointerRef = useRef<ShopPointer | null>(null)
  /** La carte d'où part la fiche ouverte (null : elle vient d'un autre endroit du hub) */
  const source = useRef<SheetSource | null>(null)

  // La suite des lignes déployées : demandée en approchant du bout (la ligne garde ses places vides en attendant)
  const lookAgain = useCallback(() => stageRef.current?.wake(), [])
  const { version, load: loadMore, extend } = useShopMore(lookAgain)
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set())
  const openRow = view.open ? content.rows[view.row]?.id : undefined
  useEffect(() => {
    if (openRow) setOpened((list) => (list.has(openRow) ? list : new Set(list).add(openRow)))
  }, [openRow])
  const rows = useMemo(
    () => content.rows.map((row) => extend(row, opened.has(row.id))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [content, opened, version, extend]
  )
  /** Ce que la scène a déjà reçu */
  const placed = useRef<Content | null>(null)

  useLayoutEffect(() => {
    const stage = new ShopStage({
      page: pageRef.current!,
      stage: stageBoxRef.current!,
      back: backRef.current!,
      cards: cardsRef.current!,
      names: namesRef.current!,
      spotlight: spotRef.current!,
      bar: barRef.current!,
      search: searchBoxRef.current!
    })
    const pointer = new ShopPointer(stage)
    stage.onView = setView
    stageRef.current = stage
    pointerRef.current = pointer
    return () => {
      pointer.dispose()
      stage.dispose()
      stageRef.current = pointerRef.current = placed.current = null
    }
  }, [])
  // (les fonctions reçues changent à chaque dessin : la scène appelle toujours les dernières)
  useLayoutEffect(() => {
    const stage = stageRef.current!
    stage.frozen = !!open
    stage.onTick = onTick
    stage.onNearEnd = (row) => loadMore(content.rows[row])
    stage.onOpen = (card) => {
      const hero = card.isBig ? card.image.querySelector<HTMLElement>('.shp-picture:last-child') : null
      const url = hero?.dataset.url ?? card.picture?.src
      source.current = { card: card.el, image: card.image, picture: url ? { url, small: hero ? !!hero.dataset.small : true } : null }
      shop.openGame(card.game)
    }
  })
  useLayoutEffect(() => {
    const stage = stageRef.current!
    if (placed.current === content) stage.addCards(rows)
    else stage.setRows(rows, content.flat, content.empty)
    placed.current = content
  }, [content, rows])
  useEffect(() => {
    if (!active) pointerRef.current?.release()
  }, [active])
  const toggle = useCallback((row: number) => stageRef.current?.toggle(row), [])

  const tabIndex = content.flat || content.empty || searchMode ? -1 : tabs.findIndex((tab) => tab.id === content.rows[view.row]?.tab)
  /** Montre une catégorie : sa première ligne. Pendant une recherche : on la quitte. */
  const showTab = (index: number): void => {
    const tab = tabs[index]
    if (!tab) return
    // (un onglet ne prend pas le focus : sans ça, on continuerait d'écrire dans la recherche)
    searchRef.current?.blur()
    if (query) {
      stageRef.current?.comeBackTo(tab.first, homeRows[tab.first].id)
      setQuery('')
    } else stageRef.current?.showRow(tab.first)
  }

  // --- La fiche d'un jeu, par-dessus les lignes ---
  const sheetRef = useRef<HTMLDivElement>(null)
  const sheetBoxRef = useRef<HTMLDivElement>(null)
  const scrollSheet = useStepScroll(() => sheetBoxRef.current)
  const lastOffer = useRef<HTMLElement | null>(null)
  /** La fiche qu'on vient de fermer, le temps que son image retourne à sa place */
  const [lastSheet, setLastSheet] = useState<ShopOpen | null>(null)
  useEffect(() => {
    if (open) setLastSheet(open)
  }, [open])
  const sheet = open ?? lastSheet

  // Carte choisie ailleurs dans le hub : sa fiche s'ouvre tout de suite
  useEffect(() => {
    if (!request) return
    source.current = null
    shop.openGame(request.game)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request?.id])

  // Fiche ouverte : le focus va sur le meilleur prix dès que les prix arrivent (sauf si le joueur a déjà bougé). Sinon :
  // plus rien n'a le focus, la carte choisie est tenue par la scène.
  const offersReady = !!open?.page
  useEffect(() => {
    if (!active) return
    if (open) return focusSheetStart(sheetRef.current)
    const focused = document.activeElement
    if (focused instanceof HTMLElement && focused !== document.body && focused !== searchRef.current) focused.blur()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, !!open, offersReady])

  // Les boutons de la manette / du clavier (donnés par App.tsx tant que la page est affichée)
  useEffect(() => {
    if (!active) return
    actionRef.current = (action, key): boolean => {
      const stage = stageRef.current
      if (!stage) return false
      // La fiche d'un jeu est ouverte : tout se passe dedans, B revient aux lignes
      if (open) {
        if (action === 'nextLetter' || action === 'prevLetter') {
          scrollSheet(action === 'nextLetter' ? SCROLL_STEP : -SCROLL_STEP)
          return true
        }
        // (les prix chargent encore, et le seul bouton est « Magasin » : un 2e appui trop rapide refermerait la fiche)
        if (action === 'confirm' && !open.page && !open.failed) return true
        if (shopSheetNav(action, sheetRef.current, scrollSheet, lastOffer)) return true
        if (action === 'back') shop.closeGame()
        else handleModalNav(sheetBoxRef.current, action)
        return true
      }
      // On écrit dans la recherche (clavier) : Bas ou Haut en sortent, Échap l'efface
      const input = searchRef.current
      if (input && document.activeElement === input) {
        if (action === 'back' && query) setQuery('')
        input.blur()
        if (key !== undefined) return true
      }
      switch (action) {
        case 'left':
        case 'right':
        case 'up':
        case 'down':
          // (tout en haut, Haut répond false : App.tsx allume le bandeau)
          return stage.move(action) || action !== 'up'
        case 'confirm':
        case 'details':
          if (content.rows.length) stage.confirm()
          else if (!searchMode && !loading) load(true) // (rien n'est arrivé : on réessaie)
          return true
        case 'edit':
        case 'zoom':
          stage.toggle()
          return true
        case 'prevLibrary':
        case 'nextLibrary':
          if (query) setQuery('')
          else showTab(tabIndex + (action === 'nextLibrary' ? 1 : -1))
          return true
        case 'search':
          if (!input || opening) return true
          input.focus({ preventScroll: true })
          // (à la manette : le clavier virtuel)
          if (key === undefined) openVirtualKeyboard(input)
          return true
        case 'back':
          // (une recherche : B l'efface ; une ligne déployée : il la replie ; sinon false, App.tsx ramène aux jeux)
          if (query) setQuery('')
          else if (stage.isOpen) stage.close()
          else return false
          return true
        case 'nextLetter':
        case 'prevLetter':
          return true
        default:
          return false
      }
    }
    return () => {
      actionRef.current = null
    }
  })

  /** Ce qui est écrit quand il n'y a pas de jeu à montrer. */
  const nothing =
    content.rows.length > 0 || changing
      ? null
      : searchMode
        ? t('Aucun jeu à vendre trouvé pour « {text} ».', { text: query.trim() })
        : t('Rien à afficher pour le moment (pas d’Internet, ou les magasins ne répondent pas).')
  // Le Magasin s'ouvre : les catégories arrivent avec les jeux, dévoilées comme eux
  const isOpening = content === OPENING
  const [wasOpening, setWasOpening] = useState(false)
  useEffect(() => {
    if (isOpening) return setWasOpening(true)
    const timer = setTimeout(() => setWasOpening(false), 1100)
    return () => clearTimeout(timer)
  }, [isOpening])

  return (
    <section
      ref={pageRef}
      className={`hub-page hub-page-shop${active ? ' is-active' : ''}${open ? ' has-sheet' : sheet ? ' is-returning' : ''}${swapping ? ' is-swapping' : ''}${content.flat ? ' is-flat' : ''}${isOpening ? ' is-opening' : wasOpening ? ' was-opening' : ''}${padUi ? ' is-pad' : ''}`}
      aria-label={t('Magasin')}
      aria-hidden={!active}
      aria-busy={content.empty || undefined}
    >
      {/* (un clic ne donne pas le focus à une carte : Entrée doit continuer d'agir sur la page) */}
      <div
        className="shp-stage"
        ref={stageBoxRef}
        onMouseDown={(event) => {
          event.preventDefault()
          searchRef.current?.blur()
        }}
      >
        <ShopBig ref={backRef} game={view.feature} look={view.look} owned={owned} />
        <ShopCardsLayer ref={cardsRef} rows={rows} owned={owned} />
        <ShopNamesLayer ref={namesRef} rows={content.flat ? [] : content.rows} onToggle={toggle} />
      </div>
      <ShopSpotlight ref={spotRef} game={view.feature} owned={owned} atOnce={view.look === 'cut'} onOpen={() => stageRef.current?.confirm()} />

      <div className="shp-bar" ref={barRef}>
        <WordTabs className={`shp-tabs${tabIndex < 0 ? ' is-off' : ''}`} label={t('Catégories du magasin')} active={tabIndex} onPick={showTab} tabs={tabs} />
        <label className={`shp-search${query ? ' is-used' : ''}`} ref={searchBoxRef}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
            <path d="M16 16l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <input
            ref={searchRef}
            type="search"
            tabIndex={-1}
            placeholder={t('Rechercher')}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            // (Entrée : on quitte le champ, les flèches reviennent aux résultats)
            onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
            aria-label={t('Rechercher un jeu à acheter')}
            data-vk-label={t('Rechercher un jeu à acheter')}
            spellCheck={false}
          />
          <span className="shp-key">
            <PadGlyph name="stick-left-click" />
          </span>
        </label>
      </div>

      {nothing && (
        <div className="hub-page-wait shp-wait">
          <p>{nothing}</p>
          {!searchMode && (
            <button type="button" tabIndex={-1} className="shp-open" onClick={() => load(true)}>
              {t('Réessayer')}
            </button>
          )}
        </div>
      )}

      {/* La fiche du jeu ouvert, par-dessus */}
      {sheet && (
        <ShopSheet
          ref={sheetRef}
          key={sheet.card.id}
          open={sheet}
          leaving={!open}
          source={source.current}
          owned={owned({ name: sheet.page?.name ?? sheet.card.name, steamAppId: sheet.page?.steamAppId ?? sheet.card.steamAppId })}
          onBuy={shop.buy}
          onBack={shop.closeGame}
          onLeft={() => setLastSheet(null)}
          scrollRef={sheetBoxRef}
        />
      )}

      {/* (à la souris et au clavier, rien n'est écrit : on clique sur ce qu'on voit) */}
      {active && padUi && (
        <ControlHints
          hints={
            open
              ? [
                  { pad: 'face-down', label: t('Acheter ici') },
                  { pad: 'stick-right', label: t('Faire défiler') },
                  { pad: 'face-right', label: t('Retour au magasin') }
                ]
              : [
                  { pad: 'dpad', label: t('Parcourir') },
                  content.rows.length > 0 && !content.empty && { pad: 'face-down', label: t('Voir les prix') },
                  { pad: 'face-right', label: query ? t('Effacer la recherche') : view.open ? t('Replier') : t('Retour aux jeux') }
                ]
          }
        />
      )}
    </section>
  )
}
