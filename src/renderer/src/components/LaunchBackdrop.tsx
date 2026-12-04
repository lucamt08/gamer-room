// Fond de l'écran de chargement au lancement (rideau) : la jaquette du jeu, FLOUTÉE, sur tout l'écran (image
// préparée par blurredCover.ts). Elle apparaît quand la fente noire s'ouvre (LaunchSlit.tsx).
import { useEffect, useState } from 'react'
import { blurredCoverNow, prepareBlurredCover } from '../blurredCover'

/** L'image floutée de cette jaquette : tout de suite si elle est prête, sinon dès qu'elle l'est. */
export function useBlurredCover(coverFile: string | undefined): string | undefined {
  const [url, setUrl] = useState(() => blurredCoverNow(coverFile))
  useEffect(() => {
    setUrl(blurredCoverNow(coverFile))
    if (!coverFile) return
    let cancelled = false
    void prepareBlurredCover(coverFile).then((ready) => !cancelled && setUrl(ready ?? undefined))
    return () => {
      cancelled = true
    }
  }, [coverFile])
  return url
}

export default function LaunchBackdrop({ coverFile }: { coverFile: string }) {
  const url = useBlurredCover(coverFile)
  if (!url) return null
  return (
    <div className="launch-backdrop" aria-hidden="true">
      <div className="launch-backdrop-image" style={{ backgroundImage: `url("${url}")` }} />
    </div>
  )
}
