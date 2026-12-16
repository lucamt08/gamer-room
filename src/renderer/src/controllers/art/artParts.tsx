// Pièces communes aux dessins de manettes (DualSenseArt, DualShock4Art, XboxArt, SwitchProArt).
//
// Comment c'est dessiné :
//  - Tout est en SVG, dans un repère fixe de 640 × 440 (VIEW_W × VIEW_H) : le dessin s'agrandit ou rétrécit avec
//    la largeur de son parent, sans jamais se déformer.
//  - Les couleurs ne sont JAMAIS écrites ici : chaque dégradé a des « arrêts » (stop) avec une classe CSS
//    (ca-s-…), et controllerArt.css leur donne leur couleur à partir de la palette (--text, --glass-rgb…).
//  - Chaque bouton est un groupe <g class="ca-btn"> : « ca-on » s'ajoute quand il est enfoncé, « ca-focus »
//    quand il est mis en avant (choisi dans la liste du menu). Le CSS fait le reste (allumage, anneau pulsé).
//  - Un bouton se dessine en couches : son anneau (caché sauf en focus), son épaisseur, sa face (« ca-cap »,
//    la partie qui s'allume) et son symbole (« ca-glyph »).

import { useId, type ReactNode } from 'react'

/** Ce que reçoit chaque dessin (le même chose que ControllerArt, sans la famille). */
export interface ArtProps {
  /** Les numéros des boutons enfoncés en ce moment. */
  pressed: ReadonlySet<number>
  /** La valeur de 0 à 1 de chaque bouton (sert aux gâchettes, qui se remplissent petit à petit). */
  values?: readonly number[]
  /** Les sticks : [gauche x, gauche y, droit x, droit y], de -1 à 1 (y positif = vers le bas). */
  axes?: readonly number[]
  /** Le bouton mis en avant (un anneau pulsé autour), ou null. */
  focus?: number | null
  className?: string
}

export const VIEW_W = 640
export const VIEW_H = 440

/**
 * De combien la tête d'un stick se décale quand on le pousse à fond, en part du rayon de son creux.
 * 0,15 : bien visible, mais la tête reste dans son creux (il reste environ 20 % de marge).
 */
export const STICK_TRAVEL = 0.15

/** Tout ce dont les pièces ont besoin : l'identifiant unique du dessin et l'état de la manette. */
export interface ArtCtx {
  id: string
  pressed: ReadonlySet<number>
  focus: number | null
  values: readonly number[]
  axes: readonly number[]
}

/**
 * Prépare le contexte d'un dessin. L'identifiant vient de useId de React : deux manettes dessinées sur la même page
 * ont des dégradés différents (sinon la seconde utiliserait ceux de la première). On n'en garde que les lettres et
 * chiffres : certains caractères de useId cassent les liens `url(#…)` du SVG.
 */
export function useArtCtx(props: ArtProps): ArtCtx {
  const id = 'ca' + useId().replace(/[^a-zA-Z0-9]/g, '')
  return {
    id,
    pressed: props.pressed,
    focus: props.focus ?? null,
    values: props.values ?? [],
    axes: props.axes ?? []
  }
}

/** Lien vers un dégradé (ou un découpage) de ce dessin. */
export function url(ctx: ArtCtx, name: string): string {
  return `url(#${ctx.id}-${name})`
}

/** Classes CSS d'un bouton : ca-btn, plus ca-on s'il est enfoncé, plus ca-focus s'il est mis en avant. */
export function btnClass(index: number, pressed: ReadonlySet<number>, focus: number | null | undefined): string {
  let cls = 'ca-btn'
  if (pressed.has(index)) cls += ' ca-on'
  if (focus === index) cls += ' ca-focus'
  return cls
}

/** Valeur d'un bouton entre 0 et 1 (gâchettes). Sans valeur connue : 1 s'il est enfoncé, sinon 0. */
export function buttonValue(ctx: ArtCtx, index: number): number {
  const v = ctx.values[index]
  if (typeof v !== 'number' || Number.isNaN(v)) return ctx.pressed.has(index) ? 1 : 0
  return Math.min(1, Math.max(0, v))
}

/** Position d'un axe de stick, bornée entre -1 et 1 (0 si inconnue). */
function axis(ctx: ArtCtx, i: number): number {
  const v = ctx.axes[i]
  if (typeof v !== 'number' || Number.isNaN(v)) return 0
  return Math.min(1, Math.max(-1, v))
}

