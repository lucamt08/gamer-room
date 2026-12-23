// La page MAGASIN du hub (DA principale) : à droite des jeux (gâchette RT, hubPages.ts), en plein écran.
// Trouver un jeu à acheter, et voir où il est le moins cher. Gamer Room n'achète rien : « Acheter ici » ouvre le
// magasin (Steam, ou le navigateur du joueur) dans le panneau des fenêtres (docs/fonctionnalites/magasin.md).
//
// Ce qu'on voit :
//  - en haut à droite, la GRANDE IMAGE du jeu choisi, qui s'efface dans le fond animé (ShopHero.tsx) ;
//  - à gauche, le jeu choisi en grand : son nom, sa réduction, son prix, où (ShopSpotlight.tsx) ;
//  - en dessous, les CATÉGORIES (Meilleurs prix, Clés en promo, Promos, Populaires, À venir, Gratuits) et la recherche ;
//  - puis les RANGÉES de cartes (ShopRows.tsx), une par famille de jeux, toutes à la suite : on descend de l'une à
//    l'autre sans changer d'écran, la catégorie suit toute seule.
// A (ou un clic) sur une carte ouvre la FICHE du jeu par-dessus (components/ShopGameView.tsx, la même que dans la
// fenêtre des DA de test) : ses infos et tous les endroits où l'acheter, le moins cher d'abord.
//
// À la manette : croix / stick = parcourir ; LB / RB = catégorie précédente / suivante ; clic du stick gauche (L3) =
// rechercher (clavier virtuel) ; A = la fiche ; B = effacer la recherche, puis retour aux jeux. Tout en haut, Haut
// monte dans le bandeau (c'est App.tsx qui le fait : on répond false). Dans la fiche : shopSheetNav.ts.
// Les données (accueil du magasin, recherche, fiche) : components/useShop.ts.
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import type { Game, ShopGame } from '@shared/types'
import { locale, t } from '@shared/i18n'
import { useLanguage } from '../i18n/language'
import ControlHints from '../components/ControlHints'
import PadGlyph from '../components/PadGlyph'
import ShopGameView from '../components/ShopGameView'
import { timeAgo } from '../components/NewsCards'
import { useShop } from '../components/useShop'
import { SCROLL_STEP, focusSheetStart, shopSheetNav, useStepScroll } from '../components/shopSheetNav'
import { handleModalNav } from '../input/focusNav'
import { useInputMode } from '../input/inputMode'
import { openVirtualKeyboard } from '../input/virtualKeyboard'
import type { PageAction } from './hubPages'
import ShopHero from './ShopHero'
import ShopSpotlight from './ShopSpotlight'
import ShopRows, { VISIBLE_CARDS, type RowPlace, type ShopRow } from './ShopRows'
import '../components/shop.css'
import './pages.css'
import './shopPage.css'

/** Deux crans de molette plus proches que ça (ms) ne comptent que pour un (une rangée à la fois). */
const WHEEL_GAP_MS = 240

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

/**
 * Le sur-titre du jeu choisi : sa catégorie, puis sa rangée (« Clés en promo · Les clés les moins chères… »).
 * Quand le nom de la rangée dit déjà la catégorie (« Meilleurs prix » et « Meilleurs prix du moment »), il est
 * seul : on ne lit pas deux fois la même chose.
 */
function eyebrowOf(row: ShopRow): string {
  const plain = (text: string): string => text.trim().toLocaleLowerCase(locale())
  return plain(row.label).includes(plain(row.tabLabel)) ? row.label : `${row.tabLabel} · ${row.label}`
}

