// Gyroscope des manettes PlayStation → de combien la manette a tourné (vers la droite, vers le haut), en degrés.
//
// windowManager.ts lit dans chaque rapport la VITESSE de rotation (en degrés par seconde). Ici, on la multiplie
// par le temps écoulé depuis le rapport précédent : ça donne l'angle parcouru. padRelay.ts vient chercher ce
// cumul ~60 fois par seconde (takeMotion) et l'envoie à l'interface (pointeur du clavier virtuel).
//
// Dérive : au repos, un gyroscope ne dit jamais exactement 0 (« biais » d'environ 1 °/s, qui change avec la
// température). Sans correction, le pointeur glisserait tout seul. Quand la manette est immobile (posée ou
// tenue sans bouger), on apprend ce biais petit à petit et on le retire de chaque mesure.
//
// Les axes (comme SDL) : x vers la droite, y vers le haut, z vers le joueur. Tourner la manette vers la droite
// (comme une lampe torche) = y négatif ; l'incliner comme un volant vers la droite = z négatif ; lever le
// haut de la manette vers le plafond = x positif.

/** En dessous de cette vitesse (°/s, biais retiré) sur les trois axes, la manette est considérée immobile. */
const STILL_SPEED = 3
/** Immobile depuis au moins ce temps (s) : on apprend le biais. */
const STILL_DELAY = 0.2
/** Vitesse d'apprentissage du biais : il rejoint la mesure en ~1 s (0,2 s tant qu'il n'a jamais été appris). */
const BIAS_TIME = 1
const FIRST_BIAS_TIME = 0.2
/**
 * Petits tremblements (°/s) : sous DEADZONE, ignorés (le pointeur reste immobile, même manette posée) ; entre DEADZONE
 * et FULL_SPEED, réduits en douceur ; au-dessus, le mouvement passe EN ENTIER. (Avant, on retirait 0,8 °/s à tout :
 * les mouvements lents, ceux qui visent une touche voisine, étaient freinés.)
 */
const DEADZONE = 0.5
const FULL_SPEED = 1.6
/** Plus de ce temps (s) entre deux mesures : la manette s'était arrêtée d'envoyer, on ne compte pas l'écart. */
const MAX_GAP = 0.1

type Vector = { x: number; y: number; z: number }

interface PadMotionState {
  lastSensorTime: number | null
  lastWallTime: number
  bias: Vector
  biasLearned: boolean
  stillFor: number
}

const pads = new Map<string, PadMotionState>()
/** Angles parcourus depuis le dernier takeMotion (toutes manettes confondues). */
let right = 0
let up = 0

/** Une mesure du gyroscope (°/s) d'une manette, avec l'heure de sa propre horloge (s) si elle en a une. */
export function addGyroSample(path: string, gyro: Vector, sensorTime: number | null): void {
  const wallTime = performance.now() / 1000
  let pad = pads.get(path)
  if (!pad) {
    pad = { lastSensorTime: null, lastWallTime: wallTime, bias: { x: 0, y: 0, z: 0 }, biasLearned: false, stillFor: 0 }
    pads.set(path, pad)
  }
  // Temps écoulé : l'horloge de la manette (précise), sinon celle du PC (si l'horloge de la manette a fait
  // le tour de son compteur, ou n'existe pas)
  let dt = sensorTime !== null && pad.lastSensorTime !== null ? sensorTime - pad.lastSensorTime : -1
  if (dt <= 0 || dt > MAX_GAP) dt = wallTime - pad.lastWallTime
  pad.lastSensorTime = sensorTime
  pad.lastWallTime = wallTime
  if (dt <= 0 || dt > MAX_GAP) return

  const speed = { x: gyro.x - pad.bias.x, y: gyro.y - pad.bias.y, z: gyro.z - pad.bias.z }
  const still = Math.abs(speed.x) < STILL_SPEED && Math.abs(speed.y) < STILL_SPEED && Math.abs(speed.z) < STILL_SPEED
  pad.stillFor = still ? pad.stillFor + dt : 0
  if (pad.stillFor >= STILL_DELAY) {
    const k = Math.min(1, dt / (pad.biasLearned ? BIAS_TIME : FIRST_BIAS_TIME))
    pad.bias = { x: pad.bias.x + speed.x * k, y: pad.bias.y + speed.y * k, z: pad.bias.z + speed.z * k }
    if (pad.stillFor >= STILL_DELAY + FIRST_BIAS_TIME * 3) pad.biasLearned = true
  }
  // Pas encore de biais connu (manette tout juste vue) : on ne bouge rien, il serait faux
  if (!pad.biasLearned) return

  const soft = (v: number): number =>
    Math.abs(v) <= DEADZONE ? 0 : v * Math.min(1, (Math.abs(v) - DEADZONE) / (FULL_SPEED - DEADZONE))
  // Horizontal : tourner OU incliner comme un volant, le mouvement le plus franc des deux (jamais les deux
  // additionnés : ils se feraient doubler)
  const turn = Math.abs(speed.y) >= Math.abs(speed.z) ? speed.y : speed.z
  right += -soft(turn) * dt
  up += soft(speed.x) * dt
}

/** La manette a été débranchée : on oublie son biais (il sera réappris). */
export function forgetPad(path: string): void {
  pads.delete(path)
}

/** De combien les manettes ont tourné (en degrés) depuis le dernier appel. Remet le cumul à zéro. */
export function takeMotion(): { right: number; up: number } {
  const motion = { right, up }
  right = 0
  up = 0
  return motion
}