/** Un morceau de courbe de Bézier : point de contrôle 1, point de contrôle 2, point d'arrivée. */
export type Seg = [c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number]

/**
 * Fabrique le contour d'un corps de manette SYMÉTRIQUE : on ne dessine que la moitié gauche (en partant du haut,
 * au milieu, et en tournant jusqu'au bas, au milieu), la moitié droite est calculée en miroir.
 */
export function symmetricPath(start: [number, number], segs: Seg[], axisX = VIEW_W / 2): string {
  const m = (x: number): number => Math.round((2 * axisX - x) * 100) / 100
  let d = `M ${start[0]} ${start[1]}`
  for (const s of segs) d += ` C ${s[0]} ${s[1]} ${s[2]} ${s[3]} ${s[4]} ${s[5]}`
  // Moitié droite : les mêmes morceaux, parcourus à l'envers (les deux points de contrôle s'échangent).
  for (let i = segs.length - 1; i >= 0; i--) {
    const s = segs[i]
    const prev = i === 0 ? start : [segs[i - 1][4], segs[i - 1][5]]
    d += ` C ${m(s[2])} ${s[3]} ${m(s[0])} ${s[1]} ${m(prev[0])} ${prev[1]}`
  }
  return d + ' Z'
}

/** Un point [x, y] du repère 640 × 440. */
export type Pt = [x: number, y: number]

/**
 * Contour SYMÉTRIQUE et lisse à partir de points relevés sur une vraie photo de la manette (vue de face) : la moitié
 * GAUCHE seulement, du haut au milieu jusqu'au bas du creux entre les poignées, au milieu. La moitié droite est
 * calculée en miroir, et une courbe douce (Catmull-Rom) passe par tous les points : le contour colle à la photo
 * sans faire de coins.
 */
export function smoothSymmetricPath(half: Pt[], axisX = VIEW_W / 2): string {
  const right = half
    .slice(1, -1)
    .reverse()
    .map(([x, y]): Pt => [2 * axisX - x, y])
  const pts = [...half, ...right]
  const n = pts.length
  const r = (v: number): number => Math.round(v * 10) / 10
  let d = `M ${r(pts[0][0])} ${r(pts[0][1])}`
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n]
    const p1 = pts[i]
    const p2 = pts[(i + 1) % n]
    const p3 = pts[(i + 2) % n]
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += ` C ${r(c1[0])} ${r(c1[1])} ${r(c2[0])} ${r(c2[1])} ${r(p2[0])} ${r(p2[1])}`
  }
  return d + ' Z'
}

/** Transformation « miroir gauche ↔ droite » de tout le dessin (pour la gâchette droite, etc.). */
export const MIRROR = `matrix(-1 0 0 1 ${VIEW_W} 0)`

// ---------------------------------------------------------------------------------------------------------------
// Dégradés communs
// ---------------------------------------------------------------------------------------------------------------

/** Un arrêt de dégradé dont la couleur vient du CSS (classe ca-s-…). */
function Stop({ at, cls }: { at: number; cls: string }): React.JSX.Element {
  return <stop offset={at} className={cls} />
}

