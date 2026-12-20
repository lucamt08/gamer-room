// Paramètres › Sauvegardes (SettingsPanel.tsx) : le point automatique, combien de points garder, les joueurs
// (« Qui joue ? »), où sont rangés les points, la liste de Ludusavi, et « Comment ça marche ? ».
// Une ligne par réglage (settingsItems.tsx) ; tout s'enregistre tout seul.

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { MAX_PLAYERS, SAVE_KEPT_CHOICES, type SavePlayer, type SavesInfo } from '@shared/saves'
import type { SettingsContext, SettingsItem } from '../settingsItems'
import { ChoiceList, type Choice } from '../settingsItems'
import SavesHelp from './SavesHelp'
import './savesSettings.css'
import { usePlayers, type Players } from './usePlayers'

/** Ce que la rubrique lit en plus des réglages (le dossier, la liste de Ludusavi, les joueurs). */
export interface SavesSettingsData {
  info: SavesInfo | null
  players: Players
  /** Ce qu'a donné « Faire un point de tous les jeux » ('' = pas encore fait). */
  allText: string
  makeAll: () => void
}

/** À appeler à chaque affichage de la fenêtre Paramètres ; `active` : la rubrique Sauvegardes est affichée. */
export function useSavesSettings(active: boolean): SavesSettingsData {
  const players = usePlayers()
  const [info, setInfo] = useState<SavesInfo | null>(null)
  const [allText, setAllText] = useState('')
  const busy = useRef(false)

  useEffect(() => {
    if (!active) return
    let alive = true
    void window.api.savesInfo().then((next) => alive && setInfo(next))
    return () => {
      alive = false
    }
  }, [active])

  const makeAll = (): void => {
    if (busy.current) return
    busy.current = true
    setAllText('En cours…')
    void window.api
      .makeAllSavePoints()
      .then((result) => {
        const parts = [
          result.made > 0 ? `Point fait pour ${result.made} jeu${result.made > 1 ? 'x' : ''}` : 'Aucun nouveau point',
          result.unchanged > 0 ? `${result.unchanged} n’avai${result.unchanged > 1 ? 'ent' : 't'} pas changé` : '',
          result.failed > 0 ? `${result.failed} raté${result.failed > 1 ? 's' : ''}` : ''
        ]
        setAllText(parts.filter(Boolean).join(' · '))
      })
      .catch(() => setAllText('Impossible pour l’instant'))
      .finally(() => {
        busy.current = false
      })
  }

  return { info, players, allText, makeAll }
}

const KEPT_HINTS: Record<number, string> = {
  5: 'Prend le moins de place',
  10: 'Conseillé',
  20: 'Pour revenir plus loin en arrière',
  50: 'Pour revenir très loin en arrière (prend plus de place)'
}

/** « Le 20 décembre » */
function dayText(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
}

