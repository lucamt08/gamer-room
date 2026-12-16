// La classification PEGI imprimée sur les boîtes de la Collection (boxTextures.ts), comme sur les vraies boîtes
// européennes : le logo de l'âge (devant, tranche, dos) et les pictogrammes des raisons (dos).
//
//  - Les logos d'ÂGE (3, 7, 12, 16, 18) sont les vrais, dans pegi/ : fichiers de Wikimedia Commons « PEGI_3.svg »…
//    (domaine public « PD-textlogo », marques déposées de PEGI). Choix de Luca du 17/12/2026 (docs/decisions/0035-…).
//  - Les pictogrammes des RAISONS (violence, peur…) officiels sont protégés par le droit d'auteur : Wikimedia Commons
//    ne les accepte pas. Ceux-ci sont donc DESSINÉS ici, dans le même esprit (pictogramme noir dans un carré blanc
//    bordé de noir), sans copier les originaux.
// Les raisons viennent de Steam en anglais, écrites par l'éditeur (« Violence », « Bad language », « Strong Language »…) :
// on les reconnaît par mots-clés.

import type { AgeRating } from '@shared/types'
import pegi3 from './pegi/pegi-3.svg?raw'
import pegi7 from './pegi/pegi-7.svg?raw'
import pegi12 from './pegi/pegi-12.svg?raw'
import pegi16 from './pegi/pegi-16.svg?raw'
import pegi18 from './pegi/pegi-18.svg?raw'

// (le texte des fichiers, changé en adresse « data: » : une image venue d'un fichier de l'appli « salirait » le
// canvas une fois l'appli installée, et la carte graphique le refuserait)
const toDataUrl = (svg: string): string => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
const AGE_LABELS: Record<string, string> = {
  '3': toDataUrl(pegi3),
  '7': toDataUrl(pegi7),
  '12': toDataUrl(pegi12),
  '16': toDataUrl(pegi16),
  '18': toDataUrl(pegi18)
}

/** Largeur / hauteur d'un logo d'âge PEGI (426 × 519 dans les fichiers). */
export const PEGI_LABEL_RATIO = 426.082 / 519.378

/** Les huit raisons possibles d'une classification PEGI. */
export type PegiDescriptor = 'violence' | 'language' | 'fear' | 'sex' | 'drugs' | 'discrimination' | 'gambling' | 'purchases'

/** Les mots-clés (anglais, comme chez Steam) de chaque raison. */
const KEYWORDS: [PegiDescriptor, RegExp][] = [
  ['violence', /violen/i],
  ['language', /language|langage/i],
  ['fear', /fear|horror|peur/i],
  ['sex', /sex|nudity|nudité/i],
  ['drugs', /drug|drogue/i],
  ['discrimination', /discrimin/i],
  ['gambling', /gambl|jeux de hasard/i],
  ['purchases', /purchase|achat/i]
]

/** Adresse du logo de l'âge, ou null (pas une classification PEGI, ou âge inconnu). */
export function pegiLabelUrl(rating: AgeRating | null | undefined): string | null {
  if (!rating || rating.agency !== 'PEGI') return null
  return AGE_LABELS[rating.rating.trim()] ?? null
}

/** Les raisons d'une classification PEGI, sans doublon, dans l'ordre officiel. */
export function pegiDescriptors(rating: AgeRating | null | undefined): PegiDescriptor[] {
  if (!rating || rating.agency !== 'PEGI') return []
  const text = rating.descriptors.join(' , ')
  return KEYWORDS.filter(([, pattern]) => pattern.test(text)).map(([id]) => id)
}