/** Tous les dégradés et découpages d'un dessin. `bodyPath` = contour du corps (pour découper les reflets). */
function ArtDefs({ ctx, bodyPath }: { ctx: ArtCtx; bodyPath: string }): React.JSX.Element {
  const id = ctx.id
  return (
    <defs>
      {/* Corps : plus clair en haut, plus sombre vers les poignées */}
      <linearGradient id={`${id}-body`} x1="0" y1="0" x2="0" y2="1">
        <Stop at={0} cls="ca-s-body-hi" />
        <Stop at={0.45} cls="ca-s-body-mid" />
        <Stop at={1} cls="ca-s-body-lo" />
      </linearGradient>
      {/* Coque claire (les « ailes » blanches de la manette PS5, son pavé tactile) */}
      <linearGradient id={`${id}-shell`} x1="0" y1="0" x2="0.15" y2="1">
        <Stop at={0} cls="ca-s-shell-hi" />
        <Stop at={0.6} cls="ca-s-shell-mid" />
        <Stop at={1} cls="ca-s-shell-lo" />
      </linearGradient>
      {/* Tranche (l'épaisseur visible sous le corps) */}
      <linearGradient id={`${id}-side`} x1="0" y1="0" x2="0" y2="1">
        <Stop at={0} cls="ca-s-side-hi" />
        <Stop at={1} cls="ca-s-side-lo" />
      </linearGradient>
      {/* Reflet du dessus : une lumière douce qui vient d'en haut */}
      <linearGradient id={`${id}-sheen`} x1="0" y1="0" x2="0" y2="1">
        <Stop at={0} cls="ca-s-sheen-a" />
        <Stop at={0.38} cls="ca-s-sheen-b" />
        <Stop at={1} cls="ca-s-sheen-c" />
      </linearGradient>
      {/* Liseré lumineux le long du bord (biseau) */}
      <linearGradient id={`${id}-bevel`} x1="0" y1="0" x2="0" y2="1">
        <Stop at={0} cls="ca-s-bevel-a" />
        <Stop at={0.5} cls="ca-s-bevel-b" />
        <Stop at={1} cls="ca-s-bevel-c" />
      </linearGradient>
      {/* Face d'un bouton : bombée, éclairée en haut à gauche */}
      <radialGradient id={`${id}-cap`} cx="0.38" cy="0.3" r="0.85">
        <Stop at={0} cls="ca-s-cap-hi" />
        <Stop at={1} cls="ca-s-cap-lo" />
      </radialGradient>
      {/* Creux d'un stick : sombre au fond, un peu éclairé sur le bord du bas */}
      <radialGradient id={`${id}-well`} cx="0.5" cy="0.42" r="0.6">
        <Stop at={0} cls="ca-s-well-in" />
        <Stop at={0.82} cls="ca-s-well-mid" />
        <Stop at={1} cls="ca-s-well-out" />
      </radialGradient>
      {/* Dessus creusé d'un stick (s'ajoute par-dessus sa couleur) */}
      <radialGradient id={`${id}-dish`} cx="0.5" cy="0.55" r="0.55">
        <Stop at={0} cls="ca-s-dish-in" />
        <Stop at={0.75} cls="ca-s-dish-mid" />
        <Stop at={1} cls="ca-s-dish-out" />
      </radialGradient>
      {/* Gâchettes et boutons de tranche */}
      <linearGradient id={`${id}-trig`} x1="0" y1="0" x2="0" y2="1">
        <Stop at={0} cls="ca-s-trig-hi" />
        <Stop at={1} cls="ca-s-trig-lo" />
      </linearGradient>
      {/* Pavé tactile : surface mate, légèrement éclairée en haut */}
      <linearGradient id={`${id}-pad`} x1="0" y1="0" x2="0" y2="1">
        <Stop at={0} cls="ca-s-pad-hi" />
        <Stop at={1} cls="ca-s-pad-lo" />
      </linearGradient>
      {/* Découpage au contour du corps (reflets, coques, biseau) */}
      <clipPath id={`${id}-bodyclip`}>
        <path d={bodyPath} />
      </clipPath>
    </defs>
  )
}

/** Le cadre SVG de tous les dessins : s'adapte à la largeur du parent, lu « image » par les lecteurs d'écran. */
export function ArtSvg(props: {
  ctx: ArtCtx
  label: string
  bodyPath: string
  className?: string
  children: ReactNode
}): React.JSX.Element {
  return (
    <svg
      className={`ca-svg${props.className ? ' ' + props.className : ''}`}
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      width="100%"
      role="img"
      aria-label={props.label}
    >
      <ArtDefs ctx={props.ctx} bodyPath={props.bodyPath} />
      {props.children}
    </svg>
  )
}

// ---------------------------------------------------------------------------------------------------------------
// Corps
// ---------------------------------------------------------------------------------------------------------------

/** Le corps : son ombre, sa tranche (décalée vers le bas = l'épaisseur) et sa face. */
export function Body({ ctx, d, fill = 'body' }: { ctx: ArtCtx; d: string; fill?: string }): React.JSX.Element {
  return (
    <g className="ca-body">
      <path d={d} transform="translate(0 4)" className="ca-side" fill={url(ctx, 'side')} />
      <path d={d} className="ca-face" fill={url(ctx, fill)} />
    </g>
  )
}

/** Ce qui se pose PAR-DESSUS tout le corps : reflet du haut, biseau lumineux au bord, contour fin. */
export function BodyFinish({ ctx, d }: { ctx: ArtCtx; d: string }): React.JSX.Element {
  return (
    <g className="ca-finish" pointerEvents="none">
      <path d={d} className="ca-sheen" fill={url(ctx, 'sheen')} />
      <path d={d} className="ca-bevel" fill="none" stroke={url(ctx, 'bevel')} clipPath={url(ctx, 'bodyclip')} />
      <path d={d} className="ca-rim" fill="none" />
    </g>
  )
}

