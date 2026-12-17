// La « télécommande » d'un navigateur que Gamer Room a démarré lui-même (webPlayers.ts) : le protocole des outils de
// développement de Chrome (« DevTools Protocol »), passé par un TUYAU entre les deux programmes
// (--remote-debugging-pipe). Un tuyau plutôt qu'un port réseau : seul Gamer Room peut s'en servir (un port, même
// local, serait ouvert à tous les programmes du PC, qui pourraient y lire les comptes connectés).
//
// Le navigateur lit les commandes sur son entrée n° 3 et répond sur sa sortie n° 4 : des messages JSON séparés par
// un caractère nul. Chaque commande a un numéro ; la réponse porte le même.

import type { Readable, Writable } from 'node:stream'

/** Réponse en erreur, ou navigateur fermé pendant l'attente */
export class CdpError extends Error {}

interface Pending {
  resolve: (result: Record<string, unknown>) => void
  reject: (error: Error) => void
  timer: NodeJS.Timeout
}

export class CdpPipe {
  private nextId = 0
  private pending = new Map<number, Pending>()
  private buffer = ''
  private closed = false
  /** Une page du navigateur, rattachée une fois pour toutes (adresse de la page → numéro de session) */
  private sessions = new Map<string, string>()

  constructor(
    private readonly input: Writable,
    output: Readable,
    private readonly onClose: () => void
  ) {
    output.setEncoding('utf8')
    output.on('data', (chunk: string) => this.receive(chunk))
    output.on('close', () => this.close())
    output.on('error', () => this.close())
    input.on('error', () => this.close())
  }

  get isClosed(): boolean {
    return this.closed
  }

  private receive(chunk: string): void {
    this.buffer += chunk
    let end: number
    while ((end = this.buffer.indexOf('\0')) >= 0) {
      const text = this.buffer.slice(0, end)
      this.buffer = this.buffer.slice(end + 1)
      let message: { id?: number; result?: Record<string, unknown>; error?: { message?: string }; method?: string; params?: { sessionId?: string } }
      try {
        message = JSON.parse(text)
      } catch {
        continue
      }
      // Une page fermée (ou rechargée ailleurs) : sa session ne sert plus
      if (message.method === 'Target.detachedFromTarget' && message.params?.sessionId) {
        for (const [target, session] of this.sessions) if (session === message.params.sessionId) this.sessions.delete(target)
      }
      const waiting = message.id !== undefined ? this.pending.get(message.id) : undefined
      if (!waiting || message.id === undefined) continue
      this.pending.delete(message.id)
      clearTimeout(waiting.timer)
      if (message.error) waiting.reject(new CdpError(message.error.message ?? 'Erreur du navigateur'))
      else waiting.resolve(message.result ?? {})
    }
  }

  private close(): void {
    if (this.closed) return
    this.closed = true
    for (const waiting of this.pending.values()) {
      clearTimeout(waiting.timer)
      waiting.reject(new CdpError('Navigateur fermé'))
    }
    this.pending.clear()
    this.sessions.clear()
    this.onClose()
  }

  /** Une commande (ex. « Browser.close ») ; `sessionId` : pour une page précise. */
  send(method: string, params: Record<string, unknown> = {}, sessionId?: string, timeoutMs = 8_000): Promise<Record<string, unknown>> {
    if (this.closed) return Promise.reject(new CdpError('Navigateur fermé'))
    const id = ++this.nextId
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id)
        reject(new CdpError(`Le navigateur ne répond pas (${method})`))
      }, timeoutMs)
      this.pending.set(id, { resolve, reject, timer })
      this.input.write(JSON.stringify({ id, method, params, sessionId }) + '\0')
    })
  }

  /**
   * Exécute `expression` (JavaScript) dans la première page dont l'adresse commence par `urlStart`, et renvoie sa
   * valeur (une promesse est attendue). null : pas de page à cette adresse.
   */
  async evaluate<T>(urlStart: string, expression: string, timeoutMs = 8_000): Promise<T | null> {
    const session = await this.sessionFor(urlStart)
    if (!session) return null
    const reply = (await this.send(
      'Runtime.evaluate',
      { expression, awaitPromise: true, returnByValue: true },
      session,
      timeoutMs
    )) as { result?: { value?: T }; exceptionDetails?: { exception?: { description?: string }; text?: string } }
    if (reply.exceptionDetails) {
      throw new CdpError(reply.exceptionDetails.exception?.description ?? reply.exceptionDetails.text ?? 'Erreur dans la page')
    }
    return reply.result?.value ?? null
  }

  private async sessionFor(urlStart: string): Promise<string | null> {
    const targets = ((await this.send('Target.getTargets')).targetInfos ?? []) as { targetId: string; type: string; url: string }[]
    const page = targets.find((t) => t.type === 'page' && t.url.startsWith(urlStart))
    if (!page) return null
    const known = this.sessions.get(page.targetId)
    if (known) return known
    const { sessionId } = (await this.send('Target.attachToTarget', { targetId: page.targetId, flatten: true })) as { sessionId: string }
    this.sessions.set(page.targetId, sessionId)
    return sessionId
  }
}
