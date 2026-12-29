// La ligne « MUSIQUE » du menu sous le hub : ce qui joue, toujours au même endroit, et de quoi changer sans rien ouvrir (ses
// playlists, la radio). Un clic sur la pochette ouvre la page Musique, la même qu'en haut du hub. Aucun service relié : on
// choisit le sien ici même.
import { useEffect, useRef, useState, type ReactElement } from 'react'
import { t } from '@shared/i18n'
import type { MusicPlaylist } from '@shared/types'
import type { MenuMusic } from '../gamemenu/data/useMusic'
import { Icon, type IconName } from '../gamemenu/icons'
import { Swap } from '../gamemenu/parts'
import { openPage } from '../panels/openPage'
import { Choice, Underlined } from './Choice'
import { useMenuContent } from './menuContent'
import { lineSize } from './motion'

const SERVICES: [string, string][] = [
  ['spotify', 'Spotify'],
  ['applemusic', 'Apple Music'],
  ['deezer', 'Deezer'],
  ['youtube', 'YouTube Music']
]
/** Combien de pochettes tiennent à côté de ce qui joue, selon la place (motion.ts, lineSize). */
const COVERS: Record<string, number> = { '': 6, ' is-medium': 7, ' is-small': 5 }

const openPlayer = (): void => openPage('music')
const openService = (): void => openPage('service')

export default function MusicRow(): ReactElement {
  const { music } = useMenuContent()
  const { track } = music
  /** Une pochette qui n'est pas arrivée (les logos des radios changent souvent de place). */
  const [broken, setBroken] = useState('')
  const image = track?.image && track.image !== broken ? track.image : null
  const size = lineSize()
  const service = music.connected ? music.service.name : null
  /** Rien de relié et rien ne joue : on demande où est sa musique. */
  const asking = music.known && !service && !track
  return (
    <div className={`hm-music${size}`}>
      <div className="hm-playing">
        {asking ? (
          <div className="hm-link">
            <h4>{t('Tu écoutes ta musique sur…')}</h4>
            <Services few={size === ' is-small'} />
          </div>
        ) : (
          <>
            <Choice k="player" role="on" verb={t('Ouvrir le lecteur')} first onPress={openPlayer} className={`is-cover${image ? '' : ' no-image'}`}>
              {/* (pas de pochette, ou elle n'arrive pas : le titre prend sa place, jamais un carré vide) */}
              <Swap id={image ? 'image' : 'words'} out={160}>
                {image && (
                  <span className="hm-square">
                    <Swap id={image} out={160}>
                      <img src={image} alt="" draggable={false} onError={() => setBroken(image)} />
                    </Swap>
                  </span>
                )}
                <span className="hm-title">
                  <b>
                    <Underlined>{track?.title ?? t('Rien ne joue')}</Underlined>
                  </b>
                  <small>{track ? track.artist : t('Choisis une playlist ou une radio')}</small>
                </span>
              </Swap>
            </Choice>
            <div className="hm-commands">
              <Buttons music={music} />
              <Progress />
            </div>
          </>
        )}
      </div>
      <Shelves count={COVERS[size]}>
        {!asking && (
          <>
            <Choice k="all" role="on" verb={t('Ouvrir le lecteur')} onPress={openPlayer} className="is-word">
              <Underlined>{music.apple ? t('Tout voir, chercher un titre') : t('Ouvrir le lecteur')}</Underlined>
            </Choice>
            <Choice k="service" role="on" verb={service ? t('Changer de service') : undefined} onPress={openService} className="is-word">
              <Underlined>{service ? t('Tu écoutes sur {service}', { service }) : t('Me connecter à mon service')}</Underlined>
            </Choice>
          </>
        )}
      </Shelves>
    </div>
  )
}

/** Les services, en mots. On en choisit un, et sa page de connexion s'ouvre. */
function Services({ few }: { few: boolean }): ReactElement {
  return (
    <span className="hm-services">
      {SERVICES.slice(0, few ? 3 : 4).map(([id, name], i) => (
        <Choice key={id} k={`service-${id}`} role="on" verb={t('Me connecter à {service}', { service: name })} first={i === 0} onPress={() => openPage('service', { service: id })} className="is-big">
          <Underlined>{name}</Underlined>
        </Choice>
      ))}
      <Choice k="service-other" role="on" verb={t('Voir tous les services')} onPress={openService} className="is-big is-pale">
        <Underlined>{t('Un autre¦service de musique')}</Underlined>
      </Choice>
    </span>
  )
}