/** Une zone du corps d'une autre matière (coque claire, poignée mate…), découpée au contour du corps. */
export function BodyPanel({
  ctx,
  d,
  fill,
  className
}: {
  ctx: ArtCtx
  d: string
  fill: string
  className?: string
}): React.JSX.Element {
  return <path d={d} className={className ?? 'ca-panel'} fill={url(ctx, fill)} clipPath={url(ctx, 'bodyclip')} />
}

// ---------------------------------------------------------------------------------------------------------------
// Boutons
// ---------------------------------------------------------------------------------------------------------------

/** Dessine une forme avec une classe donnée (la même forme sert à l'anneau, à l'épaisseur et à la face). */
type ShapeFn = (className: string, fill?: string, dy?: number) => React.JSX.Element

/** Un bouton de forme quelconque : anneau de focus, épaisseur, face qui s'allume, puis son symbole. */
export function ShapeBtn(props: {
  ctx: ArtCtx
  index: number
  shape: ShapeFn
  fill?: string
  depth?: number
  children?: ReactNode
}): React.JSX.Element {
  const { ctx, index, shape } = props
  const depth = props.depth ?? 2.5
  return (
    <g className={btnClass(index, ctx.pressed, ctx.focus)} data-btn={index}>
      {shape('ca-ring')}
      {depth > 0 && shape('ca-btn-side', undefined, depth)}
      {shape('ca-cap', url(ctx, props.fill ?? 'cap'))}
      {props.children}
    </g>
  )
}

/** Fabrique une forme « chemin SVG » (avec une transformation éventuelle) pour ShapeBtn. */
export function pathShape(d: string, transform?: string): ShapeFn {
  // L'épaisseur (dy) se décale vers le bas de l'écran, même dans une forme tournée : d'où le <g> autour.
  const ShapePath: ShapeFn = (className, fill, dy) => (
    <g transform={dy ? `translate(0 ${dy})` : undefined}>
      <path d={d} className={className} fill={fill} transform={transform} />
    </g>
  )
  return ShapePath
}

/** Un bouton rond, posé dans un petit creux de la coque. */
export function RoundBtn(props: {
  ctx: ArtCtx
  index: number
  cx: number
  cy: number
  r: number
  fill?: string
  hole?: boolean
  children?: ReactNode
}): React.JSX.Element {
  const { cx, cy, r } = props
  const shape: ShapeFn = (className, fill, dy) => (
    <circle cx={cx} cy={cy + (dy ?? 0)} r={className === 'ca-ring' ? r + 1 : r} className={className} fill={fill} />
  )
  return (
    <g>
      {props.hole !== false && <circle cx={cx} cy={cy + 0.5} r={r + 2.6} className="ca-hole" />}
      <ShapeBtn ctx={props.ctx} index={props.index} shape={shape} fill={props.fill}>
        <ellipse cx={cx - r * 0.18} cy={cy - r * 0.42} rx={r * 0.55} ry={r * 0.3} className="ca-gloss" />
        {props.children}
      </ShapeBtn>
    </g>
  )
}

/** Un petit bouton en pilule (Create, Options, Affichage, Menu…), tourné de `angle` degrés. */
export function PillBtn(props: {
  ctx: ArtCtx
  index: number
  cx: number
  cy: number
  w: number
  h: number
  angle?: number
  children?: ReactNode
}): React.JSX.Element {
  const { cx, cy, w, h } = props
  const rot = props.angle ? `rotate(${props.angle} ${cx} ${cy})` : undefined
  const shape: ShapeFn = (className, fill, dy) => (
    <g transform={dy ? `translate(0 ${dy})` : undefined}>
      <rect
        x={cx - w / 2}
        y={cy - h / 2}
        width={w}
        height={h}
        rx={Math.min(w, h) / 2}
        className={className}
        fill={fill}
        transform={rot}
      />
    </g>
  )
  return (
    <g>
      <rect
        x={cx - w / 2 - 2.5}
        y={cy - h / 2 - 2.5}
        width={w + 5}
        height={h + 5}
        rx={(Math.min(w, h) + 5) / 2}
        className="ca-hole"
        transform={rot}
      />
      <ShapeBtn ctx={props.ctx} index={props.index} shape={shape} depth={1.5}>
        {props.children}
      </ShapeBtn>
    </g>
  )
}

