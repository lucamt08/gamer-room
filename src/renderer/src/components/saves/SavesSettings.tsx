// Paramètres › Sauvegardes (SettingsPanel.tsx) : la copie automatique, combien de copies garder, « Copier tous les
// jeux maintenant », où sont rangées les copies (et quels jeux en ont), la liste de Ludusavi, et « Comment ça marche ? ».
// Une ligne par réglage (settingsItems.tsx) ; tout s'enregistre tout seul.
// Gamer Room ne fait que COPIER les sauvegardes : rien ici ne touche aux fichiers des jeux.

import { useEffect, useRef, useState } from 'react'
import { SAVE_KEPT_CHOICES, type SavesCopiedGame, type SavesInfo } from '@shared/saves'
import type { SettingsContext, SettingsItem } from '../settingsItems'
import { ChoiceList, type Choice } from '../settingsItems'
import SavesHelp from './SavesHelp'
import './savesSettings.css'

/** Ce que la rubrique lit en plus des réglages (le dossier, les jeux copiés, la liste de Ludusavi). */
export interface SavesSettingsData {
  info: SavesInfo | null
  /** Ce qu'a donné « Copier tous les jeux maintenant » ('' = pas encore fait). */
  allText: string
  makeAll: () => void
}

/** À appeler à chaque affichage de la fenêtre Paramètres ; `active` : la rubrique Sauvegardes est affichée. */
export function useSavesSettings(active: boolean): SavesSettingsData {
  const [info, setInfo] = useState<SavesInfo | null>(null)
  const [allText, setAllText] = useState('')
  const [reads, setReads] = useState(0)
  const busy = useRef(false)

  // (relu en arrivant dans la rubrique, et après « Copier tous les jeux maintenant »)
  useEffect(() => {
    if (!active) return
    let alive = true
    void window.api.savesInfo().then((next) => alive && setInfo(next))
    return () => {
      alive = false
    }
  }, [active, reads])

  const makeAll = (): void => {
    if (busy.current) return
    busy.current = true
    setAllText('En cours…')
    void window.api
      .makeAllSavePoints()
      .then((result) => {
        const parts = [
          result.made > 0 ? `${result.made} jeu${result.made > 1 ? 'x' : ''} copié${result.made > 1 ? 's' : ''}` : 'Aucune nouvelle copie',
          result.unchanged > 0 ? `${result.unchanged} n’avai${result.unchanged > 1 ? 'ent' : 't'} pas changé` : '',
          result.failed > 0 ? `${result.failed} raté${result.failed > 1 ? 's' : ''}` : ''
        ]
        setAllText(parts.filter(Boolean).join(' · '))
        setReads((n) => n + 1)
      })
      .catch(() => setAllText('Impossible pour l’instant'))
      .finally(() => {
        busy.current = false
      })
  }

  return { info, allText, makeAll }
}

const KEPT_HINTS: Record<number, string> = {
  5: 'Prend le moins de place',
  10: 'Conseillé',
  20: 'Pour garder des copies plus anciennes',
  50: 'Pour garder des copies très anciennes (prend plus de place)'
}

/** « 20 décembre » */
function dayText(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
}

/** « 340 Ko », « 12 Mo », « 1,2 Go » */
function sizeText(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} Ko`
  if (bytes < 1024 * 1024 * 1024) return `${Math.round(bytes / (1024 * 1024))} Mo`
  return `${(bytes / (1024 * 1024 * 1024)).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Go`
}

/** La valeur de la ligne « Où sont rangées les copies » : combien de jeux, et la dernière copie. */
function copiedSummary(info: SavesInfo | null): string {
  if (!info) return '…'
  const games = info.copied
  if (games.length === 0) return 'Aucune copie pour l’instant'
  return `${games.length} jeu${games.length > 1 ? 'x' : ''} · dernière le ${dayText(games[0].lastAt)}`
}

export function savesItems(ctx: SettingsContext, data: SavesSettingsData): SettingsItem[] {
  const { settings, update } = ctx
  const info = data.info
  const keptChoices: Choice<string>[] = SAVE_KEPT_CHOICES.map((n) => ({ id: String(n), label: `${n} copies`, hint: KEPT_HINTS[n] ?? '' }))
  return [
    {
      kind: 'switch',
      id: 'savesAuto',
      label: 'Copie automatique',
      hint: 'À la fin de chaque partie, seulement si les sauvegardes ont changé',
      on: settings.savesAuto,
      onChange: (on) => update({ savesAuto: on })
    },
    {
      kind: 'page',
      id: 'savesKept',
      label: 'Copies gardées par jeu',
      value: `${settings.savesKept} dernières`,
      render: () => (
        <>
          <ChoiceList
            label="Copies gardées par jeu"
            choices={keptChoices}
            value={String(settings.savesKept)}
            onChange={(id) => update({ savesKept: Number(id) })}
          />
          <p className="hint">Les plus vieilles copies s’effacent toutes seules, seulement dans le dossier des copies : jamais dans le jeu.</p>
        </>
      )
    },
    {
      kind: 'action',
      id: 'all',
      label: 'Copier tous les jeux maintenant',
      value: data.allText || 'Seulement ceux dont les sauvegardes ont changé',
      run: data.makeAll
    },
    {
      kind: 'page',
      id: 'folder',
      label: 'Où sont rangées les copies',
      value: copiedSummary(info),
      render: () => (
        <>
          <p className="saves-path">{info?.folder ?? '…'}</p>
          <p className="hint">
            Un dossier par jeu, puis un par copie : les fichiers de sauvegarde y sont copiés tels quels. Si OneDrive garde tes
            Documents, tes copies sont aussi gardées en ligne.
          </p>
          {info && info.copied.length > 0 && <CopiedGames games={info.copied} />}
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
                : `${info.knownGames} jeux de ta bibliothèque y sont, sur ${info.totalGames}. Les autres n’ont pas de copies (le plus souvent : des parties en ligne).`}
              {info.manifestCheckedAt ? ` Regardée le ${dayText(info.manifestCheckedAt)}.` : ''}
            </p>
          )}
        </>
      )
    },
    { kind: 'page', id: 'help', label: 'Comment ça marche ?', render: () => <SavesHelp kept={settings.savesKept} /> }
  ]
}

/**
 * Les jeux qui ont des copies : une ligne chacun (nom, nombre de copies, place, date de la dernière). Rien à valider :
 * les lignes se choisissent seulement pour que la manette fasse défiler la liste.
 */
function CopiedGames({ games }: { games: SavesCopiedGame[] }) {
  return (
    <div className="saves-copied" role="list" aria-label="Jeux copiés">
      {games.map((game) => (
        <div key={`${game.name}|${game.lastAt}`} className="settings-row saves-copied-row" role="listitem" tabIndex={0}>
          <span className="settings-row-text">
            <span className="settings-row-label">{game.name}</span>
            <span className="hint">
              {game.copies} copie{game.copies > 1 ? 's' : ''} · {sizeText(game.sizeBytes)}
            </span>
          </span>
          <span className="settings-row-value">{dayText(game.lastAt)}</span>
        </div>
      ))}
    </div>
  )
}
