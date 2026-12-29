// Le petit programme à part qui lit les fenêtres des magasins (uia.ts) pour Gamer Room.
//
// Pourquoi à part : une fenêtre qui ne répond plus fait attendre celui qui la lit, et une erreur de Windows peut l'arrêter
// net. Ici, ça ne touche que ce petit programme : Gamer Room (souris, clavier, animations) ne s'en aperçoit pas, et en
// relance un autre (index.ts). Il n'existe que le temps d'une installation ou d'une question.

import { actOn, asksPassword, findInWindow, readWindow } from './uia'
import type { ReaderAnswer, ReaderRequest } from './windowNodes'

function resultOf(request: ReaderRequest): ReaderAnswer['result'] {
  if (request.do === 'read') return readWindow(request.hwnd, request.kind)
  if (request.do === 'find') return findInWindow(request.hwnd, request.search)
  if (request.do === 'password') return asksPassword(request.hwnd)
  return actOn(request.hwnd, request.node, request.do)
}

function answerTo(request: ReaderRequest): ReaderAnswer {
  try {
    return { id: request.id, result: resultOf(request) }
  } catch (error) {
    return { id: request.id, result: null, error: error instanceof Error ? error.message : String(error) }
  }
}

process.parentPort.on('message', (event) => process.parentPort.postMessage(answerTo(event.data as ReaderRequest)))
