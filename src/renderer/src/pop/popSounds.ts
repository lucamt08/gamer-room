// Les sons de la DA « Pop » : très courts, clairs et joyeux, comme de petits boutons en plastique. Se déplacer fait
// un « tic » de quelques millisecondes, valider une petite note ronde, revenir un souffle grave qui remonte.
// Fabriqués par home/synth.ts (aucun fichier audio) ; quand ils sont joués : home/hubSounds.ts.

import type { HubSounds } from '../home/hubSounds'
import { breath, tone, voice } from '../home/synth'

export const popSounds: HubSounds = {
  // Un « tic » : deux notes très brèves (une médium, une aiguë) et un minuscule claquement
  move(volume, fast) {
    const v = voice(volume, fast ? 0.32 : 0.55)
    const pitch = 0.98 + Math.random() * 0.04
    tone(v, { from: 1760 * pitch, to: 1660 * pitch, length: 0.014, level: 0.5, attack: 0.002 })
    tone(v, { from: 4400 * pitch, length: 0.009, level: 0.22, attack: 0.001 })
    breath(v, { from: 3000, length: 0.005, level: 0.5, q: 1.2 })
  },

  // Un tic un peu plus haut : on change d'étage (rangée de jeux ↔ barre d'icônes)
  shift(volume) {
    const v = voice(volume, 0.5)
    tone(v, { from: 3300, to: 3100, length: 0.018, level: 0.5, attack: 0.002 })
    tone(v, { from: 6600, length: 0.01, level: 0.16, attack: 0.001 })
  },

  // Une petite note ronde et douce (elle monte doucement, puis s'éteint), avec un reflet aigu
  open(volume) {
    const v = voice(volume, 0.55)
    tone(v, { from: 659, length: 0.14, level: 0.6, attack: 0.018 })
    tone(v, { from: 2637, length: 0.08, level: 0.06, attack: 0.012 })
    tone(v, { from: 988, length: 0.11, level: 0.3, attack: 0.012, delay: 0.07 })
  },

  // Un petit clic, puis un souffle grave qui remonte (comme une page qu'on referme)
  back(volume) {
    const v = voice(volume, 0.55)
    tone(v, { from: 1400, to: 1100, length: 0.022, level: 0.4, attack: 0.002 })
    breath(v, { from: 210, to: 720, length: 0.36, level: 0.7, attack: 0.08, q: 2.2, delay: 0.015 })
  },

  // Une note sourde et basse : la rangée s'arrête là
  edge(volume) {
    const v = voice(volume, 0.55)
    tone(v, { from: 392, to: 370, length: 0.075, level: 0.6, attack: 0.004 })
    tone(v, { from: 196, length: 0.06, level: 0.25, attack: 0.004 })
  },

  // Trois notes rapides qui montent, la dernière résonne un peu
  launch(volume) {
    const v = voice(volume, 0.5)
    tone(v, { from: 659, length: 0.12, level: 0.5, attack: 0.01 })
    tone(v, { from: 880, length: 0.12, level: 0.5, attack: 0.01, delay: 0.085 })
    tone(v, { from: 1319, length: 0.5, level: 0.45, attack: 0.01, delay: 0.17 })
    tone(v, { from: 2637, length: 0.3, level: 0.08, attack: 0.01, delay: 0.17 })
  }
}
