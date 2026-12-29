// « Le volet » : un panneau sort du bord gauche, avec de vrais boutons. Une icône vivante, un nom, où ça en est. Quand on
// ouvre une chose, les noms s'effacent, les icônes restent en colonne au bord, et sa page prend la place libre.
// « Reprendre » est toujours en haut, « Quitter » toujours en bas ; le milieu défile s'il y a trop de choses.
//
//  - placement.ts : où va chaque bouton ;     - Card.tsx : ce qu'il montre ;
//  - Pages.tsx et panels/ : sa page ;         - behaviour.ts : ce que fait « Valider » ;
//  - ../player/ : le lecteur, la page de « Musique ». Il sort de son bouton, et y rentre.
// Ce fichier : choisir, les touches, et les mouvements (« Chaque image »).
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type ReactElement, type WheelEvent } from 'react'
import { formOf, isFixed, ITEM_FORMS, type MenuForm, type MenuItemId } from '@shared/gameMenu'
import { t } from '@shared/i18n'
import type { PageDetail } from '@shared/pages'
import ControlHints, { type ControlHint } from '../../components/ControlHints'
import type { NavAction } from '../../input/actions'
import { focusOptions, handleModalNav } from '../../input/focusNav'
import { isTextField } from '../../input/virtualKeyboard'
import { needsService } from '../../panels/names'
import { cameFrom, forgetTrail, goBackPage } from '../../panels/openPage'
import type { MenuAction, MenuViewProps } from '../GameMenu'
import { clamp, Door, ease, EXIT_SECONDS, HUB_EXIT_SECONDS, mix, setStyle, Spring, useFrame } from '../motion'
import { Icon } from '../icons'
import { closeHint, confirmLabel, ITEM_ROLES, quickAction, quickLabel, turnItem, turnLabel } from '../menuItems'
import { LiveIcon } from '../LiveIcon'
import { useMenuData } from '../data/menuData'
import { Swap } from '../parts'
import { Player, type PlayerHandle } from '../player/Player'
import { adjusts, hasPage, itemOfPage, opens, type VoletPage } from './behaviour'
import { CardBody } from './Card'
import GameHeader from './GameHeader'
import { PageBody } from './Pages'
import { arrange, crossing, GAP, PAD, PANEL, PITCH, ROW, spanOf, TOOL, TOP, WIDTH, type Cell, type Placement } from './placement'

/** Ce qui bouge dans un bouton : sa place (x, y), sa taille (w, h), son icône (ix, iy, is). */
const MOVES = ['x', 'y', 'w', 'h', 'ix', 'iy', 'is'] as const
type Springs = Record<(typeof MOVES)[number], Spring>
interface Body {
  springs: Springs
  /** Il s'est effacé pour changer de place sans passer par-dessus les autres : il y sera dans tant de secondes. */
  wait: number
}

/** Ce qui est ouvert, et ce qu'on y montre. `turn` : la même page redemandée autrement (un autre ami) est une nouvelle page. */
interface Shown {
  page: VoletPage
  detail: PageDetail
  turn: number
}

