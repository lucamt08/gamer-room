// La jaquette FLOUTÉE qui recouvre tout l'écran au lancement d'un jeu (voir components/LaunchBackdrop.tsx).
//
// Pourquoi : au lancement, l'écran passe du hub au rideau (deux fenêtres, deux lampes à lave). Une lave qui bouge
// ne peut pas être identique dans les deux au même instant : on voyait la lave « se téléporter ». Une image FIXE,
// elle, est la même des deux côtés : la jaquette floutée recouvre l'écran juste avant le passage, et le rideau
// montre exactement la même. Le passage ne se voit plus.
//
// Comment : la jaquette (600 × 900) est dessinée dans une PETITE image au format de l'écran, floutée, puis affichée
// étirée sur tout l'écran. Une image très floue n'a plus de détails : l'agrandir ne la rend pas pixelisée, et la
// carte graphique n'a presque rien à faire (pas de flou recalculé à chaque image de l'animation).
// Le hub et le rideau font le même calcul avec le même code : ils obtiennent la même image.

/** Largeur de la petite image floutée (pixels). Sa hauteur suit le format de l'écran. */
const WIDTH = 320
/** Force du flou, en pixels de la petite image (× ~8 une fois étirée sur un écran 2560 px). */
const BLUR = 9

interface Ready {
  url: string
  /** Image gardée : décodée une fois pour toutes, elle s'affiche tout de suite. */
  image: HTMLImageElement
}

const ready = new Map<string, Ready>()
const pending = new Map<string, Promise<string | null>>()

function coverUrl(coverFile: string): string {
  return `cover://img/${encodeURIComponent(coverFile)}`
}

/** L'image floutée de cette jaquette, si elle est déjà prête (sinon undefined). */
export function blurredCoverNow(coverFile: string | undefined): string | undefined {
  return coverFile ? ready.get(coverFile)?.url : undefined
}

/** Prépare l'image floutée de cette jaquette (une seule fois). Résolu avec son adresse, ou null si impossible. */
export function prepareBlurredCover(coverFile: string): Promise<string | null> {
  const done = ready.get(coverFile)
  if (done) return Promise.resolve(done.url)
  const running = pending.get(coverFile)
  if (running) return running
  const work = build(coverFile)
    .catch((error: unknown) => {
      console.warn('[jaquette floutée] Impossible de la préparer', error)
      return null
    })
    .finally(() => pending.delete(coverFile))
  pending.set(coverFile, work)
  return work
}

async function build(coverFile: string): Promise<string | null> {
  const source = new Image()
  source.crossOrigin = 'anonymous' // (cover:// l'autorise : sinon l'image ne pourrait pas être relue)
  source.src = coverUrl(coverFile)
  await source.decode()

  // Petite image au format de l'écran
  const aspect = window.innerWidth / Math.max(1, window.innerHeight)
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = Math.max(1, Math.round(WIDTH / aspect))
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  // La jaquette « couvre » l'image (comme object-fit: cover) : elle est coupée en haut et en bas.
  // Un peu plus grande que l'image : le flou ne laisse pas de bords transparents.
  const margin = BLUR * 3
  const scale = Math.max((canvas.width + margin * 2) / source.width, (canvas.height + margin * 2) / source.height)
  const w = source.width * scale
  const h = source.height * scale
  ctx.filter = `blur(${BLUR}px)`
  ctx.drawImage(source, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h)

  const url = canvas.toDataURL('image/png')
  const image = new Image()
  image.src = url
  await image.decode()
  ready.set(coverFile, { url, image })
  return url
}
