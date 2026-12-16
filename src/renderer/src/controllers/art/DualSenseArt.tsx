// Dessin de la manette PS5 (DualSense), vue de face, d'après une vraie photo (Wikimedia Commons, « Playstation 5
// DualSense controller in Midnight Black, 2026-02-07 (front) ») : le contour et la place de chaque bouton y ont été
// relevés point par point (voir docs/fonctionnalites/mes-manettes.md, « Les dessins »).
// Ce qui la rend reconnaissable : longues poignées qui s'écartent vers le bas, grand pavé tactile en trapèze tout en
// haut, barres lumineuses le long du pavé, coque claire sur les côtés et cœur sombre au milieu (les sticks côte à
// côte), logo PS au milieu. Pièces communes : artParts.tsx.

import { FAMILY_LABEL } from '../controllerFamily'
import {
  ArtSvg,
  Body,
  BodyFinish,
  BodyPanel,
  Bumper,
  DPadArms,
  GlyphCircle,
  GlyphCross,
  GlyphSquare,
  GlyphTriangle,
  Holes,
  LogoPlayStation,
  MIRROR,
  PillBtn,
  RoundBtn,
  ShapeBtn,
  Stick,
  Trigger,
  pathShape,
  smoothSymmetricPath,
  useArtCtx,
  type ArtProps
} from './artParts'

// Contour : moitié gauche relevée sur la photo, du haut (au milieu) jusqu'au creux entre les poignées.
const BODY = smoothSymmetricPath([
  [320, 52], [276, 53], [224, 56], [216, 61], [208, 62], [196, 56], [166, 55], [148, 58], [134, 62], [125, 66],
  [114, 76], [104, 92], [90, 123], [73, 174], [58, 244], [53, 286], [51, 315], [51, 342], [54, 369], [58, 386],
  [64, 399], [72, 407], [86, 415], [106, 425], [121, 428], [130, 421], [137, 408], [179, 299], [186, 289],
  [199, 280], [210, 278], [261, 281], [320, 282]
])

// Coque claire de gauche : tout ce qui est à gauche de cette ligne (le long du pavé, puis le long de la poignée,
// à l'intérieur). Découpée au contour du corps, elle peut déborder. Le cœur sombre reste au milieu.
const SHELL_LEFT =
  'M 0 0 L 212 0 L 214 60 L 226 150 C 206 160 193 180 187 205 C 173 262 151 332 129 440 L 0 440 Z'

// Pavé tactile : en trapèze (plus large en haut), coins arrondis, bord du bas légèrement bombé.
const TOUCHPAD =
  'M 223 56 L 417 56 Q 428 56 427 67 L 417 139 Q 415 151 403 152 Q 320 160 237 152 Q 225 151 223 139 L 213 67 Q 212 56 223 56 Z'

// Barre lumineuse : le long du côté gauche du pavé, elle tourne sous son coin du bas.
const LIGHT_LEFT = 'M 208.5 64 L 220 141 Q 222.5 155 237 157.5'

// Gâchette (derrière, tout en haut) et bouton de tranche (devant elle), côté gauche ; le droit en miroir.
// De face, on n'en voit que le haut, qui dépasse au-dessus de l'épaule.
const L2 = 'M 118 66 C 122 32 146 18 170 18 C 194 18 208 32 210 62 Z'
const L1 = 'M 104 80 C 112 52 138 40 168 40 C 192 40 208 48 214 62 L 212 80 Z'

// Une flèche de la croix (celle du haut, autour de 0,0) : pointe vers le centre.
const DPAD_ARM = 'M -11 -33 Q -11 -37 -7 -37 L 7 -37 Q 11 -37 11 -33 L 11 -15 L 0 -5 L -11 -15 Z'
const DPAD_GLYPH = 'M 0 -30 L 3.6 -25 L -3.6 -25 Z'

const DPAD = { x: 157, y: 127 }
const FACE = { x: 483, y: 127, gap: 36, r: 16 }
const STICK_L = { x: 238, y: 193 }
const STICK_R = { x: 402, y: 193 }