export default function Volet(props: MenuViewProps): ReactElement {
  const { items, layout, open, selected, onSelect, customizing, moving, onCustomize, firstPage, byMouse, actionRef, showRef } = props
  const data = useMenuData()
  const [shown, setShown] = useState<Shown | null>(firstPage ? { page: firstPage.id, detail: firstPage.detail ?? {}, turn: 0 } : null)
  /** La page ouverte (null : la liste), et sa ligne dans le menu. */
  const page = shown?.page ?? null
  const here = page && itemOfPage(page, items)
  /** Celle dont la plaque se replie en icône (ou se déplie), le temps du passage. */
  const [hero, setHero] = useState<MenuItemId | null>(here)
  /** Ouvert tout droit sur une page, depuis le hub : « Retour » y ramène, pas à une liste qu'on n'a pas vue. */
  const direct = useRef(!!firstPage && data.overHub && !firstPage.detail?.fromList)
  /** Le bouton « Personnaliser » est choisi. */
  const [onTool, setOnTool] = useState(false)
  /** La playlist visée dans sa rangée. */
  const [cursor, setCursor] = useState(0)
  /** La colonne d'où l'on vient (petites tuiles côte à côte) : on y revient en remontant. */
  const wish = useRef<number | null>(null)

  // (sur le hub, la liste est la même pour tous : les tailles de départ, et « Revenir au hub » est une ligne comme les autres)
  const form = (id: MenuItemId): MenuForm => (!data.overHub ? formOf(layout, id) : id === 'hub' ? 'row' : ITEM_FORMS[id][0])
  const forms = items.map((id) => form(id)).join()
  const placement = useMemo(
    () => arrange(items, form, !!onCustomize, !!data.game),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items.join(), forms, !!onCustomize, !!data.game]
  )

  /** La hauteur du milieu, qu'on voit d'un coup. */
  const { area } = placement

  // ----- Les éléments et leurs ressorts -----
  const panel = useRef<HTMLDivElement>(null)
  const soft = useRef<HTMLDivElement>(null)
  const middle = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const tool = useRef<HTMLButtonElement>(null)
  const nodes = useRef(new Map<MenuItemId, HTMLDivElement>())
  const bodies = useRef(new Map<MenuItemId, Body>())
  const before = useRef<Placement | null>(null)
  /** Ce que fait la page ouverte d'une touche (panels/PanelPage.tsx). */
  const pageAction = useRef<MenuAction | null>(null)
  const player = useRef<PlayerHandle | null>(null)
  const [s] = useState(() => ({
    /** Le volet entier (0 : dehors, 1 : là), et le passage de la liste à une page (0 → 1). */
    open: new Door(10.5, data.overHub ? HUB_EXIT_SECONDS : EXIT_SECONDS),
    rail: new Spring(firstPage ? 1 : 0, 19),
    /** Ce qui défile : la liste, la colonne d'icônes, la page. */
    list: new Spring(0, 14),
    icons: new Spring(0, 14),
    page: new Spring(0, 14),
    /** Depuis quand le volet s'ouvre (s) : les lignes arrivent l'une après l'autre. */
    since: 0
  }))

  /** Ce qu'on choisit reste en vue, et ce qui suit aussi : on voit toujours où on va. */
  const reveal = (id: MenuItemId): void => {
    const at = placement.flow.indexOf(id)
    const place = placement.places.get(id)
    if (at < 0 || !place) return
    const show = (spring: Spring, y: number, height: number, total: number): void => {
      let to = spring.target
      if (y - 12 < to) to = y - 12
      if (y + height + 13 > to + area) to = y + height + 13 - area
      spring.to(clamp(to, 0, Math.max(0, total - area)))
    }
    show(s.list, place.y, place.h, placement.total)
    show(s.icons, at * PITCH, ROW, placement.flow.length * PITCH - GAP)
  }

  // La liste change (rangée dans « Personnaliser », un téléchargement qui commence…) : chacun glisse à sa nouvelle place
  useLayoutEffect(() => {
    const old = before.current
    before.current = placement
    for (const id of [...bodies.current.keys()]) if (!placement.places.has(id)) bodies.current.delete(id)
    for (const [id, place] of placement.places) {
      const body = bodies.current.get(id)
      if (body) for (const move of MOVES) body.springs[move].to(place[move])
      else {
        const springs = Object.fromEntries(MOVES.map((move) => [move, new Spring(place[move], 14)])) as Springs
        bodies.current.set(id, { springs, wait: 0 })
        // (une nouvelle ne se montre qu'une fois la place libre)
        if (old) nodes.current.get(id)?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.56 }, { opacity: 1 }], { duration: 480 })
      }
    }
    if (!old) return
    // Celles qui passeraient par-dessus les autres s'effacent, puis reviennent à leur place
    for (const id of crossing(old, placement)) {
      const body = bodies.current.get(id)
      const node = nodes.current.get(id)
      if (!body || !node || node.classList.contains('is-drag')) continue
      body.wait = 0.13
      node.animate([{ opacity: 1 }, { opacity: 0, offset: 0.27 }, { opacity: 0, offset: 0.58 }, { opacity: 1 }], { duration: 480 })
    }
    reveal(selected)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placement])

  // ----- Ouvrir une page, revenir à la liste -----
  /** (« Musique », sans service relié et sans rien qui joue : c'est d'abord le choix du service) */
  const reached = (asked: VoletPage): VoletPage => (asked === 'music' && needsService(data) ? 'service' : asked)
  const show = (asked: VoletPage, detail: PageDetail): void => {
    const next = reached(asked)
    const item = itemOfPage(next, items)
    // (la colonne d'icônes arrive avec celle-ci à la hauteur où elle est déjà)
    if (!page && s.rail.value < 0.02) {
      s.icons.jump(0)
      reveal(item)
      s.icons.jump(s.icons.target)
    }
    setHero(item)
    setShown({ page: next, detail, turn: (shown?.turn ?? 0) + 1 })
  }
  /** D'un bouton du menu : un nouveau départ, « Retour » ramènera à la liste. */
  const expand = (id: MenuItemId): void => {
    if (page === reached(id) || customizing) return
    forgetTrail()
    show(id, {})
  }
  const fold = (): void => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    direct.current = false // (la liste est là, maintenant : c'est à elle que « Retour » ramènera)
    setShown(null)
  }
  /** « Retour », tout en haut d'une page : celle d'où l'on vient, sinon la liste (ou le hub). */
  const leave = (): void => {
    // (de « Ta musique », tant qu'aucun service n'est choisi, « Musique » y ramènerait aussitôt)
    if (!(page === 'service' && needsService(data) && cameFrom() === 'music') && goBackPage()) return
    forgetTrail()
    if (direct.current) return void window.api.overlayAction('resume')
    fold()
  }
  // Une page en demande une autre, ou « Retour » y ramène (panels/openPage.ts)
  showRef.current = ({ id, detail = {} }) => {
    select(itemOfPage(id, items))
    show(id, detail)
  }
  // (plus rien ne joue et plus aucun service relié pendant qu'on regarde sa musique : le choix du service prend sa place)
  const lost = page === 'music' && needsService(data)
  useEffect(() => {
    if (lost) show('service', {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lost])
  useEffect(() => {
    if (!customizing) return
    if (page) fold()
    setOnTool(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customizing])
  // (choisie dans « Personnaliser », à côté : elle se montre ici aussi)
  useEffect(() => {
    if (customizing) reveal(selected)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customizing, selected])

  // Le clip vient d'être gardé : sa page demande quoi en faire. Une fois répondu, on revient à la liste
  const asking = !!data.clip.saved
  const wasAsking = useRef(asking)
  useEffect(() => {
    if (asking === wasAsking.current) return
    wasAsking.current = asking
    if (asking && selected === 'clip' && !page) expand('clip')
    else if (!asking && page === 'clip') fold()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asking])

  /** Une page vient d'arriver : à la manette ou au clavier, son premier choix est déjà pris. (null : elle le fait elle-même) */
  const onPageShown = (root: HTMLElement | null): void => {
    s.page.jump(0)
    if (!root || byMouse.current) return
    const first = root.querySelector<HTMLElement>('.is-first') ?? root.querySelector<HTMLElement>('button, input, [tabindex="0"]')
    first?.focus(focusOptions())
  }

  // ----- Choisir -----
  const select = (id: MenuItemId): void => {
    setOnTool(false)
    onSelect(id)
    reveal(id)
  }
  const press = (id: MenuItemId): void => {
    if (customizing) return
    if (opens(id, form(id), data)) return expand(id)
    if (id === 'playlists') {
      const playlist = data.music.playlists[cursor]
      if (!playlist) return
      return playlist.uri === data.music.track?.contextUri ? data.music.press('playPause') : data.music.play(playlist)
    }
    if (id === 'note') return data.note.toggleLiked()
    if (!quickAction(id, data) && hasPage(id, data)) expand(id)
  }
  /** Un clic : dans la liste, la chose s'ouvre ou agit ; dans la colonne d'icônes, on change de page. */
  const click = (id: MenuItemId): void => {
    if (customizing) return select(id)
    if (!page) {
      select(id)
      return press(id)
    }
    if (here === id) return fold()
    select(id)
    if (hasPage(id, data)) expand(id)
    else quickAction(id, data)
  }
  /** La page d'avant, ou d'après. */
  const hop = (step: 1 | -1): void => {
    const all = placement.flow.filter((id) => hasPage(id, data))
    if (all.length === 0) return
    const at = all.indexOf(here ?? selected)
    // (« Quitter » n'est pas dans la colonne : de sa page, on va à la première, ou à la dernière)
    const next = at < 0 ? all[step > 0 ? 0 : all.length - 1] : all[(at + step + all.length) % all.length]
    select(next)
    expand(next)
  }

  // ----- Les touches -----
  const cell: Cell = onTool ? TOOL : selected
  const aim = (next: Cell): void => (next === TOOL ? setOnTool(true) : select(next))

  /** Haut / bas : ligne suivante ; d'une petite tuile, celle qui est en face ; d'une ligne entière, la première. */
  const climb = (step: 1 | -1): void => {
    const { lines } = placement
    const row = lines.findIndex((line) => line.includes(cell))
    const next = lines[(row + step + lines.length) % lines.length]
    const [x, w] = spanOf(placement, cell)
    if (w < WIDTH - 1) wish.current = x + w / 2
    const at = wish.current ?? 0
    const far = (one: Cell): number => {
      const [a, b] = spanOf(placement, one)
      return at < a ? a - at : at > a + b ? at - a - b : 0
    }
    aim(next.reduce((best, one) => (far(one) < far(best) ? one : best)))
  }
  /** Gauche / droite : la tuile d'à côté ; sinon régler la chose sur place, ou l'ouvrir (droite). */
  const aside = (step: 1 | -1): void => {
    const line = placement.lines.find((one) => one.includes(cell)) ?? [cell]
    const next = line[line.indexOf(cell) + step]
    wish.current = null
    if (next) return aim(next)
    if (onTool || line.length > 1) return
    if (adjusts(selected, form(selected))) {
      if (selected === 'playlists') return setCursor((k) => clamp(k + step, 0, data.music.playlists.length - 1))
      return turnItem(selected, data, step)
    }
    if (step === 1 && !isFixed(selected) && opens(selected, form(selected), data)) expand(selected)
  }

  actionRef.current = (action: NavAction, key?: string): boolean | void => {
    if (page) {
      if (page === 'music') return player.current?.act(action, key)
      if (action === 'prevLibrary' || action === 'nextLibrary') return hop(action === 'nextLibrary' ? 1 : -1)
      // (les pages de panels/ ont leur propre navigation : B y recule d'un niveau, puis revient ici)
      if (pageAction.current) {
        const taken = pageAction.current(action, key)
        if (taken !== false) requestAnimationFrame(follow)
        return taken
      }
      if (action === 'back') return leave()
      if (action === 'cover') return here ? void quickAction(here, data) : undefined
      if (action === 'letter') return false
      if (handleModalNav(sheet.current?.querySelector<HTMLElement>('.gm-pn') ?? null, action)) follow()
      return
    }
    switch (action) {
      case 'up':
      case 'down':
        return climb(action === 'down' ? 1 : -1)
      case 'left':
      case 'right':
        return aside(action === 'right' ? 1 : -1)
      case 'confirm':
        return onTool ? onCustomize?.() : press(selected)
      case 'cover':
        return onTool ? undefined : void quickAction(selected, data)
      case 'edit':
        return onCustomize?.()
      case 'back':
        return void window.api.overlayAction('resume')
      case 'letter':
        return false
    }
  }

  // ----- La souris -----
  const onPointerMove = (event: PointerEvent): void => {
    // (une souris immobile ne vole jamais le choix de la manette)
    if ((!event.movementX && !event.movementY) || moving) return
    byMouse.current = true
    const target = event.target as HTMLElement
    if (page) {
      // (sauf pendant qu'on écrit : passer sur autre chose ne doit pas refermer la ligne ; et passer sur un champ ne fait pas écrire dedans)
      const one = !isTextField(document.activeElement) && sheet.current?.contains(target) ? target.closest<HTMLElement>('button:not(.gm-back), input, [tabindex="0"]') : null
      if (one && document.activeElement !== one && !isTextField(one)) one.focus({ preventScroll: true })
      return
    }
    if (tool.current?.contains(target)) return setOnTool(true)
    const id = target.closest<HTMLElement>('[data-mod]')?.dataset.mod as MenuItemId | undefined
    if (!id) return
    wish.current = null
    const k = target.closest<HTMLElement>('[data-k]')?.dataset.k
    if (id === 'playlists' && k !== undefined && Number(k) !== cursor) setCursor(Number(k))
    if (id !== selected || onTool) {
      setOnTool(false)
      onSelect(id)
    }
  }
  const onWheel = (event: WheelEvent): void => {
    const step = event.deltaY > 0 ? 1 : -1
    if (page) {
      if (middle.current?.contains(event.target as Node)) {
        s.icons.to(clamp(s.icons.target + step * PITCH, 0, Math.max(0, placement.flow.length * PITCH - GAP - area)))
      } else if (page === 'music') player.current?.wheel(event)
      else s.page.to(clamp(s.page.target + step * 8, 0, beyond()))
      return
    }
    const max = placement.total - area
    if (max > 0) s.list.to(clamp(s.list.target + step * PITCH, 0, max))
    else if (!customizing && (event.target as HTMLElement).closest('[data-mod="volume"]')) turnItem('volume', data, step > 0 ? -1 : 1)
  }

  // ----- La page qui défile -----
  /** 1 % de la hauteur du menu, en pixels. */
  const unit = (): number => (panel.current?.offsetHeight ?? 0) / 100 || 1
  const beyond = (): number => Math.max(0, (sheet.current?.offsetHeight ?? 0) / unit() - area)
  /** Elle suit ce qu'on choisit. */
  const follow = (): void => {
    const at = document.activeElement
    if (!sheet.current || !at || !sheet.current.contains(at)) return
    const from = sheet.current.getBoundingClientRect()
    const rect = at.getBoundingClientRect()
    const top = (rect.top - from.top) / unit()
    const bottom = top + rect.height / unit()
    let to = s.page.target
    if (top - 10 < to) to = top - 10
    if (bottom + 11 > to + area) to = bottom + 11 - area
    // (tout ce qui tient dans la première hauteur se voit depuis le début de la page)
    if (bottom < area - 2) to = 0
    s.page.to(clamp(to, 0, beyond()))
  }

  // ----- Chaque image -----
  /** À l'ouverture, chaque ligne finit d'arriver un peu après celle du dessus (0 : en retard ; 1 : elle est là). */
  const late = (line: number): number => 1 - (1 - clamp((s.since - 0.025 * line) / 0.5)) ** 3

  const draw = (dt: number): void => {
    const o = s.open.step(open, dt)
    if (open) s.since += dt
    // Le volet sort du bord ; l'image floue du jeu, derrière lui, ne bouge pas (comme du verre)
    const x = -(1 - o) * (PANEL + 1)
    setStyle(panel.current, 'transform', `translate3d(${x.toFixed(3)}cqh,0,0)`)
    setStyle(panel.current, 'visibility', o > 0.001 ? 'visible' : 'hidden')
    setStyle(soft.current, 'transform', `translate3d(${(-x).toFixed(3)}cqh,0,0)`)
    // Une page s'ouvre : les noms s'en vont d'abord, les icônes se rangent, puis elle arrive dans la place libre. Et l'inverse
    // (la musique prend un peu plus son temps : sa pochette traverse)
    s.rail.speed = hero === 'music' ? 13 : 19
    const r = s.rail.to(page ? 1 : 0).step(dt)
    const there = ease(0.72, 0.985, r)
    setStyle(box.current, 'opacity', there.toFixed(3))
    setStyle(box.current, 'transform', `translate3d(${((1 - there) * 1.6).toFixed(3)}cqh,0,0)`)
    // (pas « visibility: hidden » : dans une page cachée, aucun bouton ne peut prendre le focus d'avance)
    setStyle(box.current, 'pointer-events', there > 0.5 ? 'auto' : 'none')
    const list = s.list.step(dt)
    const icons = s.icons.step(dt)
    for (const [id, body] of bodies.current) {
      const node = nodes.current.get(id)
      const place = placement.places.get(id)
      if (!node || !place) continue
      const { springs } = body
      if (body.wait > 0 && (body.wait -= dt) <= 0) for (const move of MOVES) springs[move].jump(springs[move].target)
      for (const move of MOVES) springs[move].step(body.wait > 0 ? 0 : dt)
      const fixed = isFixed(id)
      // (les petites tuiles viennent de loin : le lecteur de musique ne se remplit qu'une fois qu'elles sont passées)
      const k = fixed ? 0 : hero === 'music' && place.kind === 'tile' ? ease(0, 0.8, r) : r
      const y = fixed ? springs.y.value : mix(springs.y.value - list, placement.flow.indexOf(id) * PITCH - icons, k)
      const left = mix(springs.x.value, 0, k) + (fixed ? 0 : PAD) - (1 - late(placement.lines.findIndex((line) => line.includes(id)))) * 5
      setStyle(node, 'transform', `translate3d(${left.toFixed(2)}cqh, ${y.toFixed(2)}cqh, 0)`)
      // (la plaque choisie se replie autour de son icône, avant que la page arrive ; les autres s'effacent sur place)
      setStyle(node, 'width', `${(id === hero ? mix(springs.w.value, ROW, ease(0, 0.72, k)) : k > 0.5 ? ROW : springs.w.value).toFixed(2)}cqh`)
      // (les petites tuiles traversent : elles ne retrouvent leur plaque qu'une fois presque arrivées)
      setStyle(node, '--names', (1 - ease(0, springs.x.value > 1 || place.kind === 'tile' ? 0.09 : 0.22, k)).toFixed(3))
      setStyle(node, '--w', springs.w.value.toFixed(2))
      setStyle(node, 'height', `${mix(springs.h.value, ROW, k).toFixed(2)}cqh`)
      const icon = node.querySelector<HTMLElement>('.gm-ic')
      setStyle(icon, 'transform', `translate3d(${mix(springs.ix.value, 1, k).toFixed(2)}cqh, ${mix(springs.iy.value, 1, k).toFixed(2)}cqh, 0)`)
      setStyle(icon, 'font-size', `${mix(springs.is.value, 4.6, k).toFixed(2)}cqh`)
    }
    // (en plein écran, le lecteur cache tout le volet : quand le menu se ferme, c'est sa page qui s'efface, pas le volet derrière)
    if (lend(dt, list, icons, r, o)) setStyle(panel.current, 'visibility', 'hidden')
    setStyle(tool.current, 'transform', `translate3d(${(-(1 - late(placement.lines.length - 1)) * 5).toFixed(2)}cqh,0,0)`)
    fade(middle.current, mix(list, icons, r), mix(placement.total, placement.flow.length * PITCH - GAP, r), area)
    if (page || there > 0) {
      const max = beyond()
      if (s.page.target > max) s.page.to(max)
      const at = s.page.step(dt)
      setStyle(sheet.current, 'transform', `translate3d(0,${(-at).toFixed(2)}cqh,0)`)
      fade(box.current, at, max + area, area)
    }
  }
  /** Le lecteur sort du bouton « Musique » : il lui prend sa pochette et ses mots, et les lui rend en rentrant. `o` : de combien le
   * volet est sorti. Répond : le lecteur, en plein écran, cache tout. */
  const lend = (dt: number, list: number, icons: number, r: number, o: number): boolean => {
    const springs = bodies.current.get('music')?.springs
    const place = placement.places.get('music')
    const node = nodes.current.get('music')
    if (!springs || !place || !node || !player.current) return false
    const x = PAD + springs.x.value - (1 - late(placement.lines.findIndex((line) => line.includes('music')))) * 5
    const y = TOP + springs.y.value - list
    const button = {
      x,
      y,
      icon: {
        x: mix(x + springs.ix.value, PAD + 1, r),
        y: mix(y, TOP + placement.flow.indexOf('music') * PITCH - icons, r) + mix(springs.iy.value, 1, r),
        size: mix(springs.is.value, 4.6, r),
        round: mix(springs.is.value * 0.075, 4.6 * 0.16, r)
      },
      rail: r,
      big: place.kind === 'big'
    }
    const { out, lent, covers } = player.current.frame(dt, { menu: o, button })
    // (un attribut, pas une classe : React réécrit la classe du bouton, et la pochette reparaîtrait le temps d'une image)
    const given = lent ? (button.big ? 'all' : 'cover') : null
    if (given === null) node.removeAttribute('data-lent')
    else if (node.dataset.lent !== given) node.dataset.lent = given
    setStyle(node.querySelector<HTMLElement>('.gm-note'), 'opacity', ease(0.72, 1, out).toFixed(3))
    return covers
  }
  useFrame(draw)
  // (la toute première image, avant même que la fenêtre soit visible)
  useLayoutEffect(() => draw(0), [])

  const button = (id: MenuItemId): ReactElement => (
    <div
      key={id}
      ref={(node) => {
        if (node) nodes.current.set(id, node)
        else nodes.current.delete(id)
      }}
      className={`gm-i gm-i-${id}${id === selected && !onTool && !page ? ' is-on' : ''}${id === here ? ' is-here' : ''}${id === hero ? ' is-hero' : ''}${id === moving ? ' is-drag' : ''}`}
      role="button"
      tabIndex={-1}
      data-mod={id}
      data-role={ITEM_ROLES[id]}
      onClick={() => click(id)}
    >
      <i className="gm-bg" />
      <span className="gm-ic">
        <LiveIcon id={id} />
        {id === 'music' && <Icon name="music" className="gm-note" />}
      </span>
      <div className="gm-names">
        <Swap id={placement.places.get(id)?.kind ?? 'row'} out={90}>
          <CardBody id={id} kind={placement.places.get(id)?.kind ?? 'row'} cursor={cursor} />
        </Swap>
      </div>
    </div>
  )

  // ----- Les boutons de la manette, en bas à droite de l'écran -----
  const custom: ControlHint | false = !!onCustomize && { pad: 'face-up', label: t('Personnaliser') }
  let hints: (ControlHint | false)[]
  if (page === 'music') hints = [] // (le lecteur dit les siens)
  else if (page && here) {
    // (« Ta musique » : rien à mettre en pause d'ici)
    const quick = page === 'service' || page === 'game' ? '' : quickLabel(here, data)
    hints = [
      { pad: 'face-down', label: t('Valider') },
      !!quick && { pad: 'face-left', label: quick },
      { pad: 'lb-rb', label: t('Autre page') },
      { pad: 'face-right', label: t('Retour') }
    ]
  } else if (onTool) {
    hints = [{ pad: 'face-down', label: t('Ouvrir') }, closeHint(data)]
  } else {
    const open = opens(selected, form(selected), data)
    const aimed = selected === 'playlists' && data.music.playlists[cursor]
    const does = aimed && aimed.uri !== data.music.track?.contextUri ? t('Lecture') : confirmLabel(aimed ? 'music' : selected, data)
    hints = [
      { pad: 'face-down', label: open ? t('Ouvrir') : does },
      open && !!quickLabel(selected, data) && { pad: 'face-left', label: quickLabel(selected, data) },
      adjusts(selected, form(selected)) && { pad: 'dpad-h', label: turnLabel(selected) },
      custom,
      // (sur le hub, « Revenir au hub » et « Fermer » ne font pas la même chose : on peut rester où l'on était)
      (selected !== 'resume' || data.overHub) && closeHint(data)
    ]
  }

  return (
    <>
      <div
        ref={panel}
        className={`gm-panel${page ? ' is-paged' : ''}`}
        style={{ ['--area' as string]: `${area}cqh` }}
        onPointerMove={onPointerMove}
        onWheel={onWheel}
      >
        <div ref={soft} className="gm-soft" />
        <i className="gm-shade" />
        <GameHeader />
        {items.includes('resume') && button('resume')}
        <div ref={middle} className="gm-mid">
          {placement.flow.map(button)}
        </div>
        <div ref={box} className="gm-page">
          <div ref={sheet} className="gm-sheet">
            {shown && (
              <Swap id={`${shown.page} ${shown.turn}`} out={110}>
                <PageBody id={shown.page} detail={shown.detail} onBack={leave} onShown={onPageShown} pageAction={pageAction} byMouse={byMouse} />
              </Swap>
            )}
          </div>
        </div>
        {items.includes('music') && (
          <Player
            handle={player}
            open={page === 'music'}
            glass={false}
            height={area}
            mine={page === 'music' || (!page && hero === 'music')}
            byMouse={byMouse}
            onOpen={() => expand('music')}
            onClose={leave}
            onHop={hop}
          />
        )}
        {items.includes('quit') && button('quit')}
        {onCustomize && (
          <button
            ref={tool}
            type="button"
            tabIndex={-1}
            className={`gm-custom${onTool && !page ? ' is-on' : ''}`}
            style={{ left: `${PANEL - PAD - 20}cqh` }}
            onClick={onCustomize}
          >
            <Icon name="sliders" />
            <b>{t('Personnaliser')}</b>
          </button>
        )}
      </div>
      <ControlHints hints={hints} />
    </>
  )
}

/** Ce qui défile s'efface au bord, du côté où il en reste (jamais une ligne coupée net). */
function fade(node: HTMLElement | null, at: number, total: number, area: number): void {
  const up = clamp(at / 3)
  const down = clamp((total - area - at) / 3)
  const mask = up + down > 0.01 ? `linear-gradient(transparent, #000 ${(up * 4.6).toFixed(2)}cqh, #000 calc(100% - ${(down * 5.6).toFixed(2)}cqh), transparent)` : 'none'
  setStyle(node, 'mask-image', mask)
}
