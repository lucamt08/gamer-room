// Début de l'écran de chargement (rideau, phase 2 du lancement, déroulé : shared/launchTimeline.ts).
// L'écran commence NOIR ABSOLU, comme la fin de l'animation du hub (LaunchBlack.tsx) : le passage du hub au rideau
// ne se voit pas. Puis une fente horizontale s'ouvre au milieu : la moitié haute du noir monte, la moitié basse
// descend, et l'écran de chargement apparaît (jaquette floutée, jaquette nette, titre, barre).
import { LAUNCH_TIMELINE } from '@shared/launchTimeline'

export default function LaunchSlit() {
  const timing = {
    animationDuration: `${LAUNCH_TIMELINE.SLIT_MS}ms`,
    animationDelay: `${LAUNCH_TIMELINE.SLIT_DELAY_MS}ms`
  }
  return (
    <div className="launch-slit" aria-hidden="true">
      <div className="launch-slit-top" style={timing} />
      <div className="launch-slit-bottom" style={timing} />
    </div>
  )
}
