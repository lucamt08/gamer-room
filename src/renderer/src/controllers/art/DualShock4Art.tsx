// Dessin de la manette PS4 (DualShock 4), vue de face, d'après le dessin « Dualshock 4 Layout » (Wikimedia Commons) :
// contour et place de chaque bouton relevés point par point.
// Ce qui la rend reconnaissable : corps d'une seule couleur, ailes bien rondes, poignées plus courtes et plus
// écartées que la PS5, pavé tactile rectangulaire, barre lumineuse sur le bord du HAUT (derrière le pavé), grille du
// haut-parleur sous le pavé, croix et boutons de façade dans des creux ronds, sticks symétriques, logo PS au milieu.
// Pièces communes : artParts.tsx.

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
  LogoPlayStation,
  GlyphSquare,
  GlyphTriangle,
  Holes,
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

// Contour : moitié gauche relevée sur le dessin « Dualshock 4 Layout » (Wikimedia Commons), du haut au milieu jusqu'au
// creux entre les poignées. Les bosses du haut sont les boutons L1 / R1.
const BODY = smoothSymmetricPath([
  [320, 72], [187, 72], [174, 67], [169, 59], [154, 54], [139, 52], [116, 55], [99, 62], [93, 70], [66, 111],
  [58, 128], [51, 153], [40, 196], [28, 253], [21, 304], [15, 358], [16, 373], [21, 390], [27, 402], [38, 414],
  [52, 423], [66, 428], [81, 430], [97, 428], [109, 425], [122, 417], [130, 410], [138, 399], [144, 387],
  [173, 305], [179, 298], [188, 295], [320, 295]
])

// Pavé tactile : rectangle aux coins arrondis, tout en haut au milieu.
const TOUCHPAD =
  'M 232 74 L 408 74 Q 418 74 418 84 L 416 164 Q 415 175 404 175 L 236 175 Q 225 175 224 164 L 222 84 Q 222 74 232 74 Z'

// Gâchette (derrière) et bouton de tranche L1 (devant elle), côté gauche ; le droit en miroir.
const L2 = 'M 104 66 C 108 34 128 22 150 22 C 172 22 186 36 188 66 Z'
const L1 = 'M 92 78 C 98 52 120 42 146 42 C 170 42 186 50 190 72 L 188 80 Z'

// Bas des poignées : la partie mate et texturée commence sous cette ligne.
const GRIP_LEFT = 'M 0 330 C 40 372 96 392 150 384 L 150 440 L 0 440 Z'

// Une flèche de la croix (celle du haut, autour de 0,0).
const DPAD_ARM = 'M -12 -42 Q -12 -47 -7 -47 L 7 -47 Q 12 -47 12 -42 L 12 -19 L 0 -7 L -12 -19 Z'
const DPAD_GLYPH = 'M 0 -38 L 4 -32 L -4 -32 Z'

const DPAD = { x: 126, y: 157 }
const FACE = { x: 514, y: 157, gap: 44, r: 19 }

export default function DualShock4Art(props: ArtProps): React.JSX.Element {
  const ctx = useArtCtx(props)
  const { x, y, gap, r } = FACE
  return (
    <ArtSvg ctx={ctx} label={FAMILY_LABEL.ds4} bodyPath={BODY} className={props.className}>
      {/* Les gâchettes : de face, on n'en voit qu'un bout au-dessus des épaules */}
      <g transform="translate(0 12)">
        <Trigger ctx={ctx} index={6} d={L2} box={{ x: 102, y: 22, w: 88, h: 30 }} />
        <g transform={MIRROR}>
          <Trigger ctx={ctx} index={7} d={L2} box={{ x: 102, y: 22, w: 88, h: 30 }} />
        </g>
      </g>
      <Bumper ctx={ctx} index={4} d={L1} />
      <g transform={MIRROR}>
        <Bumper ctx={ctx} index={5} d={L1} />
      </g>

      {/* Barre lumineuse : sur le bord du haut, derrière le pavé (elle dépasse à peine) */}
      <rect x={226} y={63} width={188} height={10} rx={5} className="ca-lightbar-soft" />

      <g className="ca-shadowed">
        <Body ctx={ctx} d={BODY} />
      </g>
      <BodyPanel ctx={ctx} d={GRIP_LEFT} fill="side" className="ca-grip" />
      <g transform={MIRROR}>
        <BodyPanel ctx={ctx} d={GRIP_LEFT} fill="side" className="ca-grip" />
      </g>
      <BodyFinish ctx={ctx} d={BODY} />

      {/* Pavé tactile (clic = bouton 17), sombre et mat */}
      <ShapeBtn ctx={ctx} index={17} shape={pathShape(TOUCHPAD)} fill="pad" depth={1.5}>
        <path d={TOUCHPAD} className="ca-pad-texture" />
      </ShapeBtn>

      {/* Share (8) et Options (9) */}
      <PillBtn ctx={ctx} index={8} cx={196} cy={92} w={10} h={24} angle={-6} />
      <PillBtn ctx={ctx} index={9} cx={444} cy={92} w={10} h={24} angle={6} />

      {/* Grille du haut-parleur */}
      <Holes cx={320} cy={205} cols={5} rows={2} gap={9} r={2.4} />

      {/* Croix directionnelle dans son creux rond */}
      <circle cx={DPAD.x} cy={DPAD.y} r={64} className="ca-recess ca-recess-deep" />
      <DPadArms ctx={ctx} cx={DPAD.x} cy={DPAD.y} arm={DPAD_ARM} glyph={DPAD_GLYPH} />

      {/* Boutons de façade dans leur creux rond */}
      <circle cx={x} cy={y} r={gap + r + 2} className="ca-recess ca-recess-deep" />
      <RoundBtn ctx={ctx} index={3} cx={x} cy={y - gap} r={r}>
        <GlyphTriangle cx={x} cy={y - gap} s={16} />
      </RoundBtn>
      <RoundBtn ctx={ctx} index={1} cx={x + gap} cy={y} r={r}>
        <GlyphCircle cx={x + gap} cy={y} s={15} />
      </RoundBtn>
      <RoundBtn ctx={ctx} index={0} cx={x} cy={y + gap} r={r}>
        <GlyphCross cx={x} cy={y + gap} s={14} />
      </RoundBtn>
      <RoundBtn ctx={ctx} index={2} cx={x - gap} cy={y} r={r}>
        <GlyphSquare cx={x - gap} cy={y} s={14} />
      </RoundBtn>

      <Stick ctx={ctx} index={10} side={0} cx={227} cy={233} wellR={46} capR={32} />
      <Stick ctx={ctx} index={11} side={1} cx={413} cy={233} wellR={46} capR={32} />

      <RoundBtn ctx={ctx} index={16} cx={320} cy={240} r={14}>
        <LogoPlayStation cx={320} cy={240} s={19} />
      </RoundBtn>
    </ArtSvg>
  )
}
