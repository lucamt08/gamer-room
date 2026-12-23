// Les gestes des démos filmées (demo.mjs) : la manette (demo-manette.mjs), attendre, et par exception la souris.
//
// Ce fichier ne sait RIEN de Gamer Room : il cherche ce qu'on lui demande par son texte (« Jaquette ») ou par une
// adresse CSS (« css:.modal »). C'est ce qui lui permet de marcher avec les futurs menus.
//
// Une étape = un objet avec UN geste et, au besoin, des précisions. Se déplacer : la manette (voir demo-manette.mjs) :
//   { "manette": "A" }  { "choisir": "Jaquette" }  { "aller": "Jouer" }  { "ecrire": "elden" }
// Attendre :
//   { "attendre": "Retour" }  { "attendreFin": "Chargement" } qu'un élément soit là / ne soit plus là
//   { "attendreImages": true }                                que les images visibles soient chargées
//   { "bouton": "court" }                                     le bouton Xbox / PS (« court » ou « long »)
//   { "pause": 1500 }                                         ne rien faire
//   { "jeu": "attendre" }                                     qu'un vrai jeu soit à l'écran (demo-jeu.mjs)
// Souris et clavier : SEULEMENT dans un plan marqué "clavierSouris": true, quand c'est eux qu'on veut montrer :
//   { "touche": "ArrowRight", "fois": 3, "pause": 900 }      appuie (aussi « Ctrl+f »)
//   { "clic": "Jaquette" }                                    va dessus doucement, puis clique
//   { "clic": { "x": 0.5, "y": 0.4 } }                        à cet endroit de l'écran (0 à 1) : pour la 3D
//   { "survol": "Jouer" }                                     va dessus sans cliquer
//   { "glisser": { "x": 0.6, "y": 0.5 }, "de": { "x": 0.4, "y": 0.5 } }   garde le bouton enfoncé (tourner une boîte)
//   { "defiler": 600, "sur": "css:.modal" }                   molette, en pixels (négatif = vers le haut)
// Précisions possibles partout : "max" (attente la plus longue, en ms), "dans" (chercher dans cet élément CSS),
// "fenetre" (une autre page de l'appli : « overlay » = menu en jeu), "pause" (attente après le geste).
import { listPages, Page } from './cdp.mjs'
import { GAME_GESTURES } from './demo-jeu.mjs'
import { CONTROLS, PAD_GESTURES, PADS } from './demo-manette.mjs'
import { pageHelper } from './demo-page.mjs'

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Attente la plus longue par défaut : courte, pour ne jamais rester bloqué dans un menu. */
const MAX_WAIT = 5000

/** Les gestes à la souris et au clavier : ils montrent un curseur, ou les légendes du clavier. */
const BY_MOUSE = ['touche', 'clic', 'survol', 'glisser', 'defiler']

/** Une étape mal écrite se voit AVANT de filmer. `mouse` : ce plan a le droit d'utiliser la souris et le clavier. */
export function checkSteps(steps, where, mouse) {
  for (const [i, step] of (steps ?? []).entries()) {
    const gestures = Object.keys(step).filter((key) => key in GESTURES)
    // (« pause » est aussi une précision : elle ne compte comme geste que toute seule)
    const main = gestures.length > 1 ? gestures.filter((key) => key !== 'pause') : gestures
    if (main.length !== 1) throw new Error(`${where}, étape ${i + 1} : il faut un seul geste connu (${Object.keys(GESTURES).join(', ')}). Reçu : ${JSON.stringify(step)}`)
    if (BY_MOUSE.includes(main[0]) && !mouse) throw new Error(`${where}, étape ${i + 1} : « ${main[0]} » demande "clavierSouris": true dans le plan (d'habitude, tout se fait à la manette)`)
    if (step.manette && !(step.manette in CONTROLS)) throw new Error(`${where}, étape ${i + 1} : bouton inconnu « ${step.manette} » (${Object.keys(CONTROLS).join(', ')})`)
  }
}

/** Celui qui joue les étapes. `bridge` : la prise de test de l'appli (bouton Xbox / PS). */
export class Player {
  constructor(cdpPort, bridge) {
    this.cdpPort = cdpPort
    this.bridge = bridge
    this.pages = new Map()
    this.mouse = null
    /** La manette imaginaire (PADS), et : se mettre en place vite, sans soigner le rythme (« avant » d'un plan) ? */
    this.pad = PADS.xbox
    this.quick = false
    /** Rempli par demo.mjs quand il faut s'arrêter (autre fenêtre devant, Ctrl+C) : la raison. */
    this.stop = null
    /** Ce qui n'est pas grave mais doit être dit (image cassée…). */
    this.notes = []
  }

