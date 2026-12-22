// L'assistant que les démos filmées (demo.mjs) installent DANS la page de Gamer Room : il y trouve les éléments par leur
// texte, appuie sur une manette imaginaire, déplace un curseur dessiné… Il ne connaît aucun menu de l'appli.
// Les gestes qui s'en servent : demo-gestes.mjs et demo-manette.mjs.

/**
 * Le petit assistant installé DANS la page (cette fonction y est envoyée telle quelle : elle ne peut rien utiliser
 * d'autre dans ce fichier).
 */
export function pageHelper() {
  const clean = (text) => (text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase()
  const CLICKABLE = 'button, a, input, textarea, select, label, summary, [role], [tabindex], [aria-label], [title]'
  const names = (el) => [el.getAttribute('aria-label'), el.getAttribute('title'), el.getAttribute('placeholder'), el.innerText].map(clean).filter(Boolean)

  const drawn = (el) => {
    const r = el.getBoundingClientRect()
    return r.width > 2 && r.height > 2 && el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
  }
  const center = (el) => {
    const r = el.getBoundingClientRect()
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
  }
  const onScreen = (el) => {
    const { x, y } = center(el)
    return x >= 0 && y >= 0 && x < innerWidth && y < innerHeight
  }
  /** Rien n'est posé par-dessus (une fenêtre ouverte, par exemple) : un clic arriverait bien sur lui. */
  const reachable = (el) => {
    const { x, y } = center(el)
    const top = document.elementFromPoint(x, y)
    return !el.disabled && !!top && (el.contains(top) || top.contains(el))
  }

  /** Les éléments qui répondent à ce nom, le plus ressemblant d'abord (`rank` : 0 = exactement ce nom). */
  const search = (target, inside) => {
    const roots = inside ? [...document.querySelectorAll(inside)] : [document]
    const all = (css) => roots.flatMap((root) => [...root.querySelectorAll(css)]).filter(drawn)
    if (target.startsWith('css:')) return all(target.slice(4)).map((el) => ({ el, rank: 0 }))
    const wanted = clean(target)
    const rank = (el) => Math.min(...names(el).map((n) => (n === wanted ? 0 : n.startsWith(wanted) ? 1 : n.includes(wanted) ? 2 : 9)), 9)
    const best = (list) =>
      list
        .map((el) => ({ el, rank: rank(el), size: (el.innerText ?? '').length }))
        .filter((found) => found.rank < 9)
        .sort((a, b) => a.rank - b.rank || a.size - b.size)
    const buttons = best(all(CLICKABLE))
    return buttons.length ? buttons : best(all('*').filter((el) => el.childElementCount === 0))
  }

  /** Son nom, comme il est écrit à l'écran. */
  const nameOf = (el) => (el.getAttribute('aria-label') || el.innerText || el.getAttribute('title') || el.getAttribute('placeholder') || '').replace(/\s+/g, ' ').trim().slice(0, 70)

  // --- La manette ---
  // L'appli lit les manettes avec navigator.getGamepads() : on lui en montre une imaginaire, et elle réagit
  // exactement comme avec une vraie (sélection, légendes, flèche de la souris cachée, clavier virtuel…).
  let pad = null
  const plug = (id) => {
    pad = { id, index: 0, mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] })
  }
  const wait = (ms) => new Promise((done) => setTimeout(done, ms))
  /** Laisse l'appli dessiner `n` images : elle regarde la manette une fois par image. (1 s au plus : page en veille) */
  const frames = (n) => Promise.race([wait(1000), new Promise((done) => {
    const tick = () => (n-- > 0 ? requestAnimationFrame(tick) : done())
    tick()
  })])

  const inFront = (el) => drawn(el) && (!onScreen(el) || reachable(el))
  /**
   * L'élément choisi à la manette. Selon l'écran, l'appli le marque par une classe (« pad-focus », « is-focus »,
   * « vkb-key-active »…) ou par le focus du navigateur : on regarde dans cet ordre.
   */
  const chosen = () => {
    const marked = (mark) => [...document.querySelectorAll('[class*="focus"], [class*="-active"], .is-chosen, .selected')]
      .find((el) => typeof el.className === 'string' && el.className.split(/\s+/).some((name) => mark.test(name)) && inFront(el))
    const active = document.activeElement
    const focused = active?.matches('button, input, textarea, select, a[href], [tabindex="0"]') ? (drawn(active) ? active : active.closest('label')) : null
    return marked(/-key-active$/) ?? marked(/(^|-)focus$/) ?? (focused && inFront(focused) ? focused : null) ?? marked(/^(is-chosen|selected)$/) ?? null
  }
  /** Le chemin entre deux morceaux d'écran sur un axe : 0 s'ils sont en face l'un de l'autre. */
  const gap = (from, to, start, end) => (to[start] > from[end] - 4 ? to[start] - from[end] + 5 : to[end] < from[start] + 4 ? to[end] - from[start] - 5 : 0)

  let cursor = null
  const helper = {
    /** Appuie sur un bouton (son numéro) ou pousse un stick ({ axis, to }) pendant `ms`. */
    async press(control, ms, id) {
      if (pad?.id !== id) plug(id)
      const set = (on) => {
        if (typeof control === 'number') Object.assign(pad.buttons[control], { pressed: on, value: on ? 1 : 0 })
        else pad.axes[control.axis] = on ? control.to : 0
      }
      await frames(2) // (un bouton déjà enfoncé quand la page prend la main ne compte pas)
      set(true)
      await Promise.all([wait(ms), frames(3)])
      set(false)
      await frames(2)
      return document.hasFocus() // (sans la main, l'appli ignore la manette)
    },
    /** Débranche la manette imaginaire : les vraies marchent de nouveau. */
    unplug() {
      pad = null
      delete navigator.getGamepads
      return true
    },
    /** Dit à toute l'appli avec quoi on joue (manette, ou clavier et souris) : les bonnes légendes, dès la 1re image. */
    device(isPad) {
      window.api?.setPadMode?.(!isPad)
      window.api?.setPadMode?.(isPad)
      return true
    },
    /** De ce qui est choisi à `target` : y est-on (`there`) ? Sinon, vers où pousser (`ways`, le meilleur d'abord). */
    steer(target, inside) {
      const found = search(target, inside).filter(({ el }) => inFront(el))
      if (!found.length) return null
      const best = found.filter(({ rank }) => rank === found[0].rank).map(({ el }) => el)
      const here = chosen()
      if (!here) return { here: 0, ways: ['bas', 'haut'], name: 'rien' }
      const state = { here: (here.demoId ??= Math.random()), name: nameOf(here), ways: [] }
      if (best.some((el) => el === here || el.contains(here) || here.contains(el))) return { ...state, there: true }
      const from = here.getBoundingClientRect()
      const far = (el) => Math.hypot(center(el).x - center(here).x, center(el).y - center(here).y)
      const to = best.sort((a, b) => far(a) - far(b))[0].getBoundingClientRect()
      const down = gap(from, to, 'top', 'bottom')
      const right = gap(from, to, 'left', 'right')
      if (down) state.ways.push(down > 0 ? 'bas' : 'haut')
      // (sur une jauge ou une liste déroulante, gauche / droite changeraient un réglage du joueur)
      if (right && !here.matches('select, [type="range"]')) state.ways.push(right > 0 ? 'droite' : 'gauche')
      return state
    },
    /** Y a-t-il une touche de clavier virtuel qui porte exactement cette lettre ? */
    hasKey: (letter) => search(letter).some(({ el, rank }) => rank === 0 && inFront(el)),

    /** Où cliquer ? null = pas (encore) possible. Un élément plus bas dans une liste est amené à l'écran. */
    locate(target, inside) {
      const found = search(target, inside).map(({ el }) => el)
      const ready = found.find((el) => onScreen(el) && reachable(el))
      if (ready) return center(ready)
      const below = found.find((el) => !onScreen(el) && !el.disabled)
      if (below && !(below.demoScrolled > Date.now() - 1500)) {
        below.demoScrolled = Date.now()
        below.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
      return null
    },
    seen: (target, inside) => search(target, inside).some(({ el }) => onScreen(el)),
    /** Images visibles : combien chargent encore, combien sont cassées. */
    images() {
      const shown = [...document.images].filter((img) => drawn(img) && onScreen(img))
      return { loading: shown.filter((img) => !img.complete).length, broken: shown.filter((img) => img.complete && !img.naturalWidth).length }
    },
    /** Ce qu'on peut choisir en ce moment (« → » : ce qui est choisi) : pour le repérage, et pour comprendre un plan raté. */
    list() {
      const here = chosen()
      const lines = [...document.querySelectorAll(CLICKABLE)].filter((el) => drawn(el) && onScreen(el) && reachable(el)).map((el) => {
        const name = nameOf(el)
        return name && `${el === here ? '→ ' : ''}${name}   [${el.tagName.toLowerCase()}${typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''}]`
      })
      return [...new Set(lines.filter(Boolean))]
    },
    /** Le curseur dessiné : le vrai n'est ni filmé ni déplacé. */
    moveCursor(from, to, ms) {
      if (!cursor?.isConnected) {
        cursor = document.createElement('div')
        cursor.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;filter:drop-shadow(0 2px 4px rgba(0,0,0,.5))'
        cursor.innerHTML = '<svg width="30" height="30" viewBox="0 0 24 24"><path d="M4 2l15 11.5-6.8.8L16 21.6l-3 1.4-3.7-7.3L4 20z" fill="#fff" stroke="#111" stroke-width="1.3"/></svg>'
        document.body.append(cursor)
      }
      cursor.style.display = ''
      const start = performance.now()
      const step = (now) => {
        const t = Math.min(1, Math.max(0, (now - start) / ms))
        const k = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2
        cursor.style.transform = `translate(${from.x + (to.x - from.x) * k - 5}px, ${from.y + (to.y - from.y) * k - 2}px)`
        if (t < 1) requestAnimationFrame(step)
      }
      requestAnimationFrame(step)
      return true
    },
    hideCursor() {
      if (cursor) cursor.style.display = 'none'
      return true
    },
    /** Compte les images dessinées par l'appli entre countFrames(true) et countFrames(false). */
    countFrames(start) {
      if (start) {
        const count = (helper.count = { on: true, n: 0, from: performance.now() })
        const tick = () => { if (count.on) { count.n++; requestAnimationFrame(tick) } }
        requestAnimationFrame(tick)
        return 0
      }
      if (!helper.count) return null
      helper.count.on = false
      return Math.round((helper.count.n * 1000) / (performance.now() - helper.count.from))
    }
  }
  return helper
}