/**
 * Un stick : son creux (qui ne bouge pas), puis sa tête qui se décale selon les axes et s'allume quand on clique
 * dessus (bouton 10 ou 11). `side` = 0 pour le stick gauche (axes 0 et 1), 1 pour le droit (axes 2 et 3).
 */
export function Stick(props: {
  ctx: ArtCtx
  index: number
  side: 0 | 1
  cx: number
  cy: number
  wellR: number
  capR: number
}): React.JSX.Element {
  const { ctx, cx, cy, wellR, capR, index } = props
  const dx = axis(ctx, props.side * 2) * wellR * STICK_TRAVEL
  const dy = axis(ctx, props.side * 2 + 1) * wellR * STICK_TRAVEL
  const shape: ShapeFn = (className, fill, sdy) => (
    <circle
      cx={cx}
      cy={cy + (sdy ?? 0)}
      r={className === 'ca-ring' ? capR + 1 : capR}
      className={className}
      fill={fill}
    />
  )
  return (
    <g className="ca-stick">
      {/* Le creux dans la coque */}
      <circle cx={cx} cy={cy} r={wellR + 2} className="ca-well-lip" />
      <circle cx={cx} cy={cy} r={wellR} className="ca-well" fill={url(ctx, 'well')} />
      {/* L'ombre de la tête au fond du creux */}
      <circle cx={cx + dx * 0.6} cy={cy + 5 + dy * 0.6} r={capR * 0.96} className="ca-stick-shadow" />
      {/* La tête, décalée selon les axes (dans un groupe à part : le CSS déplace déjà le bouton enfoncé) */}
      <g transform={dx || dy ? `translate(${dx.toFixed(2)} ${dy.toFixed(2)})` : undefined}>
        <ShapeBtn ctx={ctx} index={index} shape={shape} depth={4}>
          {/* Le dessus creusé, et le petit relief antidérapant tout autour */}
          <circle cx={cx} cy={cy} r={capR * 0.74} className="ca-dish" fill={url(ctx, 'dish')} />
          <circle cx={cx} cy={cy} r={capR * 0.87} className="ca-grip-ring" />
          <path
            d={`M ${cx - capR * 0.62} ${cy - capR * 0.52} A ${capR * 0.82} ${capR * 0.82} 0 0 1 ${cx + capR * 0.5} ${cy - capR * 0.66}`}
            className="ca-stick-hl"
          />
        </ShapeBtn>
      </g>
    </g>
  )
}

/**
 * Une gâchette (L2, R2, LT, RT, ZL, ZR) : dessinée DERRIÈRE le corps, seul son haut dépasse. Elle se remplit de bas
 * en haut selon sa valeur (0 à 1) dans la zone `box` (la partie visible).
 */
export function Trigger(props: {
  ctx: ArtCtx
  index: number
  d: string
  box: { x: number; y: number; w: number; h: number }
}): React.JSX.Element {
  const { ctx, index, d, box } = props
  const v = buttonValue(ctx, index)
  const clipId = `${ctx.id}-tclip${index}`
  return (
    <g className={btnClass(index, ctx.pressed, ctx.focus) + ' ca-trigger'} data-btn={index}>
      <clipPath id={clipId}>
        <path d={d} />
      </clipPath>
      <path d={d} className="ca-ring" />
      <path d={d} className="ca-btn-side" transform="translate(0 4)" />
      <path d={d} className="ca-cap ca-trigger-cap" fill={url(ctx, 'trig')} />
      <path d={d} className="ca-trigger-shade" />
      {v > 0 && (
        <rect
          x={box.x}
          y={box.y + box.h * (1 - v)}
          width={box.w}
          height={box.h * v + 30}
          className="ca-fill"
          clipPath={`url(#${clipId})`}
        />
      )}
      <path d={d} className="ca-trigger-hl" fill={url(ctx, 'sheen')} />
    </g>
  )
}

/** Un bouton de tranche (L1, R1, LB, RB, L, R) : derrière le corps, devant la gâchette, il dépasse un peu. */
export function Bumper({ ctx, index, d }: { ctx: ArtCtx; index: number; d: string }): React.JSX.Element {
  return (
    <g className={btnClass(index, ctx.pressed, ctx.focus) + ' ca-bumper'} data-btn={index}>
      <path d={d} className="ca-ring" />
      <path d={d} className="ca-btn-side" transform="translate(0 4)" />
      <path d={d} className="ca-cap" fill={url(ctx, 'trig')} />
      <path d={d} className="ca-trigger-hl" fill={url(ctx, 'sheen')} />
    </g>
  )
}

