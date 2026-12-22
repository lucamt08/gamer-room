// La manette des démos filmées (demo.mjs) : c'est la façon NORMALE de se déplacer dans une vidéo (choix de Luca) : pas de
// curseur, la sélection qui bouge, les légendes de la manette. L'appli croit qu'une vraie manette est branchée
// (demo-page.mjs) : rien n'est imité, c'est sa propre navigation qui répond.
//
//   { "manette": "A" }                               un bouton (la liste est dans CONTROLS)
//   { "manette": "bas", "fois": 2 }                  plusieurs appuis (« rythme » : le temps entre deux, en ms)
//   { "manette": "droite", "tenir": 1500 }           garde appuyé (le carrousel accélère)
//   { "manette": "droite", "jusqua": "Elden Ring" }  appuie jusqu'à voir ce texte (« fois » : au plus, 40 sinon)
//   { "aller": "Jaquette" }                          va dessus tout seul, avec la croix, sans valider
//   { "choisir": "Jaquette" }                        va dessus, puis A
//   { "ecrire": "elden" }                            tape sur le clavier virtuel, lettre par lettre (« Menu » = OK)
// « aller » pousse vers l'élément et s'arrête s'il n'avance plus : il n'essaie jamais les autres directions au hasard
// (elles pourraient changer un réglage). Il faut alors l'aider avec un « manette » avant.

/** Boutons (numéros de la disposition « standard » : A = croix, B = rond, X = carré, Y = triangle) et stick droit. */
export const CONTROLS = {
  A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, View: 8, Menu: 9, L3: 10,
  haut: 12, bas: 13, gauche: 14, droite: 15,
  'stick haut': { axis: 3, to: -1 }, 'stick bas': { axis: 3, to: 1 }
}
/** Le nom que donne chaque manette : il décide des boutons dessinés dans les légendes (controllers/identify.ts). */
export const PADS = { xbox: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', ps5: 'DualSense (robot)', ps4: 'DualShock 4 (robot)' }

/** Durée d'un appui, et temps entre deux appuis : posé quand on filme, rapide pour se mettre en place avant le plan. */
const PRESS_MS = 70
const RHYTHM_MS = 260
const QUICK_MS = 90
/** « aller » abandonne au bout de tant d'appuis. */
const MAX_PRESSES = 60

async function press(player, step, control, hold = PRESS_MS) {
  if (player.mouse) {
    await player.parkMouse()
    await player.ask(step, 'device', true)
  }
  const heard = await player.ask(step, 'press', CONTROLS[control], hold, player.pad)
  if (!heard) throw new Error("Gamer Room n'a pas la main : il n'entend pas la manette")
}

const rhythm = (player, step) => player.rest(step.rythme ?? (player.quick ? QUICK_MS : RHYTHM_MS))

async function goTo(player, step, target) {
  const look = () => player.until(() => player.ask(step, 'steer', target, step.dans), `« ${target} » n'est pas à l'écran`, step.max)
  const tried = new Set()
  let view = await look()
  for (let i = 0; i < MAX_PRESSES && !view.there; i++) {
    const way = view.ways.find((name) => !tried.has(`${view.here} ${name}`))
    if (!way) break
    tried.add(`${view.here} ${way}`)
    await press(player, step, way)
    await rhythm(player, step)
    view = await look()
  }
  if (!view.there) throw new Error(`« ${target} » : la croix n'y mène pas toute seule (arrêtée sur « ${view.name} »)`)
}

export const PAD_GESTURES = {
  manette: async (player, step) => {
    const seen = () => player.ask(step, 'seen', step.jusqua, step.dans)
    const times = step.fois ?? (step.jusqua ? 40 : 1)
    for (let i = 0; i < times && !player.stop; i++) {
      if (step.jusqua && (await seen())) return
      await press(player, step, step.manette, step.tenir)
      await rhythm(player, step)
    }
    if (step.jusqua && !player.stop && !(await seen())) throw new Error(`« ${step.jusqua} » pas vu après ${times} appuis`)
  },
  aller: (player, step) => goTo(player, step, step.aller),
  choisir: async (player, step) => {
    await goTo(player, step, step.choisir)
    await rhythm(player, step)
    await press(player, step, 'A')
  },
  ecrire: async (player, step) => {
    const page = await player.page(step.fenetre)
    for (const letter of step.ecrire) {
      if (player.stop) return
      // (hors du plan, ou pas de touche pour ce caractère : l'écrire directement)
      if (!player.quick && /[a-z0-9]/i.test(letter) && (await player.ask(step, 'hasKey', letter))) {
        await goTo(player, { ...step, rythme: step.rythme ?? 110 }, letter)
        await press(player, step, 'A')
      } else await page.send('Input.insertText', { text: letter })
      await player.rest(90)
    }
  }
}
