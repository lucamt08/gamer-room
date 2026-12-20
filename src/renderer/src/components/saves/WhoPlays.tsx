// « Qui joue ? » : choisir le joueur, comme sur une console (chacun ses parties, main/saves/players.ts).
// Ouverte au démarrage (Paramètres › Sauvegardes › « Demander Qui joue ? », s'il y a plusieurs joueurs) ou depuis la
// case du joueur, dans le bandeau du hub. Une fenêtre de verre ordinaire (Modal.tsx) : la manette s'y promène comme
// dans les autres (handleModalNav, App.tsx) ; A sur le champ du nom ouvre le clavier virtuel.

import { forwardRef, useEffect, useState, type FormEvent } from 'react'
import { MAX_PLAYERS } from '@shared/saves'
import Modal from '../Modal'
import { focusOptions } from '../../input/focusNav'
import { SaveIcon } from './saveIcons'
import { initialOf, usePlayers } from './usePlayers'
import './whoPlays.css'

interface Props {
  /** Ouverte sur « Ajouter un joueur » (le champ du nom tout de suite). */
  adding?: boolean
  onClose: () => void
  /** Un joueur a été choisi (ou ajouté) : son nom, pour le dire. */
  onChosen: (name: string) => void
}

const WhoPlays = forwardRef<HTMLDivElement, Props>(function WhoPlays({ adding = false, onClose, onChosen }, ref) {
  const players = usePlayers()
  const [form, setForm] = useState(adding)
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const list = players.list

  // La liste arrive un instant après l'ouverture : on se pose alors sur le joueur actuel (une seule fois)
  const ready = !!list
  useEffect(() => {
    if (ready && !adding) document.querySelector<HTMLElement>('.who-one.is-current')?.focus(focusOptions())
  }, [ready, adding])

  const choose = (id: string, who: string): void => {
    void players.choose(id).then(() => {
      onChosen(who)
      onClose()
    })
  }

  const add = (event?: FormEvent): void => {
    event?.preventDefault()
    const clean = name.replace(/\s+/g, ' ').trim()
    if (!clean) return setError('Écris son nom.')
    void players
      .add(clean)
      .then((next) => {
        onChosen(next.players.find((p) => p.id === next.current)?.name ?? clean)
        onClose()
      })
      .catch(() => setError('Impossible d’ajouter ce joueur.'))
  }

  const full = !!list && list.players.length >= MAX_PLAYERS

  return (
    <Modal ref={ref} title="Qui joue ?" onClose={onClose} className="who-modal">
      {list && (
        <div className="who">
          <div className="who-row">
            {list.players.map((player) => (
              <button
                key={player.id}
                type="button"
                className={`who-one${player.id === list.current ? ' is-current' : ''}`}
                onClick={() => choose(player.id, player.name)}
              >
                <span className="who-face">{initialOf(player.name)}</span>
                <span className="who-name">{player.name}</span>
                {player.id === list.current && <span className="who-now">en ce moment</span>}
              </button>
            ))}
            {!form && !full && (
              <button type="button" className="who-one who-add" onClick={() => setForm(true)}>
                <span className="who-face">
                  <SaveIcon name="plus" />
                </span>
                <span className="who-name">Ajouter</span>
              </button>
            )}
          </div>
          {form ? (
            <form className="form who-form" onSubmit={add}>
              <input
                autoFocus
                value={name}
                maxLength={24}
                placeholder="Son nom"
                aria-label="Nom du nouveau joueur"
                onChange={(e) => {
                  setName(e.target.value)
                  setError('')
                }}
              />
              <button type="submit" className="btn btn-primary">
                Ajouter ce joueur
              </button>
            </form>
          ) : (
            <p className="who-info">Chacun a ses parties. Les réglages des jeux restent les mêmes pour tous.</p>
          )}
          {error && <p className="who-error">{error}</p>}
        </div>
      )}
    </Modal>
  )
})

export default WhoPlays
