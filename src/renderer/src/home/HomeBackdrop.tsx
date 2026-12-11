// La grande image du jeu choisi, en fond de l'accueil (au-dessus de la lave, sous tout le reste).
// Elle change en fondu enchaîné : la nouvelle image est d'abord chargée en douce, puis elle apparaît par-dessus
// l'ancienne (jamais d'écran vide entre les deux). Un dégradé sombre à gauche et en bas garde le texte lisible.
// Jeu sans image : on ne montre rien, la lave (aux couleurs de la jaquette) se voit.
// `show` = false (sections, page « Tous les jeux ») : l'image s'efface en fondu, il ne reste que la lave.

import { useEffect, useState } from 'react'

interface Props {
  /** Image à montrer, ou null (aucune). */
  hero: string | null
  /** Les images du jeu choisi ne sont pas encore connues : on garde l'ancienne en attendant. */
  loading: boolean
  show: boolean
}

/** Une image affichée (la clé change à chaque nouvelle image : elle rejoue son fondu d'apparition). */
interface Layer {
  url: string
  key: number
}

export default function HomeBackdrop({ hero, loading, show }: Props) {
  // Les deux dernières images : l'ancienne reste dessous pendant que la nouvelle apparaît
  const [layers, setLayers] = useState<Layer[]>([])
  const [empty, setEmpty] = useState(true)

  useEffect(() => {
    if (loading) return
    if (!hero) {
      setEmpty(true)
      return
    }
    let cancelled = false
    const image = new Image()
    image.onload = () => {
      if (cancelled) return
      setEmpty(false)
      setLayers((list) => (list[list.length - 1]?.url === hero ? list : [...list, { url: hero, key: Date.now() }].slice(-2)))
    }
    image.onerror = () => {
      if (!cancelled) setEmpty(true)
    }
    image.src = hero
    return () => {
      cancelled = true
    }
  }, [hero, loading])

  return (
    <div className={`home-backdrop${show && !empty ? '' : ' home-backdrop-hidden'}`} aria-hidden="true">
      {layers.map((layer) => (
        <div key={layer.key} className="home-backdrop-image" style={{ backgroundImage: `url("${layer.url}")` }} />
      ))}
      <div className="home-backdrop-shade" />
    </div>
  )
}