/** Dessine le pictogramme d'une raison dans le carré (x, y, taille s) : carré blanc bordé de noir, dessin noir. */
export function drawPegiDescriptor(ctx: CanvasRenderingContext2D, kind: PegiDescriptor, x: number, y: number, s: number): void {
  ctx.save()
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(x, y, s, s)
  ctx.strokeStyle = '#000000'
  ctx.lineWidth = Math.max(1, s * 0.05)
  ctx.strokeRect(x + ctx.lineWidth / 2, y + ctx.lineWidth / 2, s - ctx.lineWidth, s - ctx.lineWidth)
  // On dessine dans un carré de 100 × 100 (plus simple à lire), mis à l'échelle
  ctx.translate(x, y)
  ctx.scale(s / 100, s / 100)
  ctx.fillStyle = '#000000'
  ctx.strokeStyle = '#000000'
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const circle = (cx: number, cy: number, r: number, fill = true): void => {
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    if (fill) ctx.fill()
    else ctx.stroke()
  }
  const line = (points: [number, number][], width: number): void => {
    ctx.lineWidth = width
    ctx.beginPath()
    points.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)))
    ctx.stroke()
  }

  switch (kind) {
    case 'violence': {
      // Un poing fermé, vu de face : quatre phalanges, le dos de la main, le pouce replié
      for (let i = 0; i < 4; i++) {
        ctx.beginPath()
        ctx.roundRect(24 + i * 13.5, 24, 12.5, 26, 6)
        ctx.fill()
      }
      ctx.beginPath()
      ctx.roundRect(24, 44, 53, 34, 10)
      ctx.fill()
      ctx.beginPath()
      ctx.roundRect(18, 50, 34, 13, 6) // le pouce, par-dessus
      ctx.fill()
      ctx.strokeStyle = '#ffffff'
      line([[22, 50], [50, 50]], 2.5)
      break
    }
    case 'language': {
      // Une bulle de bande dessinée avec des signes à la place d'un gros mot
      ctx.beginPath()
      ctx.ellipse(50, 44, 38, 27, 0, 0, Math.PI * 2)
      ctx.moveTo(30, 64)
      ctx.lineTo(22, 86)
      ctx.lineTo(46, 70)
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.font = '900 26px sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('#@*!', 50, 45, 62)
      break
    }
    case 'fear': {
      // Une araignée : deux ronds pour le corps, huit pattes coudées
      circle(50, 40, 9)
      circle(50, 60, 14)
      for (const side of [-1, 1]) {
        for (const [up, out, down] of [
          [44, 30, 22],
          [52, 34, 44],
          [60, 34, 70],
          [66, 28, 86]
        ]) {
          line(
            [
              [50 + side * 8, up],
              [50 + side * out, up - 10 + (down > 60 ? 14 : 0)],
              [50 + side * (out + 10), down]
            ],
            4
          )
        }
      }
      break
    }
    case 'sex': {
      // Les symboles de Vénus et de Mars, côte à côte
      ctx.lineWidth = 7
      circle(36, 42, 15, false)
      line([[36, 57], [36, 84]], 7)
      line([[26, 72], [46, 72]], 7)
      circle(62, 56, 15, false)
      line([[73, 45], [86, 32]], 7)
      line([[72, 32], [86, 32], [86, 46]], 7)
      break
    }
    case 'drugs': {
      // Une seringue couchée en biais
      ctx.save()
      ctx.translate(50, 50)
      ctx.rotate(-Math.PI / 4)
      ctx.fillRect(-26, -9, 44, 18) // le corps
      ctx.fillRect(-36, -3, 10, 6) // la tige du piston
      ctx.fillRect(-40, -12, 5, 24) // le bout du piston
      ctx.fillRect(18, -4, 6, 8)
      line([[24, 0], [44, 0]], 3) // l'aiguille
      ctx.strokeStyle = '#ffffff'
      for (const gx of [-14, -4, 6]) line([[gx, -9], [gx, -2]], 2.5) // les graduations
      ctx.restore()
      break
    }
    case 'discrimination': {
      // Trois personnes : deux pleines, une à part, en creux
      for (const px of [24, 50]) {
        circle(px, 32, 9)
        ctx.beginPath()
        ctx.roundRect(px - 12, 44, 24, 36, 10)
        ctx.fill()
      }
      ctx.lineWidth = 4
      circle(78, 32, 8, false)
      ctx.beginPath()
      ctx.roundRect(67, 44, 22, 34, 9)
      ctx.stroke()
      break
    }
    case 'gambling': {
      // Deux dés
      const die = (dx: number, dy: number, angle: number, pips: [number, number][]): void => {
        ctx.save()
        ctx.translate(dx, dy)
        ctx.rotate(angle)
        ctx.fillStyle = '#000000'
        ctx.beginPath()
        ctx.roundRect(-17, -17, 34, 34, 6)
        ctx.fill()
        ctx.fillStyle = '#ffffff'
        for (const [px, py] of pips) circle(px, py, 3.6)
        ctx.restore()
      }
      die(34, 58, -0.25, [
        [-8, -8],
        [0, 0],
        [8, 8]
      ])
      die(66, 40, 0.2, [
        [-8, -8],
        [8, -8],
        [-8, 8],
        [8, 8]
      ])
      break
    }
    case 'purchases': {
      // Une carte de paiement et le signe de l'euro
      ctx.beginPath()
      ctx.roundRect(14, 26, 72, 48, 7)
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(14, 36, 72, 9) // la bande magnétique
      ctx.font = '900 26px sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('€', 70, 61)
      ctx.fillRect(22, 56, 22, 8) // la puce
      break
    }
  }
  ctx.restore()
}