export function savesItems(ctx: SettingsContext, data: SavesSettingsData): SettingsItem[] {
  const { settings, update } = ctx
  const list = data.players.list
  const info = data.info
  const keptChoices: Choice<string>[] = SAVE_KEPT_CHOICES.map((n) => ({ id: String(n), label: `${n} points`, hint: KEPT_HINTS[n] ?? '' }))
  return [
    {
      kind: 'switch',
      id: 'savesAuto',
      label: 'Point automatique',
      hint: 'À la fin de chaque partie, seulement si la partie a changé',
      on: settings.savesAuto,
      onChange: (on) => update({ savesAuto: on })
    },
    {
      kind: 'page',
      id: 'savesKept',
      label: 'Points gardés par jeu',
      value: `${settings.savesKept} derniers`,
      render: () => (
        <>
          <ChoiceList
            label="Points gardés par jeu"
            choices={keptChoices}
            value={String(settings.savesKept)}
            onChange={(id) => update({ savesKept: Number(id) })}
          />
          <p className="hint">Les plus vieux s’effacent tout seuls. Les points épinglés, et « Avant le retour » pendant 30 jours, sont gardés en plus.</p>
        </>
      )
    },
    {
      kind: 'page',
      id: 'players',
      label: 'Joueurs',
      value: list ? list.players.map((p) => p.name).join(', ') : '',
      render: () => <PlayersEditor players={data.players} />
    },
    {
      kind: 'switch',
      id: 'savesAskWho',
      label: 'Demander « Qui joue ? » au démarrage',
      hint: 'Seulement quand il y a plusieurs joueurs',
      on: settings.savesAskWho,
      onChange: (on) => update({ savesAskWho: on })
    },
    {
      kind: 'action',
      id: 'all',
      label: 'Faire un point de tous les jeux',
      value: data.allText || 'Seulement ceux dont la partie a changé',
      run: data.makeAll
    },
    {
      kind: 'page',
      id: 'folder',
      label: 'Où sont rangés les points',
      value: 'Documents › Gamer Room › Sauvegardes',
      render: () => (
        <>
          <p className="saves-path">{info?.folder ?? '…'}</p>
          <p className="hint">
            Un dossier par jeu, puis un par joueur, puis un par point : les fichiers du jeu y sont copiés tels quels. Si OneDrive
            garde tes Documents, tes points sont aussi copiés en ligne.
          </p>
        </>
      )
    },
    {
      kind: 'page',
      id: 'manifest',
      label: 'Où chaque jeu range ses sauvegardes',
      value: info?.knownGames == null ? 'Liste de Ludusavi · lecture…' : `Liste de Ludusavi · ${info.knownGames} jeux sur ${info.totalGames}`,
      render: () => (
        <>
          <p className="hint">
            Gamer Room sait où chaque jeu range ses parties grâce à la liste du projet Ludusavi, faite à partir de PCGamingWiki et
            tenue à jour par les joueurs. Elle est relue toute seule une fois par jour.
          </p>
          {info && (
            <p className="hint">
              {info.knownGames == null
                ? 'La liste n’est pas encore lue.'
                : `${info.knownGames} jeux de ta bibliothèque y sont, sur ${info.totalGames}. Les autres n’ont pas de points (le plus souvent : des parties en ligne).`}
              {info.manifestCheckedAt ? ` Regardée le ${dayText(info.manifestCheckedAt)}.` : ''}
            </p>
          )}
        </>
      )
    },
    { kind: 'page', id: 'help', label: 'Comment ça marche ?', render: () => <SavesHelp kept={settings.savesKept} /> }
  ]
}

/** Renommer les joueurs, en ajouter un. (À la manette, A sur un nom ouvre le clavier virtuel.) */
function PlayersEditor({ players }: { players: Players }) {
  const list = players.list
  const [name, setName] = useState('')
  const [message, setMessage] = useState('')
  if (!list) return null

  const add = (event: FormEvent): void => {
    event.preventDefault()
    const clean = name.replace(/\s+/g, ' ').trim()
    if (!clean) return setMessage('Écris son nom.')
    void players
      .add(clean)
      .then(() => {
        setName('')
        setMessage(`${clean} est dans la liste : c’est à son tour de jouer.`)
      })
      .catch(() => setMessage('Impossible d’ajouter ce joueur.'))
  }

  return (
    <div className="saves-players">
      {list.players.map((player) => (
        <PlayerName key={player.id} player={player} current={player.id === list.current} onRename={players.rename} />
      ))}
      {list.players.length < MAX_PLAYERS && (
        <form className="saves-player-add" onSubmit={add}>
          <input value={name} maxLength={24} placeholder="Nom d’un nouveau joueur" aria-label="Nom d’un nouveau joueur" onChange={(e) => setName(e.target.value)} />
          <button type="submit" className="btn btn-ghost">
            Ajouter
          </button>
        </form>
      )}
      {message && <p className="hint">{message}</p>}
      <p className="hint">Chacun a ses parties. Pour changer de joueur : la case du joueur, en haut du hub.</p>
    </div>
  )
}

/** Le nom d'un joueur : enregistré quand on arrête d'écrire. */
function PlayerName({ player, current, onRename }: { player: SavePlayer; current: boolean; onRename: Players['rename'] }) {
  const [value, setValue] = useState(player.name)
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  return (
    <div className="saves-player">
      <span className="saves-player-face">{(value.trim()[0] ?? '?').toUpperCase()}</span>
      <input
        value={value}
        maxLength={24}
        aria-label={`Nom de ${player.name}`}
        onChange={(e) => {
          const next = e.target.value
          setValue(next)
          window.clearTimeout(timer.current)
          if (next.trim()) timer.current = window.setTimeout(() => void onRename(player.id, next), 700)
        }}
      />
      {current && <span className="saves-player-now">joue en ce moment</span>}
    </div>
  )
}
