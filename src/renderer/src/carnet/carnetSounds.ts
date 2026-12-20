// Les petits sons du Carnet : une récompense douce, jamais une alarme (J'aime, réaction, note en étoiles, conseil
// envoyé, avis publié, un calque qui s'ouvre ou se ferme). Comme les autres sons de Gamer Room, aucun fichier audio :
// ils sont fabriqués avec les deux briques de home/synth.ts, une NOTE et un SOUFFLE.
// Le volume est celui des « sons de l'interface » des Paramètres (uiSounds.ts) : coupés là-bas, coupés ici.
import { breath, tone, voice, type Voice } from '../home/synth'
import { uiSoundVolume } from '../uiSounds'

/** Prépare un son au volume du joueur, ou null si les sons de l'interface sont coupés. */
function play(level: number): Voice | null {
  const volume = uiSoundVolume()
  return volume > 0 ? voice(volume, level) : null
}

/** Une gamme douce (pentatonique) : chaque demi-étoile monte d'une note, 5 étoiles = la plus haute. */
const SCALE = [262, 294, 330, 392, 440, 523, 587, 659, 784, 880]

export const carnetSounds = {
  /** J'aime : un « pop » qui monte. */
  like(): void {
    const v = play(1)
    if (!v) return
    tone(v, { from: 740, to: 1180, length: 0.11, level: 0.5, attack: 0.004 })
    tone(v, { from: 1480, length: 0.16, level: 0.22, delay: 0.06, attack: 0.004 })
    breath(v, { from: 3200, length: 0.05, level: 0.12, q: 2 })
  },
  /** On retire un J'aime (ou une réaction) : la même note, qui redescend. */
  unlike(): void {
    const v = play(0.7)
    if (v) tone(v, { from: 620, to: 420, length: 0.1, level: 0.3, attack: 0.004 })
  },
  /** Une note en étoiles : plus c'est haut, plus c'est aigu ; 5 étoiles = un petit accord qui monte. */
  stars(rating: number): void {
    const v = play(0.9)
    if (!v) return
    tone(v, { from: SCALE[Math.max(0, Math.min(9, rating - 1))], length: 0.16, level: 0.38, type: 'triangle', attack: 0.004 })
    if (rating === 10) {
      ;[523, 659, 784, 1047].forEach((from, i) => tone(v, { from, length: 0.5, level: 0.22, delay: 0.07 + i * 0.07, type: 'triangle', attack: 0.004 }))
      breath(v, { from: 5200, to: 7400, length: 0.6, level: 0.05, delay: 0.1, q: 0.8, attack: 0.08 })
    }
  },
  /** Une réaction rapide, un jeu mis dans la pile, un merci : une petite bulle. */
  react(): void {
    const v = play(0.9)
    if (!v) return
    tone(v, { from: 480, to: 920, length: 0.08, level: 0.4, attack: 0.004 })
    tone(v, { from: 920, to: 1380, length: 0.1, level: 0.25, delay: 0.06, attack: 0.004 })
  },
  /** Un calque qui s'ouvre par-dessus (écrire un avis, conseiller un jeu…). */
  open(): void {
    const v = play(0.6)
    if (v) breath(v, { from: 380, to: 1100, length: 0.22, level: 0.14, q: 0.9, attack: 0.05 })
  },
  close(): void {
    const v = play(0.5)
    if (v) breath(v, { from: 1000, to: 340, length: 0.18, level: 0.1, q: 0.9, attack: 0.03 })
  },
  /** Conseil envoyé : un souffle qui part, puis deux notes claires. */
  send(): void {
    const v = play(1)
    if (!v) return
    breath(v, { from: 420, to: 3600, length: 0.34, level: 0.2, q: 1.3, attack: 0.06 })
    tone(v, { from: 784, length: 0.3, level: 0.24, delay: 0.24, type: 'triangle', attack: 0.004 })
    tone(v, { from: 1175, length: 0.45, level: 0.2, delay: 0.32, type: 'triangle', attack: 0.004 })
  },
  /** Avis publié : un accord posé. */
  publish(): void {
    const v = play(1)
    if (!v) return
    ;[523, 659, 784].forEach((from, i) => tone(v, { from, length: 0.42, level: 0.2, delay: i * 0.035, type: 'triangle', attack: 0.004 }))
  }
}
