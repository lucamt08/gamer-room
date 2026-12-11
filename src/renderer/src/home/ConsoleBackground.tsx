// Fond de la nouvelle DA (AppConsole.tsx) : un dégradé sombre, éclairé dans les coins par les deux couleurs de la
// palette (comme l'accueil de la vidéo d'exemple). Il remplace la lampe à lave, qui ne se voit plus du tout :
// la grande image du jeu (HomeBackdrop.tsx) se pose par-dessus, et rien ne bouge jamais autour d'elle.

export default function ConsoleBackground() {
  return <div className="console-background" aria-hidden="true" />
}