/**
 * Croix directionnelle en 4 branches (boutons 12 haut, 13 bas, 14 gauche, 15 droite). `arm` = forme de la branche
 * du HAUT, dessinée autour de (0, 0) : les trois autres sont la même, tournée.
 */
export function DPadArms(props: {
  ctx: ArtCtx
  cx: number
  cy: number
  arm: string
  glyph?: string
  depth?: number
}): React.JSX.Element {
  const { ctx, cx, cy } = props
  const arms: Array<[number, number]> = [
    [12, 0],
    [15, 90],
    [13, 180],
    [14, 270]
  ]
  return (
    <g className="ca-dpad">
      {arms.map(([index, angle]) => {
        const t = `translate(${cx} ${cy}) rotate(${angle})`
        return (
          <ShapeBtn key={index} ctx={ctx} index={index} shape={pathShape(props.arm, t)} depth={props.depth}>
            {props.glyph && <path d={props.glyph} className="ca-glyph ca-glyph-fill" transform={t} />}
          </ShapeBtn>
        )
      })}
    </g>
  )
}

// ---------------------------------------------------------------------------------------------------------------
// Symboles
// ---------------------------------------------------------------------------------------------------------------

/** Symboles géométriques des boutons de façade façon PlayStation (de simples formes, en traits). */
export function GlyphTriangle({ cx, cy, s }: { cx: number; cy: number; s: number }): React.JSX.Element {
  const h = s * 0.866
  return (
    <path
      d={`M ${cx} ${cy - h * 0.62} L ${cx + s / 2} ${cy + h * 0.38} L ${cx - s / 2} ${cy + h * 0.38} Z`}
      className="ca-glyph"
    />
  )
}
export function GlyphCircle({ cx, cy, s }: { cx: number; cy: number; s: number }): React.JSX.Element {
  return <circle cx={cx} cy={cy} r={s / 2} className="ca-glyph" />
}
export function GlyphCross({ cx, cy, s }: { cx: number; cy: number; s: number }): React.JSX.Element {
  const a = s / 2
  return <path d={`M ${cx - a} ${cy - a} L ${cx + a} ${cy + a} M ${cx + a} ${cy - a} L ${cx - a} ${cy + a}`} className="ca-glyph" />
}
export function GlyphSquare({ cx, cy, s }: { cx: number; cy: number; s: number }): React.JSX.Element {
  return <rect x={cx - s / 2} y={cy - s / 2} width={s} height={s} rx={1} className="ca-glyph" />
}

/** Une lettre de bouton (A, B, X, Y…). */
export function GlyphLetter({ cx, cy, ch, size }: { cx: number; cy: number; ch: string; size: number }): React.JSX.Element {
  return (
    <text x={cx} y={cy + size * 0.36} fontSize={size} textAnchor="middle" className="ca-letter">
      {ch}
    </text>
  )
}

/** Trois petits traits (menu ☰) ou deux carrés (affichage ⧉), pour les petits boutons. */
export function GlyphMenu({ cx, cy, s }: { cx: number; cy: number; s: number }): React.JSX.Element {
  const a = s / 2
  return (
    <path
      d={`M ${cx - a} ${cy - a * 0.62} H ${cx + a} M ${cx - a} ${cy} H ${cx + a} M ${cx - a} ${cy + a * 0.62} H ${cx + a}`}
      className="ca-glyph ca-glyph-thin"
    />
  )
}
export function GlyphView({ cx, cy, s }: { cx: number; cy: number; s: number }): React.JSX.Element {
  const a = s / 2
  return (
    <g className="ca-glyph ca-glyph-thin">
      <rect x={cx - a} y={cy - a * 0.55} width={a * 1.25} height={a * 1.1} rx={0.8} />
      <path d={`M ${cx - a * 0.45} ${cy - a * 0.95} H ${cx + a} V ${cy + a * 0.35}`} />
    </g>
  )
}

/** Le petit motif neutre du bouton central (pas de logo de marque) : un anneau et un point. */
export function GlyphHome({ cx, cy, r }: { cx: number; cy: number; r: number }): React.JSX.Element {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r * 0.5} className="ca-glyph ca-glyph-thin" />
      <circle cx={cx} cy={cy} r={r * 0.14} className="ca-glyph-dot" />
    </g>
  )
}

