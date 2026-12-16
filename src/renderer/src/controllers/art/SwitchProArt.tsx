// Dessin de la manette Pro de Switch, vue de face, d'après une vraie photo (Wikimedia Commons,
// « Nintendo.Swtich.Pro.Controller.Black ») : contour et place de chaque bouton relevés point par point.
// Ce qui la rend reconnaissable : sticks DÉCALÉS comme sur Xbox, mais croix d'une seule pièce dans un creux rond,
// gros boutons X A B Y (X en haut, A à droite, B en bas, Y à gauche), petits « − » et « + » en haut, Capture
// (carré) et Home (la maison) juste dessous, longues poignées d'une matière mate, haut large et presque plat.
// Pièces communes : artParts.tsx.

import { FAMILY_LABEL } from '../controllerFamily'
import {
  ArtSvg,
  Body,
  BodyFinish,
  BodyPanel,
  Bumper,
  DPadArms,
  GlyphCapture,
  GlyphLetter,
  GlyphMinus,
  GlyphPlus,
  LogoHouse,
  MIRROR,
  RoundBtn,
  ShapeBtn,
  Stick,
  Trigger,
  pathShape,
  smoothSymmetricPath,
  useArtCtx,
  type ArtProps
} from './artParts'

// Contour : moitié gauche relevée sur la photo, du haut au milieu jusqu'au creux entre les poignées.
const BODY = smoothSymmetricPath([
  [320, 55], [201, 52], [159, 55], [107, 67], [73, 90], [55, 122], [47, 165], [38, 220], [25, 290], [16, 350],
  [17, 390], [30, 409], [58, 419], [90, 413], [113, 395], [134, 360], [153, 325], [170, 307], [205, 300], [320, 298]
])

// Poignées mates (découpées au contour du corps) : sous cette ligne, qui part du flanc et rejoint le creux.
const GRIP_LEFT = 'M 0 170 C 70 180 140 240 190 320 L 190 440 L 0 440 Z'

// Gâchette ZL (derrière) et bouton L (une bande sur le haut de l'épaule, par-dessus le corps), côté gauche.
const ZL = 'M 110 62 C 116 32 140 22 168 22 C 196 22 208 36 210 58 Z'
const L = 'M 70 100 C 94 70 138 56 200 53 L 207 62 C 150 64 110 78 84 108 Z'

// Une branche de la croix d'une seule pièce (celle du haut, autour de 0,0).
const DPAD_ARM = 'M -12 -30 Q -12 -34 -8 -34 L 8 -34 Q 12 -34 12 -30 L 12 -12 L 0 0 L -12 -12 Z'
const DPAD_GLYPH = 'M 0 -28 L 3.5 -23 L -3.5 -23 Z'

const FACE = { x: 475, y: 138, gap: 42, r: 19 }
const DPAD = { x: 227, y: 220 }
const CAPTURE = 'M 275 135 H 289 Q 291 135 291 137 V 149 Q 291 151 289 151 H 275 Q 273 151 273 149 V 137 Q 273 135 275 135 Z'

export default function SwitchProArt(props: ArtProps): React.JSX.Element {
  const ctx = useArtCtx(props)
  const { x, y, gap, r } = FACE
  return (
    <ArtSvg ctx={ctx} label={FAMILY_LABEL['switch-pro']} bodyPath={BODY} className={props.className}>
      {/* Les gâchettes : de face, on n'en voit qu'un bout au-dessus des épaules */}
      <g transform="translate(0 12)">
        <Trigger ctx={ctx} index={6} d={ZL} box={{ x: 108, y: 22, w: 104, h: 30 }} />
        <g transform={MIRROR}>
          <Trigger ctx={ctx} index={7} d={ZL} box={{ x: 108, y: 22, w: 104, h: 30 }} />
        </g>
      </g>
      <g className="ca-shadowed">
        <Body ctx={ctx} d={BODY} />
      </g>
      <BodyPanel ctx={ctx} d={GRIP_LEFT} fill="side" className="ca-panel ca-grip" />
      <g transform={MIRROR}>
        <BodyPanel ctx={ctx} d={GRIP_LEFT} fill="side" className="ca-panel ca-grip" />
      </g>
      <BodyFinish ctx={ctx} d={BODY} />

      {/* Boutons L (4) et R (5), par-dessus le haut du corps */}
      <Bumper ctx={ctx} index={4} d={L} />
      <g transform={MIRROR}>
        <Bumper ctx={ctx} index={5} d={L} />
      </g>

      {/* Les 4 petits voyants des joueurs, sur le bord du haut */}
      {[0, 1, 2, 3].map((i) => (
        <circle key={i} cx={188 + i * 9} cy={84} r={1.8} className={i === 0 ? 'ca-led ca-led-on' : 'ca-led'} />
      ))}

      {/* − (8) et + (9) */}
      <RoundBtn ctx={ctx} index={8} cx={253} cy={103} r={9}>
        <GlyphMinus cx={253} cy={103} s={9} />
      </RoundBtn>
      <RoundBtn ctx={ctx} index={9} cx={387} cy={103} r={9}>
        <GlyphPlus cx={387} cy={103} s={9} />
      </RoundBtn>

      {/* Capture (17, carré) et Home (16, rond) */}
      <rect x={270.5} y={132.5} width={23} height={21} rx={4} className="ca-hole" />
      <ShapeBtn ctx={ctx} index={17} shape={pathShape(CAPTURE)} depth={1.5}>
        <GlyphCapture cx={282} cy={143} s={14} />
      </ShapeBtn>
      <RoundBtn ctx={ctx} index={16} cx={358} cy={143} r={12}>
        <LogoHouse cx={358} cy={143} s={12} />
      </RoundBtn>

      <Stick ctx={ctx} index={10} side={0} cx={156} cy={143} wellR={42} capR={31} />
      <Stick ctx={ctx} index={11} side={1} cx={393} cy={216} wellR={46} capR={32} />

      {/* Croix d'une seule pièce, dans son creux rond */}
      <circle cx={DPAD.x} cy={DPAD.y} r={42} className="ca-recess ca-recess-deep" />
      <DPadArms ctx={ctx} cx={DPAD.x} cy={DPAD.y} arm={DPAD_ARM} glyph={DPAD_GLYPH} depth={3} />
      <circle cx={DPAD.x} cy={DPAD.y} r={5} className="ca-dpad-center" />

      {/* X en haut, A à droite, B en bas, Y à gauche */}
      <RoundBtn ctx={ctx} index={3} cx={x} cy={y - gap} r={r}>
        <GlyphLetter cx={x} cy={y - gap} ch="X" size={18} />
      </RoundBtn>
      <RoundBtn ctx={ctx} index={1} cx={x + gap} cy={y} r={r}>
        <GlyphLetter cx={x + gap} cy={y} ch="A" size={18} />
      </RoundBtn>
      <RoundBtn ctx={ctx} index={0} cx={x} cy={y + gap} r={r}>
        <GlyphLetter cx={x} cy={y + gap} ch="B" size={18} />
      </RoundBtn>
      <RoundBtn ctx={ctx} index={2} cx={x - gap} cy={y} r={r}>
        <GlyphLetter cx={x - gap} cy={y} ch="Y" size={18} />
      </RoundBtn>
    </ArtSvg>
  )
}
