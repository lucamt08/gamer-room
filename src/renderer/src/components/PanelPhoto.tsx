// La photo d'une fenêtre d'un autre programme, dessinée dans le cadre du panneau (LauncherPanel.tsx), juste SOUS la
// vraie fenêtre : le panneau apparaît et s'efface avec elle, et on ne voit pas la vraie fenêtre arriver ni partir.
// Elle est prise par le main (main/launcherEmbed.ts, snapshotOf).
import { useLayoutEffect, useRef } from 'react'
import type { PanelSnapshot } from '@shared/types'

/** `ratio` : pixels de l'écran par pixel CSS (un pixel de la photo = un pixel de l'écran, elle reste nette) */
export default function PanelPhoto({ photo, ratio }: { photo: PanelSnapshot; ratio: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // (useLayoutEffect : dessinée AVANT que l'écran soit rafraîchi, jamais une image vide)
  useLayoutEffect(() => {
    canvasRef.current?.getContext('2d')?.putImageData(toImage(photo), 0, 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- (une nouvelle photo = un nouveau numéro)
  }, [photo.id])
  return (
    <canvas
      ref={canvasRef}
      className="launcher-hole"
      width={photo.width}
      height={photo.height}
      style={{ left: photo.x / ratio, top: photo.y / ratio, width: photo.width / ratio, height: photo.height / ratio }}
    />
  )
}

/** Windows range chaque pixel en bleu, vert, rouge ; une image du web en rouge, vert, bleu, opacité. */
function toImage(photo: PanelSnapshot): ImageData {
  const image = new ImageData(photo.width, photo.height)
  // (Lus quatre par quatre octets, un pixel à la fois : il faut que la liste commence à un multiple de 4)
  const bytes = photo.pixels.byteOffset % 4 ? photo.pixels.slice() : photo.pixels
  const from = new Uint32Array(bytes.buffer, bytes.byteOffset, photo.width * photo.height)
  const to = new Uint32Array(image.data.buffer)
  for (let i = 0; i < to.length; i++) {
    const color = from[i]
    to[i] = 0xff000000 | ((color & 0xff) << 16) | (color & 0xff00) | ((color >>> 16) & 0xff)
  }
  return image
}