/** Petits trous de haut-parleur / micro (décor). */
export function Holes({ cx, cy, cols, rows, gap, r }: { cx: number; cy: number; cols: number; rows: number; gap: number; r: number }): React.JSX.Element {
  const dots: React.JSX.Element[] = []
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = cx + (i - (cols - 1) / 2) * gap + (j % 2 ? gap / 2 : 0)
      const y = cy + (j - (rows - 1) / 2) * gap * 0.85
      if (j % 2 && i === cols - 1) continue
      dots.push(<circle key={`${i}-${j}`} cx={x} cy={y} r={r} className="ca-holes" />)
    }
  }
  return <g>{dots}</g>
}

// ---------------------------------------------------------------------------------------------------------------
// Logos des boutons centraux (choix d'Isaac du 16/12/2026 : les vrais logos, SEULEMENT sur les dessins des
// manettes, pour reconnaître le matériel. Voir docs/decisions/0024-…). Dessinés en traits simples, à la couleur
// des symboles : ils s'allument comme le reste du bouton.
// ---------------------------------------------------------------------------------------------------------------

/** Tracé du logo Xbox (la sphère et son X creusé), repris du fichier vectoriel « Xbox logo 2012 cropped.svg » de
 *  Wikimedia Commons. Il occupe le carré 1…86,5 × 1…84,7 (centre : 43,74 ; 42,87). */
const XBOX_LOGO_PATH =
  'm 34.040201,83.701574 c -10.1452,-2.593187 -21.45855,-9.859103 -21.45855,-13.781599 0,-5.251223 11.48227,-19.948918 24.06844,-30.808425 l 7.08045,-6.109101 3.17556,2.211814 c 4.98834,3.474443 20.94934,20.006518 24.52017,25.397482 5.79386,8.747131 5.53545,10.69743 -2.15031,16.229396 -9.26973,6.672059 -24.42709,9.623209 -35.23576,6.860433 z M 7.7764412,65.633333 c -6.61526,-9.715711 -8.74056999,-25.714463 -4.79571,-36.100716 2.4433,-6.432867 8.2025298,-15.192858 11.3400698,-17.248653 2.26636,-1.484978 2.70061,-1.46933 5.8183,0.20966 1.85304,0.997925 5.72099,3.920852 8.59544,6.495394 l 5.22629,4.680986 -5.59677,6.931307 c -11.24602,13.927588 -19.9075098,31.311064 -18.23177,36.590861 0.84552,2.663997 0.25201,2.271279 -2.3558498,-1.558839 z M 77.766341,65.331421 c -0.11214,-8.125538 -6.4709,-20.402692 -17.98276,-34.720193 l -5.56509,-6.92139 4.98943,-4.57861 c 2.74418,-2.518236 6.64363,-5.464531 8.66543,-6.547322 l 3.67602,-1.96871 4.07193,3.96871 c 2.23957,2.182791 5.50934,6.881861 7.26615,10.442378 2.75245,5.578377 3.24175,7.74567 3.53805,15.671268 0.39739,10.629987 -1.22069,17.492658 -5.70376,24.190977 l -2.90195,4.335912 -0.0534,-3.87302 z M 39.099911,12.486672 c -2.18996,-1.296582 -6.78985,-3.1175394 -10.22198,-4.0465734 -3.43213,-0.929033 -6.03822,-2.016008 -5.79133,-2.415499 0.2469,-0.399491 3.62511,-1.747631 7.50713,-2.9958666 10.16082,-3.26714171 22.187,-2.54730936 31.14723,1.8643326 3.48738,1.717038 5.39999,2.893326 4.25024,2.613973 -2.56059,-0.622147 -13.71709,2.7578224 -18.18372,5.5089344 -3.92017,2.414531 -3.71422,2.427049 -8.70757,-0.529301 z'

/** Tracé du logo PlayStation (le P debout et le S couché), repris du fichier vectoriel « PlayStation logo.svg » de
 *  Wikimedia Commons, sans le petit ®. Il occupe 1…199 × 1…153,8 (centre : 100 ; 77,4). */
