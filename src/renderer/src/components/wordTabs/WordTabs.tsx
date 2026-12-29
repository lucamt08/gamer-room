// Des onglets « sans boîte » (choix d'Isaac, 22/12/2026) : de simples mots, et UN SEUL trait de couleur qui glisse sous
// celui qui est choisi. Le même dessin que « Jouer » (ActionRow.tsx). Sert aux bibliothèques, en haut du hub (App.tsx) ;
// fait pour servir ailleurs (catégories du Magasin…).
//  - À la souris et au clavier, aucune touche n'est écrite ; à la manette, une icône de chaque côté (LB / RB).
//  - Le petit nombre (combien de jeux) ne se voit que sur le mot choisi, ou sous la souris.
//  - Des onglets voisins marqués `grouped` tiennent dans un seul mot (`groupLabel`, « Launchers »), qui se déplie quand on
//    y arrive. Moins de trois : pas de groupe, on les voit.
//  - La molette, sur la rangée, passe à l'onglet d'à côté.
// Ce qui bouge : WordRow.ts. L'allure : wordTabs.css (les marges de la rangée sont son `padding`).

import { useLayoutEffect, useRef } from 'react'
import { useInputMode } from '../../input/inputMode'
import PadGlyph, { type PadGlyphName } from '../PadGlyph'
import type { RowAnchor } from './rowLayout'
import { GROUP_TAB, WordRow } from './WordRow'
import './wordTabs.css'

export interface WordTab {
  id: string
  label: string
  /** Une explication, au survol. */
  title?: string
  /** Petit nombre à côté du mot (combien de jeux) ; absent = rien. */
  count?: number
  /** Se range dans le groupe, avec ses voisins qui le sont aussi. */
  grouped?: boolean
  /**
   * Pas un vrai onglet : un bouton, au bout de la rangée (« + Ajouter un jeu »). Ni la molette ni LB / RB ne s'arrêtent dessus,
   * et on ne le voit pas à la manette (elle ne pourrait pas y aller).
   */
  extra?: boolean
}

interface Props {
  tabs: WordTab[]
  active: number
  onPick: (index: number) => void
  /** Pour les lecteurs d'écran : « Bibliothèques ». */
  label: string
  /** Le nom du groupe replié ; absent = pas de groupe. */
  groupLabel?: string
  /** Début de la rangée : à gauche (défaut) ou au milieu. */
  anchor?: RowAnchor
  /** Les icônes de la manette, avant et après la rangée. */
  padKeys?: [PadGlyphName, PadGlyphName]
  /** Classes en plus, sur la rangée et sur chaque onglet. */
  className?: string
  tabClassName?: string
}

const MIN_GROUP = 3

/** La plus longue suite d'onglets `grouped` voisins (il en faut au moins trois) : l'ordre du joueur ne change jamais. */
function findGroup(tabs: WordTab[]): { first: number; last: number } | null {
  let best: { first: number; last: number } | null = null
  let first = 0
  tabs.forEach((tab, i) => {
    if (!tab.grouped) first = i + 1
    else if (i - first + 1 >= MIN_GROUP && (!best || i - first > best.last - best.first)) best = { first, last: i }
  })
  return best
}

export default function WordTabs({
  tabs: everyTab,
  active,
  onPick,
  label,
  groupLabel,
  anchor = 'left',
  padKeys = ['lb', 'rb'],
  className = '',
  tabClassName = ''
}: Props) {
  const nav = useRef<HTMLElement>(null)
  const row = useRef<WordRow | null>(null)
  const pad = useInputMode() === 'pad'
  const tabs = pad ? everyTab.filter((tab) => !tab.extra) : everyTab
  const real = everyTab.filter((tab) => !tab.extra).length
  const group = groupLabel ? findGroup(tabs) : null

  useLayoutEffect(() => {
    const created = new WordRow(nav.current!)
    row.current = created
    return () => {
      created.dispose()
      row.current = null
    }
  }, [])

  // (les fonctions reçues changent à chaque dessin : la rangée appelle toujours la dernière)
  useLayoutEffect(() => {
    if (!row.current) return
    row.current.onPick = onPick
    row.current.onStep = (step) => onPick((active + step + real) % real)
  })

  useLayoutEffect(() => row.current?.setLook(anchor, pad), [anchor, pad])

  // Les mots eux-mêmes ont changé (une bibliothèque de plus, un autre nom)
  const words = tabs.map((tab) => `${tab.id} ${tab.label} ${tab.grouped ? 1 : 0}`).join('\n')
  useLayoutEffect(() => {
    const all = <T extends Element>(selector: string): T[] => [...nav.current!.querySelectorAll<T>(selector)]
    row.current?.setParts(
      {
        words: all<HTMLElement>('.word-tab:not(.word-tab-group)'),
        group,
        groupEl: nav.current!.querySelector<HTMLElement>('.word-tab-group'),
        line: nav.current!.querySelector<HTMLElement>('.word-tabs-line')!,
        keys: all<HTMLElement>('.word-tabs-key')
      },
      active
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words])

  useLayoutEffect(() => row.current?.setActive(active), [active])

  return (
    // (un clic ne donne pas le focus à un onglet : Entrée doit continuer d'agir sur la page)
    <nav ref={nav} className={`word-tabs ${className}`} aria-label={label} onMouseDown={(event) => event.preventDefault()}>
      {tabs.map((tab, index) => (
        <button
          key={tab.id}
          type="button"
          tabIndex={-1}
          data-tab={index}
          className={`word-tab ${tabClassName}${index === active ? ' is-active' : ''}`}
          title={tab.title}
          aria-current={index === active ? 'true' : undefined}
        >
          {tab.label}
          {tab.count !== undefined && <span className="word-tab-count">{tab.count}</span>}
        </button>
      ))}
      {group && (
        <button type="button" tabIndex={-1} data-tab={GROUP_TAB} className={`word-tab word-tab-group ${tabClassName}`}>
          {groupLabel}
        </button>
      )}
      <i className="word-tabs-line" aria-hidden="true" />
      {padKeys.map((name) => (
        <span key={name} className="word-tabs-key" aria-hidden="true">
          <PadGlyph name={name} />
        </span>
      ))}
    </nav>
  )
}