export default function DualSenseArt(props: ArtProps): React.JSX.Element {
  const ctx = useArtCtx(props)
  const { x, y, gap, r } = FACE
  return (
    <ArtSvg ctx={ctx} label={FAMILY_LABEL.dualsense} bodyPath={BODY} className={props.className}>
      {/* Gâchettes et boutons de tranche, derrière le corps */}
      {/* Les gâchettes : de face, on n'en voit qu'un bout au-dessus des épaules */}
      <g transform="translate(0 12)">
        <Trigger ctx={ctx} index={6} d={L2} box={{ x: 116, y: 18, w: 96, h: 30 }} />
        <g transform={MIRROR}>
          <Trigger ctx={ctx} index={7} d={L2} box={{ x: 116, y: 18, w: 96, h: 30 }} />
        </g>
      </g>
      <Bumper ctx={ctx} index={4} d={L1} />
      <g transform={MIRROR}>
        <Bumper ctx={ctx} index={5} d={L1} />
      </g>

      {/* Le corps : cœur sombre, puis les deux coques claires par-dessus */}
      <g className="ca-shadowed">
        <Body ctx={ctx} d={BODY} />
      </g>
      <BodyPanel ctx={ctx} d={SHELL_LEFT} fill="shell" className="ca-shell" />
      <g transform={MIRROR}>
        <BodyPanel ctx={ctx} d={SHELL_LEFT} fill="shell" className="ca-shell" />
      </g>
      <BodyFinish ctx={ctx} d={BODY} />

      {/* Barres lumineuses des deux côtés du pavé */}
      <path d={LIGHT_LEFT} className="ca-lightbar" />
      <path d={LIGHT_LEFT} className="ca-lightbar" transform={MIRROR} />

      {/* Pavé tactile (clic = bouton 17) */}
      <ShapeBtn ctx={ctx} index={17} shape={pathShape(TOUCHPAD)} fill="shell" depth={1.5}>
        <path d={TOUCHPAD} className="ca-pad-texture" />
      </ShapeBtn>

      {/* Create (8) et Options (9), de part et d'autre du pavé */}
      <g className="ca-light-btns">
        <PillBtn ctx={ctx} index={8} cx={197} cy={77} w={9} h={19} angle={-10} />
        <PillBtn ctx={ctx} index={9} cx={443} cy={77} w={9} h={19} angle={10} />
      </g>

      {/* Croix et boutons de façade : clairs, sur la coque claire */}
      <g className="ca-light-btns">
      <DPadArms ctx={ctx} cx={DPAD.x} cy={DPAD.y} arm={DPAD_ARM} glyph={DPAD_GLYPH} />

      {/* Boutons de façade : triangle en haut, rond à droite, croix en bas, carré à gauche */}
      <RoundBtn ctx={ctx} index={3} cx={x} cy={y - gap} r={r}>
        <GlyphTriangle cx={x} cy={y - gap} s={14} />
      </RoundBtn>
      <RoundBtn ctx={ctx} index={1} cx={x + gap} cy={y} r={r}>
        <GlyphCircle cx={x + gap} cy={y} s={13} />
      </RoundBtn>
      <RoundBtn ctx={ctx} index={0} cx={x} cy={y + gap} r={r}>
        <GlyphCross cx={x} cy={y + gap} s={12} />
      </RoundBtn>
      <RoundBtn ctx={ctx} index={2} cx={x - gap} cy={y} r={r}>
        <GlyphSquare cx={x - gap} cy={y} s={12} />
      </RoundBtn>
      </g>

      {/* Haut-parleur (décor), sticks côte à côte */}
      <Holes cx={320} cy={164} cols={6} rows={2} gap={7} r={1.4} />
      <Stick ctx={ctx} index={10} side={0} cx={STICK_L.x} cy={STICK_L.y} wellR={40} capR={30} />
      <Stick ctx={ctx} index={11} side={1} cx={STICK_R.x} cy={STICK_R.y} wellR={40} capR={30} />

      {/* Bouton PS (16) : le logo, sur un petit bouton sombre ; puis le bouton du micro (décor) */}
      <RoundBtn ctx={ctx} index={16} cx={320} cy={199} r={14} hole={false}>
        <LogoPlayStation cx={320} cy={199} s={19} />
      </RoundBtn>
      <rect x={308} y={226} width={24} height={7} rx={3.5} className="ca-deco-btn" />
    </ArtSvg>
  )
}