const PLAYSTATION_LOGO_PATH =
  'm 197.23914,117.96194 c -3.8677,4.8796 -13.34356,8.36053 -13.34356,8.36053 0,0 -70.49109,25.31994 -70.49109,25.31994 0,0 0,-18.67289 0,-18.67289 0,0 51.87665,-18.48401 51.87665,-18.48401 5.887,-2.10924 6.79096,-5.09097 2.00581,-6.65604 -4.77616,-1.56957 -13.42451,-1.11983 -19.31601,0.99841 0,0 -34.56645,12.17426 -34.56645,12.17426 0,0 0,-19.37898 0,-19.37898 0,0 1.99232,-0.6746 1.99232,-0.6746 0,0 9.98856,-3.534896 24.03371,-5.09097 14.04515,-1.547081 31.24291,0.211374 44.74389,5.32933 15.21445,4.80764 16.92793,11.89543 13.06473,16.77502 z M 120.11451,86.165853 c 0,0 0,-47.752601 0,-47.752601 0,-5.608163 -1.03439,-10.771093 -6.29626,-12.232725 -4.0296,-1.290734 -6.53012,2.45104 -6.53012,8.054706 0,0 0,119.583887 0,119.583887 0,0 -32.250314,-10.23591 -32.250314,-10.23591 0,0 0,-142.58321 0,-142.58321 13.712343,2.54549 33.689454,8.56291 44.429074,12.18326 27.31226,9.376917 36.57225,21.047482 36.57225,47.343343 0,25.630256 -15.82159,35.344478 -35.92463,25.63925 z M 15.862004,131.01768 C 0.24279269,126.6193 -2.3566614,117.45375 4.7626047,112.17389 c 6.5795883,-4.8751 17.7689333,-8.54492 17.7689333,-8.54492 0,0 46.241498,-16.442224 46.241498,-16.442224 0,0 0,18.744854 0,18.744854 0,0 -33.275709,11.90892 -33.275709,11.90892 -5.878004,2.10924 -6.781967,5.09547 -2.005807,6.66054 4.780657,1.56506 13.433512,1.11983 19.320511,-0.99391 0,0 15.961005,-5.79256 15.961005,-5.79256 0,0 0,16.77053 0,16.77053 -1.011893,0.17989 -2.140724,0.35978 -3.184104,0.53518 -15.965505,2.60845 -32.969893,1.5201 -49.726928,-4.00262 z'

/** Logo Xbox, de diamètre 2 × r, centré sur (cx, cy). */
export function LogoXbox({ cx, cy, r }: { cx: number; cy: number; r: number }): React.JSX.Element {
  const k = (2 * r) / 85.5
  return (
    <path
      d={XBOX_LOGO_PATH}
      transform={`translate(${cx} ${cy}) scale(${k}) translate(-43.74 -42.87)`}
      className="ca-glyph-fill ca-logo"
    />
  )
}

/** Logo PlayStation, de largeur s, centré sur (cx, cy). */
export function LogoPlayStation({ cx, cy, s }: { cx: number; cy: number; s: number }): React.JSX.Element {
  const k = s / 198
  return (
    <path
      d={PLAYSTATION_LOGO_PATH}
      transform={`translate(${cx} ${cy}) scale(${k}) translate(-100 -77.4)`}
      className="ca-glyph-fill ca-logo"
      fillRule="evenodd"
    />
  )
}

/** Bouton Home des manettes Nintendo : une petite maison. */
export function LogoHouse({ cx, cy, s }: { cx: number; cy: number; s: number }): React.JSX.Element {
  const a = s / 2
  return (
    <path
      d={`M ${cx - a} ${cy - a * 0.05} L ${cx} ${cy - a * 0.85} L ${cx + a} ${cy - a * 0.05} M ${cx - a * 0.66} ${cy - a * 0.3} V ${cy + a * 0.75} H ${cx + a * 0.66} V ${cy - a * 0.3}`}
      className="ca-glyph ca-glyph-thin"
    />
  )
}

/** Signes − et + (boutons « moins » et « plus » des manettes Nintendo). */
export function GlyphMinus({ cx, cy, s }: { cx: number; cy: number; s: number }): React.JSX.Element {
  return <path d={`M ${cx - s / 2} ${cy} H ${cx + s / 2}`} className="ca-glyph" />
}
export function GlyphPlus({ cx, cy, s }: { cx: number; cy: number; s: number }): React.JSX.Element {
  return <path d={`M ${cx - s / 2} ${cy} H ${cx + s / 2} M ${cx} ${cy - s / 2} V ${cy + s / 2}`} className="ca-glyph" />
}

/** Bouton Capture : un rond dans un carré. */
export function GlyphCapture({ cx, cy, s }: { cx: number; cy: number; s: number }): React.JSX.Element {
  return <circle cx={cx} cy={cy} r={s * 0.28} className="ca-glyph ca-glyph-thin" />
}