  /** La page « hub » (sans #) ou une autre (« overlay », « curtain »…), ouverte à la demande. */
  async page(name = 'hub') {
    if (!this.pages.has(name)) {
      const target = (await listPages(this.cdpPort)).find((p) => (name === 'hub' ? !p.url.includes('#') : p.url.endsWith(`#${name}`)))
      if (!target) throw new Error(`Fenêtre « ${name} » introuvable dans l'appli`)
      const page = await new Page(target).open()
      page.socket.addEventListener('close', () => this.pages.delete(name))
      this.pages.set(name, page)
    }
    return this.pages.get(name)
  }

  close() {
    for (const page of this.pages.values()) page.close()
  }

  /** Appelle l'assistant de la page (installé au besoin : il disparaît quand la page se recharge). */
  async ask(step, name, ...args) {
    const page = await this.page(step.fenetre)
    return page.eval(`(window.__demo ??= (${pageHelper})()).${name}(${args.map((a) => JSON.stringify(a) ?? 'undefined').join(', ')})`)
  }

  /** Attend sans rien faire, mais s'arrête tout de suite s'il le faut (Ctrl+C, autre fenêtre devant). */
  async rest(ms) {
    for (const end = Date.now() + ms; Date.now() < end && !this.stop; ) await sleep(Math.min(100, Math.max(1, end - Date.now())))
  }

  /** Répète `check` jusqu'à obtenir une réponse, ou s'arrête au bout de `max`. */
  async until(check, what, max = MAX_WAIT) {
    const end = Date.now() + max
    for (;;) {
      if (this.stop) throw new Error(this.stop)
      const answer = await check()
      if (answer) return answer
      if (Date.now() > end) throw new Error(`${what} (attendu ${max / 1000} s)`)
      await sleep(100)
    }
  }

  /** La place d'un élément, une fois qu'il ne bouge plus (les fenêtres arrivent en glissant). */
  async place(step, target) {
    const page = await this.page(step.fenetre)
    if (typeof target === 'object') {
      const size = await page.eval('({ w: innerWidth, h: innerHeight })')
      return { x: target.x * size.w, y: target.y * size.h }
    }
    let last = null
    return this.until(async () => {
      const now = await this.ask(step, 'locate', target, step.dans)
      const still = now && last && Math.hypot(now.x - last.x, now.y - last.y) < 3
      last = now
      return still ? now : null
    }, `« ${target} » introuvable ou caché`, step.max)
  }

  async mouseEvent(step, type, at, more = {}) {
    await (await this.page(step.fenetre)).send('Input.dispatchMouseEvent', { type, x: at.x, y: at.y, ...more })
  }

  /** Déplace la souris doucement : le curseur dessiné et les vrais évènements suivent le même chemin. */
  async moveTo(step, to, more = {}) {
    const from = this.mouse ?? { x: to.x + 260, y: to.y + 200 }
    const ms = step.duree ?? Math.min(900, 350 + Math.hypot(to.x - from.x, to.y - from.y) * 0.5)
    await this.ask(step, 'moveCursor', from, to, ms)
    const start = Date.now()
    for (let t = 0; t < 1; ) {
      await sleep(16)
      t = Math.min(1, (Date.now() - start) / ms)
      const k = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2
      await this.mouseEvent(step, 'mouseMoved', { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k }, more)
    }
    this.mouse = to
  }

  /** Débranche la manette imaginaire partout : les vraies marchent de nouveau. */
  async unplug() {
    for (const page of this.pages.values()) await page.eval('window.__demo?.unplug()').catch(() => {})
  }

  /** Range la souris dans un coin : elle ne survole plus rien. */
  async parkMouse() {
    this.mouse = null
    await this.ask({}, 'hideCursor')
    await this.mouseEvent({}, 'mouseMoved', { x: 2, y: 2 })
  }

