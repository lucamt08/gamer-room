// Dessin de la manette Xbox (Series / One), vue de face, d'après une vraie photo (Wikimedia Commons, « XBox Series
// SX Aquashift Special Edition Controller ») : contour et place de chaque bouton relevés point par point. Sert
// aussi aux manettes d'autres marques « façon Xbox » (GameSir, 8BitDo…).
// Ce qui la rend reconnaissable : sticks DÉCALÉS (gauche en haut, droit en bas), croix dans une coupelle ronde,
// boutons A B X Y en haut à droite, bouton Xbox (le logo) tout en haut, boutons de tranche qui épousent le haut,
// poignées qui s'écartent en pointe vers le bas. Pièces communes : artParts.tsx.

import { FAMILY_LABEL } from '../controllerFamily'
import {
  ArtSvg,
  Body,
  BodyFinish,
  Bumper,
  DPadArms,
  GlyphLetter,
  GlyphMenu,
  GlyphView,
  LogoXbox,
  MIRROR,
  PillBtn,
  RoundBtn,
  Stick,
  Trigger,
  smoothSymmetricPath,
  useArtCtx,
  type ArtProps
} from './artParts'

// Contour : moitié gauche relevée sur la photo (les épaules comprennent le haut des boutons de tranche).
const BODY = smoothSymmetricPath([
  [320, 66], [233, 66], [219, 57], [205, 54], [184, 55], [158, 64], [138, 79], [123, 101], [111, 124], [97, 158],
  [75, 220], [58, 290], [50, 323], [47, 354], [51, 381], [61, 402], [72, 415], [86, 424], [100, 428], [113, 421],
  [131, 401], [153, 378], [176, 355], [198, 339], [213, 334], [234, 332], [320, 331]
])

// Bouton de tranche gauche (LB) : une bande qui suit le haut de l'épaule, posée PAR-DESSUS le corps.
const LB = 'M 128 94 C 144 70 170 56 204 52 C 216 51 225 56 233 66 L 226 72 C 200 64 166 70 140 98 Z'
// Gâchette gauche (LT) : derrière, seul son haut dépasse au-dessus de l'épaule.
const LT = 'M 146 66 C 152 34 174 22 198 22 C 220 22 230 38 232 66 Z'

// Une branche de la croix (celle du haut, autour de 0,0) : les quatre se rejoignent au centre.
const DPAD_ARM = 'M -11 -32 Q -11 -36 -7 -36 L 7 -36 Q 11 -36 11 -32 L 11 -11 L 0 -1 L -11 -11 Z'

const FACE = { x: 471, y: 153, gap: 37, r: 17 }
const DPAD = { x: 241, y: 246 }

export default function XboxArt(props: ArtProps): React.JSX.Element {
  const ctx = useArtCtx(props)
  const { x, y, gap, r } = FACE
  return (
    <ArtSvg ctx={ctx} label={FAMILY_LABEL.xbox} bodyPath={BODY} className={props.className}>
      {/* Les gâchettes : de face, on n'en voit qu'un bout au-dessus des épaules */}
      <g transform="translate(0 12)">
        <Trigger ctx={ctx} index={6} d={LT} box={{ x: 144, y: 22, w: 90, h: 30 }} />
        <g transform={MIRROR}>
          <Trigger ctx={ctx} index={7} d={LT} box={{ x: 144, y: 22, w: 90, h: 30 }} />
        </g>
      </g>

      <g className="ca-shadowed">
        <Body ctx={ctx} d={BODY} />
      </g>
      <BodyFinish ctx={ctx} d={BODY} />

      {/* Boutons de tranche, par-dessus le haut du corps */}
      <Bumper ctx={ctx} index={4} d={LB} />
      <g transform={MIRROR}>
        <Bumper ctx={ctx} index={5} d={LB} />
      </g>

      {/* Bouton Xbox (16) en haut, avec son liseré lumineux */}
      <circle cx={320} cy={101} r={23} className="ca-guide-glow" />
      <RoundBtn ctx={ctx} index={16} cx={320} cy={101} r={19}>
        <LogoXbox cx={320} cy={101} r={13.5} />
      </RoundBtn>

      {/* Affichage (8), Menu (9) et Partage (17) */}
      <RoundBtn ctx={ctx} index={8} cx={277} cy={155} r={9}>
        <GlyphView cx={277} cy={155} s={9} />
      </RoundBtn>
      <RoundBtn ctx={ctx} index={9} cx={363} cy={155} r={9}>
        <GlyphMenu cx={363} cy={155} s={9} />
      </RoundBtn>
      <PillBtn ctx={ctx} index={17} cx={320} cy={187} w={18} h={10}>
        <path d="M 320 190 V 184.5 M 317.6 186.6 L 320 184.2 L 322.4 186.6" className="ca-glyph ca-glyph-thin" />
      </PillBtn>

      {/* Stick gauche en haut, stick droit en bas */}
      <Stick ctx={ctx} index={10} side={0} cx={169} cy={153} wellR={40} capR={30} />
      <Stick ctx={ctx} index={11} side={1} cx={399} cy={246} wellR={40} capR={30} />

      {/* Croix dans sa coupelle ronde */}
      <circle cx={DPAD.x} cy={DPAD.y} r={40} className="ca-hole" />
      <circle cx={DPAD.x} cy={DPAD.y} r={37} className="ca-dish-plate" fill={`url(#${ctx.id}-cap)`} />
      <circle cx={DPAD.x} cy={DPAD.y} r={29} className="ca-dish-groove" />
      <DPadArms ctx={ctx} cx={DPAD.x} cy={DPAD.y} arm={DPAD_ARM} depth={2} />
      <circle cx={DPAD.x} cy={DPAD.y} r={5} className="ca-dpad-center" />

      {/* A B X Y : Y en haut, B à droite, A en bas, X à gauche */}
      <RoundBtn ctx={ctx} index={3} cx={x} cy={y - gap} r={r}>
        <GlyphLetter cx={x} cy={y - gap} ch="Y" size={17} />
      </RoundBtn>
      <RoundBtn ctx={ctx} index={1} cx={x + gap} cy={y} r={r}>
        <GlyphLetter cx={x + gap} cy={y} ch="B" size={17} />
      </RoundBtn>
      <RoundBtn ctx={ctx} index={0} cx={x} cy={y + gap} r={r}>
        <GlyphLetter cx={x} cy={y + gap} ch="A" size={17} />
      </RoundBtn>
      <RoundBtn ctx={ctx} index={2} cx={x - gap} cy={y} r={r}>
        <GlyphLetter cx={x - gap} cy={y} ch="X" size={17} />
      </RoundBtn>
    </ArtSvg>
  )
}