export default function ShopPage({ active, library, request, actionRef, onMessage, onTick }: Props) {
  // Rien n'est demandé à Internet avant la 1re visite de la page
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    if (active) setSeen(true)
  }, [active])
  const shop = useShop(library, onMessage, seen)
  const { home, loading, load, query, setQuery, results, searchMode, open, owned } = shop
  const padUi = useInputMode() === 'pad'

  // Les rangées : toutes les familles de tous les onglets, à la suite (une recherche : ses résultats, seuls)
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
            games: section.games
          }))
      ),
    [home]
  )
  const text = query.trim()
  const lang = useLanguage()
  const rows = useMemo<ShopRow[]>(
    () =>
      searchMode
        ? results?.length
          ? [{ id: 'search', tab: 'search', tabLabel: t('Recherche'), label: t('Résultats pour « {text} »', { text }), games: results }]
          : []
        : homeRows,
    [searchMode, results, homeRows, text, lang]
  )
  /** Les catégories (les onglets du magasin qui ont au moins une rangée), dans l'ordre. */
  const tabs = useMemo(() => {
    const list: { id: string; label: string; first: number }[] = []
    homeRows.forEach((item, index) => {
      if (!list.some((tab) => tab.id === item.tab)) list.push({ id: item.tab, label: item.tabLabel, first: index })
    })
    return list
  }, [homeRows])

  // Le choix : la rangée (celle d'avant la recherche est retenue), et dans chaque rangée la carte et la 1re visible
  const [row, setRow] = useState(0)
  const [places, setPlaces] = useState<Record<string, RowPlace>>({})
  const at = searchMode ? 0 : Math.min(row, Math.max(0, rows.length - 1))
  const current: ShopRow | undefined = rows[at]
  const place = (current && places[current.id]) || { col: 0, shift: 0 }
  const col = current ? Math.min(place.col, current.games.length - 1) : 0
  const game: ShopGame | null = current?.games[col] ?? null

  /** Choisit la carte `colIndex` de la rangée `rowIndex` ; la rangée glisse juste assez pour la montrer. */
  const choose = (rowIndex: number, colIndex: number, sound = true): void => {
    const target = rows[rowIndex]
    if (!target) return
    const last = target.games.length - 1
    const next = Math.max(0, Math.min(last, colIndex))
    const old = places[target.id] ?? { col: 0, shift: 0 }
    let shift = old.shift
    if (next < shift) shift = next
    if (next > shift + VISIBLE_CARDS - 1) shift = next - (VISIBLE_CARDS - 1)
    shift = Math.max(0, Math.min(shift, last - (VISIBLE_CARDS - 1)))
    const moved = rowIndex !== at || next !== col
    if (old.col !== next || old.shift !== shift) setPlaces((all) => ({ ...all, [target.id]: { col: next, shift } }))
    if (!searchMode && rowIndex !== row) setRow(rowIndex)
    if (moved && sound) onTick()
  }
  /** Va à la rangée `rowIndex`, sur la carte qu'on y avait choisie. */
  const goToRow = (rowIndex: number): void => {
    const target = rows[rowIndex]
    if (target) choose(rowIndex, places[target.id]?.col ?? 0)
  }
  /** Catégorie précédente / suivante (LB / RB) : sa première rangée. Pendant une recherche : on la quitte. */
  const stepTab = (step: -1 | 1): void => {
    if (searchMode) return setQuery('')
    const index = tabs.findIndex((tab) => tab.id === current?.tab)
    const next = tabs[index + step]
    if (next) goToRow(next.first)
  }
  const lastWheel = useRef(0)
  const wheelRow = (step: 1 | -1): void => {
    const now = performance.now()
    if (now - lastWheel.current < WHEEL_GAP_MS) return
    lastWheel.current = now
    goToRow(at + step)
  }

  // --- La fiche d'un jeu, par-dessus les rangées ---
  const pageRef = useRef<HTMLElement>(null)
  const sheetBoxRef = useRef<HTMLDivElement>(null)
  const sheetRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const scrollSheet = useStepScroll(() => sheetBoxRef.current)
  /** Dernière offre choisie avant d'aller lire le texte de la fiche (Gauche y revient) */
  const lastOffer = useRef<HTMLElement | null>(null)

  // Carte choisie ailleurs dans le hub : sa fiche s'ouvre tout de suite
  useEffect(() => {
    if (request) shop.openGame(request.game)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request?.id])

  // Fiche ouverte : elle part d'en haut, et le focus va sur le meilleur prix dès que les prix arrivent (sauf si le
  // joueur a déjà bougé). Sinon (rangées) : plus rien n'a le focus, la carte choisie est un simple numéro.
  const offersReady = !!open?.page
  const openId = open?.card.id
  useEffect(() => {
    sheetBoxRef.current?.scrollTo({ top: 0 })
  }, [openId])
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
      // La fiche d'un jeu est ouverte : tout se passe dedans, B revient aux rangées
      if (open) {
        if (action === 'nextLetter' || action === 'prevLetter') {
          scrollSheet(action === 'nextLetter' ? SCROLL_STEP : -SCROLL_STEP)
          return true
        }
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
          choose(at, col + (action === 'right' ? 1 : -1))
          return true
        case 'down':
          goToRow(at + 1)
          return true
        case 'up':
          // (tout en haut : on répond false, App.tsx allume le bandeau)
          if (at === 0) return false
          goToRow(at - 1)
          return true
        case 'confirm':
        case 'details':
          if (game) shop.openGame(game)
          else if (!home && !loading) load(true)
          return true
        case 'prevLibrary':
        case 'nextLibrary':
          stepTab(action === 'nextLibrary' ? 1 : -1)
          return true
        case 'search':
          if (!input) return true
          input.focus({ preventScroll: true })
          // (à la manette : le clavier virtuel)
          if (key === undefined) openVirtualKeyboard(input)
          return true
        case 'back':
          // (une recherche en cours : B l'efface ; sinon false, App.tsx ramène aux jeux)
          if (!query) return false
          setQuery('')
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

  const hints = open
    ? [
        { pad: 'face-down' as const, keys: [t('Entrée'), 'clic'], label: t('Acheter ici') },
        { pad: 'stick-right' as const, keys: ['molette'], label: t('Faire défiler') },
        { pad: 'face-right' as const, keys: [t('Échap')], label: t('Retour au magasin') }
      ]
    : [
        { pad: 'dpad' as const, keys: ['↑↓←→'], label: t('Parcourir') },
        game && { pad: 'face-down' as const, keys: [t('Entrée'), 'clic'], label: t('Voir les prix') },
        tabs.length > 1 && { pad: 'lb-rb' as const, keys: [t('Tab')], label: t('Catégories') },
        { pad: 'stick-left-click' as const, keys: [t('Ctrl+F')], label: t('Rechercher') },
        { pad: 'face-right' as const, keys: [t('Échap')], label: query ? t('Effacer la recherche') : t('Retour aux jeux') }
      ]

  /** Le texte au milieu quand il n'y a pas de rangée à montrer. */
  const emptyText = (): string | null => {
    if (rows.length > 0) return null
    if (searchMode) return results ? t('Aucun jeu à vendre trouvé pour « {text} ».', { text }) : t('Recherche de « {text} »…', { text })
    if (loading || !seen) return t('Ouverture du magasin…')
    return t('Rien à afficher pour le moment (pas d’Internet, ou les magasins ne répondent pas).')
  }
  const empty = emptyText()

  return (
    <section
      ref={pageRef}
      className={`hub-page hub-page-shop${active ? ' is-active' : ''}${open ? ' has-sheet' : ''}`}
      aria-label={t('Magasin')}
      aria-hidden={!active}
    >
      <ShopHero game={open?.card ?? game} />

      {/* Les rangées (elles restent dessous quand la fiche s'ouvre : on retrouve sa carte en revenant) */}
      <div className="shp-list">
        {game && current && (
          <ShopSpotlight
            game={game}
            eyebrow={eyebrowOf(current)}
            owned={owned(game)}
            onOpen={() => shop.openGame(game)}
          />
        )}

        <div className="shp-bar">
          <nav className="shp-tabs" aria-label={t('Catégories du magasin')}>
            {tabs.length > 1 && <span className="shp-tabs-key">{padUi ? <PadGlyph name="lb" size={18} /> : <kbd>{t('Maj+Tab')}</kbd>}</span>}
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                tabIndex={-1}
                className={`shp-tab${!searchMode && current?.tab === tab.id ? ' shp-tab-active' : ''}`}
                onClick={() => {
                  if (searchMode) setQuery('')
                  setRow(tab.first)
                }}
              >
                {tab.label}
              </button>
            ))}
            {searchMode && <span className="shp-tab shp-tab-active">{t('Recherche')}</span>}
            {tabs.length > 1 && <span className="shp-tabs-key">{padUi ? <PadGlyph name="rb" size={18} /> : <kbd>{t('Tab')}</kbd>}</span>}
          </nav>
          {/* (de quand datent les prix ; un clic les retélécharge) */}
          {home && !searchMode && (
            <button
              type="button"
              tabIndex={-1}
              className="shp-refresh"
              onClick={() => load(true)}
              disabled={loading}
              title={t('Retélécharger les prix')}
            >
              {loading ? t('Chargement…') : t('Prix mis à jour {timeAgo}', { timeAgo: timeAgo(home.fetchedAt) })}
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4h-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          )}
          <label className="shp-search">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
              <path d="M16 16l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <input
              ref={searchRef}
              type="search"
              tabIndex={-1}
              placeholder={t('Rechercher un jeu à acheter…')}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              // (Entrée : on quitte le champ, les flèches reviennent aux résultats)
              onKeyDown={(event) => event.key === 'Enter' && !event.nativeEvent.isComposing && event.currentTarget.blur()}
              aria-label={t('Rechercher un jeu à acheter')}
              data-vk-label={t('Rechercher un jeu à acheter')}
              spellCheck={false}
            />
            <span className="shp-search-key">{padUi ? <PadGlyph name="stick-left-click" size={18} /> : <kbd>{t('Ctrl+F')}</kbd>}</span>
          </label>
        </div>

        <ShopRows
          rows={rows}
          row={at}
          places={places}
          owned={owned}
          onPick={(rowIndex, colIndex) => rowIndex === at && choose(rowIndex, colIndex, false)}
          onOpen={(rowIndex, colIndex) => {
            // (clic dans la rangée du dessous : on y descend ; dans la rangée choisie : la fiche)
            if (rowIndex !== at) return choose(rowIndex, colIndex)
            choose(rowIndex, colIndex, false)
            const picked = rows[rowIndex]?.games[colIndex]
            if (picked) shop.openGame(picked)
          }}
          onStep={wheelRow}
        />
        {empty && <p className="hub-page-wait shp-wait">{empty}</p>}
      </div>

      {/* La fiche du jeu ouvert, par-dessus */}
      {open && (
        <div className="shp-sheet" ref={sheetBoxRef}>
          <ShopGameView
            ref={sheetRef}
            key={open.card.id}
            card={open.card}
            page={open.page}
            failed={open.failed}
            owned={owned({ name: open.page?.name ?? open.card.name, steamAppId: open.page?.steamAppId ?? open.card.steamAppId })}
            onBuy={shop.buy}
            onBack={shop.closeGame}
          />
        </div>
      )}

      {active && <ControlHints hints={hints} />}
    </section>
  )
}