  async play(steps) {
    for (const [i, step] of (steps ?? []).entries()) {
      if (this.stop) throw new Error(this.stop)
      const gesture = Object.keys(step).find((key) => key in GESTURES && key !== 'pause') ?? 'pause'
      try {
        await GESTURES[gesture](this, step)
      } catch (error) {
        throw new Error(`étape ${i + 1} (${JSON.stringify(step)}) : ${error.message}`)
      }
      // Une petite respiration après chaque geste : un robot trop rapide fait « faux » à l'écran
      const isWait = gesture.startsWith('attendre')
      if (gesture !== 'pause' && gesture !== 'touche') await this.rest(step.pause ?? (isWait ? 0 : this.quick ? 250 : 500))
    }
    if (this.stop) throw new Error(this.stop)
  }
}

/** Tous les gestes connus. En ajouter un = ajouter une ligne ici (et dans la liste en haut du fichier). */
const GESTURES = {
  ...PAD_GESTURES,
  ...GAME_GESTURES,
  pause: (player, step) => player.rest(step.pause),
  touche: async (player, step) => {
    const page = await player.page(step.fenetre)
    const [key, ...held] = step.touche.split('+').reverse()
    if (player.mouse) await player.parkMouse() // (au clavier, le curseur n'a rien à faire à l'écran)
    for (let i = 0; i < (step.fois ?? 1); i++) {
      if (held.length) {
        const modifiers = held.reduce((sum, name) => sum + ({ Alt: 1, Ctrl: 2, Maj: 8 }[name] ?? 0), 0)
        const base = { key, code: key.length === 1 ? `Key${key.toUpperCase()}` : key, windowsVirtualKeyCode: { Tab: 9, ArrowLeft: 37, ArrowRight: 39 }[key] ?? key.toUpperCase().charCodeAt(0), modifiers }
        await page.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...base })
        await page.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base })
      } else await page.key(key)
      await player.rest(step.pause ?? 700)
      if (player.stop) return
    }
  },
  clic: async (player, step) => {
    const at = await player.place(step, step.clic)
    await player.moveTo(step, at)
    await sleep(180)
    await player.mouseEvent(step, 'mousePressed', at, { button: 'left', clickCount: 1 })
    await sleep(60)
    await player.mouseEvent(step, 'mouseReleased', at, { button: 'left', clickCount: 1 })
  },
  survol: async (player, step) => player.moveTo(step, await player.place(step, step.survol)),
  glisser: async (player, step) => {
    if (step.de) await player.moveTo({ ...step, duree: undefined }, await player.place(step, step.de))
    if (!player.mouse) throw new Error('« glisser » : dire d\'où partir avec « de »')
    await player.mouseEvent(step, 'mousePressed', player.mouse, { button: 'left', clickCount: 1 })
    await player.moveTo({ duree: 1500, ...step }, await player.place(step, step.glisser), { button: 'left', buttons: 1 })
    await player.mouseEvent(step, 'mouseReleased', player.mouse, { button: 'left', clickCount: 1 })
  },
  defiler: async (player, step) => {
    if (step.sur) await player.moveTo(step, await player.place(step, step.sur))
    const at = player.mouse ?? (await player.place(step, { x: 0.5, y: 0.5 }))
    const ticks = Math.max(1, Math.round((step.duree ?? 1500) / 32))
    for (let i = 0; i < ticks; i++) {
      await player.mouseEvent(step, 'mouseWheel', at, { deltaX: 0, deltaY: step.defiler / ticks })
      await sleep(32)
    }
  },
  attendre: (player, step) => player.until(() => player.ask(step, 'seen', step.attendre, step.dans), `« ${step.attendre} » n'est pas apparu`, step.max),
  attendreFin: (player, step) => player.until(async () => !(await player.ask(step, 'seen', step.attendreFin, step.dans)), `« ${step.attendreFin} » est resté`, step.max),
  // Une image qui manque ne fait pas rater le plan : on le note dans le bilan
  attendreImages: async (player, step) => {
    const end = Date.now() + (step.max ?? MAX_WAIT)
    let state = await player.ask(step, 'images')
    while (state.loading && Date.now() < end) {
      await sleep(150)
      state = await player.ask(step, 'images')
    }
    if (state.loading) player.notes.push(`${state.loading} image(s) pas encore chargée(s)`)
    if (state.broken) player.notes.push(`${state.broken} image(s) absente(s) à la source`)
  },
  bouton: (player, step) => player.bridge(step.bouton === 'long' ? '/bouton-long' : '/bouton-court', 'POST')
}
