// Pilotage de l'interface de Gamer Room par le port de débogage de Chromium (« CDP »).
// Le robot s'y branche comme le ferait l'outil « Inspecter » d'un navigateur : il peut lire la page,
// y lancer du code, envoyer des touches du clavier et des clics de souris.
// (Node 22+ : WebSocket et fetch sont fournis, rien à installer.)

/** Touches connues : nom → code Windows. */
const KEYS = {
  Enter: 13,
  Escape: 27,
  Tab: 9,
  Backspace: 8,
  ' ': 32,
  ArrowLeft: 37,
  ArrowUp: 38,
  ArrowRight: 39,
  ArrowDown: 40,
  F3: 114
}

/**
 * Les pages de l'appli (hub, rideau « #curtain », menu en jeu « #overlay »…). Sauf le voile du plein écran (zoom.html,
 * main/hubZoom.ts), préparé à chaque retour au hub : sans « # » lui aussi, le robot le prenait parfois pour le hub, et ses
 * touches se perdaient (« Jeu normal » introuvable dans le carrousel, 24/12/2026).
 */
export async function listPages(port) {
  // (Une prise tenue par un autre programme accepte l'appel mais ne répond jamais : voir freePort dans autonome.mjs)
  const response = await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(ANSWER_MS) })
  return (await response.json()).filter((target) => target.type === 'page' && !target.url.includes('zoom.html'))
}

/** L'interface doit répondre dans ce temps à la connexion ; une commande peut durer plus longtemps (une promesse attendue). */
const ANSWER_MS = 8_000
const COMMAND_MS = 60_000

/** Une page de l'appli, pilotée par le port de débogage. */
export class Page {
  constructor(target) {
    this.target = target
    this.nextId = 1
    this.pending = new Map()
    /** Erreurs et messages de la console de la page, notés pendant les tests. */
    this.consoleErrors = []
  }

  async open() {
    this.socket = new WebSocket(this.target.webSocketDebuggerUrl)
    await new Promise((resolve, reject) => {
      this.socket.addEventListener('open', resolve, { once: true })
      this.socket.addEventListener('error', () => reject(new Error(`Connexion impossible à ${this.target.url}`)), { once: true })
      setTimeout(() => reject(new Error(`Pas de réponse de ${this.target.url}`)), ANSWER_MS).unref()
    })
    this.socket.addEventListener('message', (event) => {
      const message = JSON.parse(event.data)
      if (message.id && this.pending.has(message.id)) {
        const { resolve, reject } = this.pending.get(message.id)
        this.pending.delete(message.id)
        if (message.error) reject(new Error(message.error.message))
        else resolve(message.result)
      } else if (message.method === 'Runtime.exceptionThrown') {
        const details = message.params.exceptionDetails
        this.consoleErrors.push({ t: Date.now(), text: details.exception?.description ?? details.text })
      } else if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
        const text = message.params.args.map((a) => a.value ?? a.description ?? '').join(' ')
        this.consoleErrors.push({ t: Date.now(), text })
      }
    })
    this.socket.addEventListener('close', () => {
      for (const { reject } of [...this.pending.values()]) reject(new Error('Page fermée'))
      this.pending.clear()
    })
    await this.send('Runtime.enable')
    return this
  }

  send(method, params = {}) {
    const id = this.nextId++
    return new Promise((resolve, reject) => {
      // (Page fermée ou figée en pleine commande : la réponse ne viendrait jamais)
      const timer = setTimeout(() => {
        this.pending.delete(id)
        reject(new Error(`L'interface n'a pas répondu à ${method} en ${COMMAND_MS / 1000} s`))
      }, COMMAND_MS)
      const once = (then) => (value) => {
        clearTimeout(timer)
        then(value)
      }
      this.pending.set(id, { resolve: once(resolve), reject: once(reject) })
      this.socket.send(JSON.stringify({ id, method, params }))
    })
  }

  /** Lance du code dans la page et renvoie son résultat (les promesses sont attendues). */
  async eval(expression) {
    const result = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text)
    }
    return result.result.value
  }

  /** Appuie sur une touche (ex. 'Enter', 'Escape', 'ArrowRight', 'a'). */
  async key(name) {
    const code = KEYS[name] ?? name.toUpperCase().charCodeAt(0)
    const base = { key: name, code: name.length === 1 ? `Key${name.toUpperCase()}` : name, windowsVirtualKeyCode: code, nativeVirtualKeyCode: code }
    await this.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...base })
    if (name === 'Enter') await this.send('Input.dispatchKeyEvent', { type: 'char', text: '\r', ...base })
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base })
  }

  /** Clique au milieu d'un élément. `find` : du code qui renvoie l'élément (ex. `document.querySelector('.x')`). */
  async click(find) {
    const point = await this.eval(`(() => {
      const element = ${find}
      if (!element) return null
      const r = element.getBoundingClientRect()
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
    })()`)
    if (!point) return false
    const mouse = { x: point.x, y: point.y, button: 'left', clickCount: 1 }
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: point.x, y: point.y })
    await this.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...mouse })
    await this.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...mouse })
    return true
  }

  close() {
    this.socket?.close()
  }
}
