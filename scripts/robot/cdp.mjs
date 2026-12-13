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

/** Les pages de l'appli (hub, rideau « #curtain », menu en jeu « #overlay »…). */
export async function listPages(port) {
  const response = await fetch(`http://127.0.0.1:${port}/json`)
  return (await response.json()).filter((target) => target.type === 'page')
}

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
    await this.send('Runtime.enable')
    return this
  }

  send(method, params = {}) {
    const id = this.nextId++
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject })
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
