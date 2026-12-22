// Onglet « Bibliothèques » des Paramètres : cocher les bibliothèques à afficher au-dessus de l'étagère,
// et changer leur ordre avec les flèches ↑ ↓. Les bibliothèques cochées sont en haut, dans l'ordre des onglets.
// Voir shared/libraries.ts pour la liste et ce que contient chacune.
import { useEffect, useMemo, useState } from 'react'
import type { Game } from '@shared/types'
import { t, tn } from '@shared/i18n'
import { LIBRARIES } from '@shared/libraries'
import { rich } from '../i18n/rich'

interface Props {
  /** Identifiants des bibliothèques cochées, dans l'ordre des onglets. */
  enabled: string[]
  onChange: (enabled: string[]) => void
}

export default function LibrarySettings({ enabled, onChange }: Props) {
  // Les jeux, pour afficher combien il y en a dans chaque bibliothèque
  const [games, setGames] = useState<Game[]>([])
  useEffect(() => {
    window.api.getGames().then(setGames)
  }, [])
  const counts = useMemo(() => new Map(LIBRARIES.map((def) => [def.id, def.build(games).visible.length])), [games])

  // Les cochées d'abord (dans l'ordre choisi), puis les autres (dans l'ordre de la liste)
  const checked = enabled.filter((id) => LIBRARIES.some((def) => def.id === id))
  const ordered = [
    ...checked.map((id) => LIBRARIES.find((def) => def.id === id)!),
    ...LIBRARIES.filter((def) => !checked.includes(def.id))
  ]

  const toggle = (id: string): void => onChange(checked.includes(id) ? checked.filter((x) => x !== id) : [...checked, id])

  /** Déplace une bibliothèque cochée d'une place (-1 = vers le haut, +1 = vers le bas). */
  const move = (id: string, step: -1 | 1): void => {
    const list = [...checked]
    const from = list.indexOf(id)
    const to = from + step
    if (from < 0 || to < 0 || to >= list.length) return
    ;[list[from], list[to]] = [list[to], list[from]]
    onChange(list)
  }

  return (
    <>
      <p className="hint">
        {rich("Les bibliothèques cochées apparaissent en onglets au-dessus de l'étagère. Change de bibliothèque avec les deux petits boutons du dessus de la manette (devant les gâchettes), {suivante} / {precedente} au clavier, ou en cliquant sur son nom. Une bibliothèque vide n'est pas affichée.", {
          suivante: <kbd>{t('Tab')}</kbd>,
          precedente: <kbd>{t('Maj+Tab')}</kbd>
        })}
      </p>
      <ul className="library-list">
        {ordered.map((def) => {
          const on = checked.includes(def.id)
          const position = checked.indexOf(def.id)
          const count = counts.get(def.id) ?? 0
          return (
            <li key={def.id} className={`library-row${on ? '' : ' library-row-off'}`}>
              <label className="checkbox" title={def.description}>
                <input type="checkbox" checked={on} onChange={() => toggle(def.id)} />
                <span>
                  {def.label} <span className="hint">· {tn(count, '{n} jeu', '{n} jeux')}</span>
                  <span className="hint library-desc">{def.description}</span>
                </span>
              </label>
              {on && (
                <span className="library-move">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => move(def.id, -1)}
                    disabled={position === 0}
                    title={t('Monter (onglet plus à gauche)')}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => move(def.id, 1)}
                    disabled={position === checked.length - 1}
                    title={t('Descendre (onglet plus à droite)')}
                  >
                    ↓
                  </button>
                </span>
              )}
            </li>
          )
        })}
      </ul>
    </>
  )
}
