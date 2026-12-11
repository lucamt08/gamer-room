// Les sons de la DA « Cinéma » : feutrés et aériens, presque sans notes. Se déplacer fait un tout petit « tss »
// étouffé, ouvrir et fermer font un souffle qui monte ou qui descend. Rien ne claque.
// Fabriqués par home/synth.ts (aucun fichier audio) ; quand ils sont joués : home/hubSounds.ts.

import type { HubSounds } from '../home/hubSounds'
import { breath, tone, voice } from '../home/synth'

export const cinemaSounds: HubSounds = {
  // Un « tss » très court, sans hauteur précise, avec un tout petit fond grave pour qu'il ne soit pas « sec »
  move(volume, fast) {
    const v = voice(volume, fast ? 0.3 : 0.5)
    const pitch = 0.95 + Math.random() * 0.1 // jamais deux fois exactement le même
    breath(v, { from: 3900 * pitch, length: 0.024, level: 0.8, q: 0.7 })
    tone(v, { from: 190, to: 120, length: 0.03, level: 0.16 })
  },

  // Un souffle court qui glisse (on change d'étage dans l'accueil)
  shift(volume) {
    const v = voice(volume, 0.4)
    breath(v, { from: 2200, to: 4800, length: 0.2, level: 0.6, attack: 0.05, q: 0.6 })
  },

  // Un souffle qui monte, avec deux notes très douces qui s'allument derrière (une quinte)
  open(volume) {
    const v = voice(volume, 0.42)
    breath(v, { from: 2400, to: 6400, length: 0.26, level: 0.7, attack: 0.06, q: 0.7 })
    tone(v, { from: 784, length: 0.34, level: 0.2, attack: 0.03 })
    tone(v, { from: 1175, length: 0.42, level: 0.14, attack: 0.05, delay: 0.04 })
  },

  // L'inverse : le souffle redescend, une seule note plus grave
  back(volume) {
    const v = voice(volume, 0.4)
    breath(v, { from: 5200, to: 1900, length: 0.22, level: 0.6, attack: 0.03, q: 0.7 })
    tone(v, { from: 587, length: 0.26, level: 0.16, attack: 0.03 })
  },

  // Un petit choc sourd : on ne peut pas aller plus loin
  edge(volume) {
    const v = voice(volume, 0.5)
    tone(v, { from: 150, to: 86, length: 0.11, level: 0.7, attack: 0.004 })
    breath(v, { from: 900, length: 0.05, level: 0.25, q: 0.8 })
  },

  // Un long souffle qui s'ouvre, puis trois notes qui s'installent l'une après l'autre
  launch(volume) {
    const v = voice(volume, 0.42)
    breath(v, { from: 700, to: 7000, length: 1.1, level: 0.55, attack: 0.5, q: 0.5 })
    tone(v, { from: 392, length: 1.5, level: 0.22, attack: 0.25 })
    tone(v, { from: 587, length: 1.4, level: 0.18, attack: 0.3, delay: 0.16 })
    tone(v, { from: 880, length: 1.3, level: 0.14, attack: 0.3, delay: 0.32 })
  }
}