function Buttons({ music }: { music: MenuMusic }): ReactElement {
  const { track } = music
  return (
    <span className="hm-buttons">
      <Press k="previous" icon="previous" label={t('Morceau précédent')} onPress={() => music.press('previous')} />
      <Press k="pause" icon={track?.playing ? 'pause' : 'play'} label={track?.playing ? t('Pause') : t('Lecture')} onPress={() => music.press('playPause')} />
      <Press k="next" icon="next" label={t('Morceau suivant')} onPress={() => music.press('next')} />
      {music.apple && track?.itemId && <Press k="like" icon={track.liked ? 'heartFull' : 'heart'} label={track.liked ? t('Ne plus aimer') : t("J'aime")} lit={!!track.liked} onPress={music.like} />}
    </span>
  )
}
function Press({ k, icon, label, lit, onPress }: { k: string; icon: IconName; label: string; lit?: boolean; onPress: () => void }): ReactElement {
  return (
    <Choice k={k} role="on" verb={label} onPress={onPress} className={`is-button${lit ? ' is-lit' : ''}`}>
      <Icon name={icon} />
      <span className="hm-hidden">{label}</span>
    </Choice>
  )
}

/** L'avancée du morceau : elle glisse toute seule entre deux réponses du service. */
function Progress(): ReactElement | null {
  const { music, open } = useMenuContent()
  const bar = useRef<HTMLElement>(null)
  const known = music.progress() !== null
  const latest = useRef(music)
  latest.current = music
  useEffect(() => {
    if (!open || !known) return
    const draw = (): void => bar.current?.style.setProperty('--at', (latest.current.progress() ?? 0).toFixed(4))
    draw()
    const timer = setInterval(draw, 500)
    return () => clearInterval(timer)
  }, [open, known])
  return known ? <i ref={bar} className="hm-progress" /> : null
}

/** Ce qu'on peut lancer d'ici : ses playlists d'abord, puis la radio. */
function Shelves({ count, children }: { count: number; children: ReactElement | false }): ReactElement {
  const { music, shelves } = useMenuContent()
  const radios = shelves.find((one) => one.id === 'radios')?.playlists ?? []
  const mine = music.connected ? (shelves.find((one) => one.id === 'mine') ?? shelves.find((one) => one.id !== 'radios' && one.playlists.length > 0)) : undefined
  const half = Math.ceil(count / 2)
  const rows: { id: string; name: string; list: MusicPlaylist[] }[] = mine?.playlists.length
    ? [
        { id: 'mine', name: mine.name, list: mine.playlists.slice(0, half) },
        { id: 'radios', name: t('La radio'), list: radios.slice(0, count - half) }
      ]
    : [{ id: 'radios', name: t('La radio, sans compte'), list: radios.slice(0, count) }]
  return (
    <div className="hm-shelves">
      {rows.map(
        (row) =>
          row.list.length > 0 && (
            <section key={row.id}>
              <h4>{row.name}</h4>
              <div className="hm-covers">
                {row.list.map((one) => (
                  <Record key={one.uri} one={one} music={music} />
                ))}
              </div>
            </section>
          )
      )}
      <div className="hm-words">{children}</div>
    </div>
  )
}
function Record({ one, music }: { one: MusicPlaylist; music: MenuMusic }): ReactElement {
  const here = music.track?.contextUri === one.uri
  const playing = here && !!music.track?.playing
  return (
    <Choice
      k={one.uri}
      role="on"
      verb={playing ? t('Pause') : here ? t('Lecture') : t('Écouter')}
      onPress={() => (here ? music.press('playPause') : music.play(one))}
      className={`is-record${here ? ' is-here' : ''}`}
    >
      <span className="hm-square">
        <span className="hm-blank">
          <Icon name={one.uri.startsWith('radio:') ? 'music' : 'playlists'} />
        </span>
        {one.image && <img src={one.image} alt="" draggable={false} loading="lazy" onError={(event) => (event.currentTarget.hidden = true)} />}
        {playing && (
          <span className="hm-bars" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        )}
      </span>
      <small>
        <Underlined>{one.name}</Underlined>
      </small>
    </Choice>
  )
}
