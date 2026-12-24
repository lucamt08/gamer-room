// Le LECTEUR en plein écran : le fond. C'est le fond animé du joueur (../../../lava/ : ses ondes, sa lampe à lave…), aux couleurs
// de la playlist qu'on regarde, ou du morceau dans « En écoute ». Il cache tout : le jeu, et le menu dessous.
//
// Il est préparé pendant que le petit lecteur est ouvert (la carte graphique met un instant à préparer un dessin), une seule fois
// pour toutes les ouvertures du menu, et ne tourne que quand on le voit.
import { useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactElement } from 'react'
import { backgroundStyle, type BackgroundStyle } from '../../../lava/backgroundStyles'
import { picturePalette } from '../../../lava/coverPalette'
import { lavaColors, type Rgb } from '../../../lava/lavaColors'
import { LavaRenderer } from '../../../lava/LavaRenderer'
import { useLook } from '../../../theme/look'
import { usePalette } from '../../../theme/theme'
import { setStyle } from '../../motion'
import { artwork, see } from '../geometry'

export interface BackdropHandle {
  /** `shown` : de combien on le voit ; `shade` : de combien il est assombri (ce qu'on lit est posé dessus). */
  frame: (shown: number, shade: number) => void
}

let made: LavaRenderer | null = null
const canvas = document.createElement('canvas')

export function Backdrop({ handle, image }: { handle: MutableRefObject<BackdropHandle | null>; image: string | null }): ReactElement {
  const box = useRef<HTMLDivElement>(null)
  const veil = useRef<HTMLElement>(null)
  const active = useRef(false)
  const look = useLook()
  const style: BackgroundStyle = backgroundStyle(look.style === 'classic' ? look.background : '')
  const palette = usePalette()
  const [read, setRead] = useState<Rgb[] | null>(null)
  useEffect(() => {
    if (!image) return setRead(null)
    let here = true
    void picturePalette(artwork(image, 60) ?? image).then((colors) => here && setRead(colors))
    return () => {
      here = false
    }
  }, [image])
  const colors = useMemo(() => lavaColors({ ...palette, followsGame: true }, read, style), [palette, read, style])

  useEffect(() => {
    const lava = (made ??= new LavaRenderer(canvas, style))
    canvas.className = 'mf-canvas'
    box.current?.prepend(canvas)
    const fit = (): void => lava.resize(window.innerWidth, window.innerHeight)
    fit()
    window.addEventListener('resize', fit)
    void window.api.getSettings().then(
      (settings) => lava.setMotion(settings.backgroundMotion),
      () => {}
    )
    return () => {
      window.removeEventListener('resize', fit)
      lava.setActive(false)
      active.current = false
      canvas.remove()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    if (!made) return
    made.setStyle(style)
    made.setPalette(colors.background, colors.lava, colors.lampGlow)
    // (pas encore à l'écran : les couleurs sont prises tout de suite, et le dessin est préparé)
    if (active.current) return
    made.settle()
    made.warmup()
  }, [style, colors])

  handle.current = {
    frame: (shown, shade) => {
      const on = see(box.current, shown)
      if (on !== active.current) made?.setActive((active.current = on))
      setStyle(veil.current, 'opacity', shade.toFixed(3))
    }
  }
  return (
    <div ref={box} className="mf-back">
      <i ref={veil} />
    </div>
  )
}
