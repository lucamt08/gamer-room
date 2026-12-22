// Premier démarrage, étape « Tes magasins » : les launchers trouvés sur ce PC (main/pcGames/launchersOnPc.ts), avec
// le nombre de jeux qu'on y a vus (foundGames.ts). Un clic ouvre le launcher DANS LE PANNEAU (pour s'y connecter :
// ses jeux arrivent ensuite tout seuls). En dessous, la musique (Spotify, Apple Music sur le web, webPlayers.ts).
import { useEffect, useState, type ReactElement } from 'react'
import type { LauncherId, LauncherOnPc } from '@shared/types'
import { t, tn } from '@shared/i18n'
import { forgetFoundGames, loadFoundGames, type FoundGame, type FoundSource } from './foundGames'
import type { StepProps } from './FirstRun'

/** Les jeux d'un launcher (Riot Client = les jeux « riot »). */
const SOURCE_OF: Record<LauncherId, FoundSource> = { steam: 'steam', epic: 'epic', battlenet: 'battlenet', riot: 'riot' }

const MUSIC = [
  { id: 'spotify' as const, name: 'Spotify', letter: 'S' },
  { id: 'applemusic' as const, name: 'Apple Music', letter: 'A' }
]

const ARROW = (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
    <path d="M5 12h13m-5-5l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)


export default function StoresStep({ next, focusFirst }: StepProps): ReactElement {
  const [launchers, setLaunchers] = useState<LauncherOnPc[] | null>(null)
  const [games, setGames] = useState<FoundGame[] | null>(null)

  useEffect(() => {
    void window.api.launchersOnPc().then((list) => {
      setLaunchers(list)
      focusFirst() // (le premier launcher, une fois la liste arrivée)
    })
    // (la recherche des jeux commence ici : la page « Jeux » la reprendra, souvent déjà finie)
    void loadFoundGames().then(setGames, () => setGames([]))
  }, [])

  const open = (id: LauncherId): void => {
    forgetFoundGames() // (après la connexion, ses jeux ont pu changer : la page « Jeux » cherchera à nouveau)
    void window.api.openLauncherPanel(id)
  }

  const countOf = (id: LauncherId): string => {
    if (!games) return t('On cherche ses jeux…')
    const mine = games.filter((g) => g.source === SOURCE_OF[id])
    const installed = mine.filter((g) => g.installed).length
    if (mine.length === 0) return t('Aucun jeu trouvé pour l’instant')
    if (installed === 0) return tn(mine.length, '{n} jeu, pas installé', '{n} jeux, aucun installé')
    if (installed === mine.length) return tn(mine.length, '{n} jeu installé', '{n} jeux installés')
    return `${tn(mine.length, '{n} jeu', '{n} jeux')} · ${tn(installed, '{n} installé', '{n} installés')}`
  }

  // (rien tant que la liste n'est pas là : sinon le focus partirait sur la musique, juste en dessous)
  if (!launchers) {
    return (
      <div className="fr-form fr-wide">
        <h1 className="fr-title">{t('Tes magasins de jeux')}</h1>
        <p className="fr-text fr-searching">{t('On cherche tes launchers…')}</p>
      </div>
    )
  }

  return (
    <div className="fr-form fr-wide">
      <h1 className="fr-title">{t('Tes magasins de jeux')}</h1>
      <p className="fr-text">{t('Gamer Room a cherché tes launchers. Ouvre ceux où tu n’es pas connecté : leurs jeux arrivent tout seuls.')}</p>

      <div className="fr-stores">
        {launchers.map((l, i) =>
          l.installed ? (
            <button key={l.id} type="button" className="fr-store" style={{ '--i': i } as React.CSSProperties} onClick={() => open(l.id)} {...(i === 0 ? { 'data-autofocus': '' } : {})}>
              <span className="fr-store-top">
                <span className="fr-store-mono">{l.name.charAt(0)}</span>
                <span className="fr-store-state">{t('Sur ce PC')}</span>
              </span>
              <span className="fr-store-name">{l.name}</span>
              <span className="fr-store-detail">{countOf(l.id)}</span>
              <span className="fr-store-action">
                {t('Ouvrir {name}', { name: l.name })}
                {ARROW}
              </span>
            </button>
          ) : (
            <div key={l.id} className="fr-store is-absent" style={{ '--i': i } as React.CSSProperties}>
              <span className="fr-store-top">
                <span className="fr-store-mono">{l.name.charAt(0)}</span>
                <span className="fr-store-state">{t('Pas sur ce PC')}</span>
              </span>
              <span className="fr-store-name">{l.name}</span>
              <span className="fr-store-detail">{t('Installe-le quand tu veux : Gamer Room le verra tout seul.')}</span>
            </div>
          )
        )}
      </div>

      <span className="fr-label">{t('Ta musique, si tu veux')}</span>
      <div className="fr-stores fr-stores-music">
        {MUSIC.map((m) => (
          <button key={m.id} type="button" className="fr-store fr-store-music" onClick={() => void window.api.openWebPlayer(m.id)}>
            <span className="fr-store-mono">{m.letter}</span>
            <span className="fr-store-name">{m.name}</span>
            <span className="fr-store-detail">{t('Ta musique dans le hub, pendant que tu choisis.')}</span>
            <span className="fr-store-action">{t('Se connecter')}{ARROW}</span>
          </button>
        ))}
      </div>

      <div className="fr-actions">
        <button type="button" className="fr-btn fr-btn-main" onClick={next}>
          {t('Continuer')}
        </button>
      </div>
    </div>
  )
}
