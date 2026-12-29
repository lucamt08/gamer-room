// Un réglage, sur sa ligne : on le change sans ouvrir de fenêtre, et ça se voit tout de suite. Le même partout (Settings.tsx,
// fullpage/SettingsPage.tsx, la page « Son »). Dans le menu sur le côté, ce qui a des images se déplie dessous ; en plein écran
// (`large`), il y a la place : tout est déplié d'avance.
import { useEffect, useState, type CSSProperties, type ReactElement } from 'react'
import type { Settings } from '@shared/types'
import { t, tn } from '@shared/i18n'
import { LIBRARIES } from '@shared/libraries'
import { launchPreviewArt } from '../../components/launchPreviewArt'
import '../../components/carouselSettings.css'
import '../../components/launchAnimationSettings.css'
import { hubNow } from '../../film/hub/orders'
import { useMenuData } from '../../gamemenu/data/menuData'
import { changeSettings, useRefusal, useSettings } from '../../settingsStore'
import { applyColors } from '../../theme/theme'
import { Chevron, Field, Fold, Row, Slider, Switch, Turn } from '../bricks'
import type { Choice, SettingItem } from './groups'

interface Props {
  item: SettingItem
  first?: boolean
  large?: boolean
  /** Déplié (menu sur le côté : un seul à la fois). */
  open?: boolean
  onOpen?: (id: string | null) => void
  /** Ouvre sa page à lui. */
  onInside?: (id: string) => void
}

export function OneSetting({ item, first, large, open, onOpen, onInside }: Props): ReactElement | null {
  const settings = useSettings()
  const data = useMenuData()
  const refusal = useRefusal('key' in item ? item.key : undefined)
  if (!settings || (item.when && !item.when(settings))) return null
  const { id, name, about } = item
  const set = (patch: Partial<Settings>): void => changeSettings(patch)
  const unfold = (): void => onOpen?.(open ? null : id)
  const inside = (): void => onInside?.(id)
  switch (item.kind) {
    case 'switch':
      return (
        <Switch
          k={id}
          first={first}
          title={name}
          about={about}
          on={settings[item.key]}
          onChange={(on) => {
            set({ [item.key]: on })
            if (on) item.heard?.()
          }}
        />
      )
    case 'turn':
      return <Turn k={id} first={first} title={name} about={about} values={item.values} value={settings[item.key]} onChange={(value) => set({ [item.key]: value } as Partial<Settings>)} />
    case 'slider':
      return (
        <Slider
          k={id}
          first={first}
          title={name}
          min={item.min}
          max={item.max}
          step={item.step ?? 1}
          value={settings[item.key]}
          text={item.text?.(settings[item.key])}
          onChange={(value) => {
            set({ [item.key]: value })
            item.heard?.(value)
          }}
        />
      )
    case 'field':
      return <Field k={id} first={first} title={name} about={refusal ?? about} value={settings[item.key]} empty={item.empty} secret={item.secret} onDone={(value) => set({ [item.key]: value.trim() })} />
    case 'go':
      return <Row k={id} first={first} title={name} about={about} end={<>{item.state?.(data)}<Chevron /></>} onPress={item.go} />
    case 'inside':
      return <Row k={id} first={first} title={name} about={about} end={<>{item.state?.(settings)}<Chevron /></>} onPress={inside} />
    case 'live': {
      const Line = item.line
      return <Line k={id} first={first} onInside={inside} />
    }
    case 'swatches': {
      const value = settings[item.key]
      const here = item.colors.find((one) => one.id === value)
      const paint = (color: string): void => {
        // (les couleurs changent dans toutes les fenêtres sans attendre l'enregistrement : theme.ts)
        applyColors({ buttonColor: settings.buttonColor, backgroundColor: settings.backgroundColor, [item.key]: color })
        set({ [item.key]: color })
      }
      return (
        <div className="pn-swatches">
          <p>
            <b>{name}</b>
            <span>{here?.name}</span>
          </p>
          <div role="radiogroup" aria-label={name}>
            {item.colors.map((one, i) => (
              <button key={one.id} type="button" role="radio" aria-checked={one.id === value} title={one.name} aria-label={one.name} data-k={`${id}-${one.id}`} className={`${one.id === value ? 'is-on' : ''}${first && (here ? one === here : i === 0) ? ' is-first' : ''}`} onClick={() => paint(one.id)}>
                {one.fill}
              </button>
            ))}
          </div>
          <small>{item.says(value)}</small>
        </div>
      )
    }
    case 'pictures': {
      const value = settings[item.key]
      const here = item.choices.find((one) => one.id === value)
      const pictures = (
        <Pictures films={item.films}>
          {item.choices.map((one, i) => (
            <button key={one.id} type="button" disabled={!large && !open} data-k={`${id}-${one.id}`} aria-pressed={one.id === value} className={`${one.id === value ? 'is-on' : ''}${large && first && (here ? one === here : i === 0) ? ' is-first' : ''}`} onClick={() => set({ [item.key]: one.id } as Partial<Settings>)}>
              {one.picture}
              <span>{one.name}</span>
            </button>
          ))}
        </Pictures>
      )
      if (large) {
        return (
          <div className="pn-open">
            <p>
              <b>{name}</b>
              <Said choices={item.choices} here={here} />
            </p>
            {pictures}
          </div>
        )
      }
      return (
        <Fold k={id} first={first} title={name} about={open ? here?.about : undefined} end={here?.name} open={!!open} onToggle={unfold}>
          {pictures}
        </Fold>
      )
    }
    case 'libraries': {
      const on = settings.libraries.filter((one) => LIBRARIES.some((library) => library.id === one))
      const chips = (
        <div className="pn-chips">
          {LIBRARIES.map((library) => {
            const lit = on.includes(library.id)
            return (
              // (au moins une reste allumée : le hub a toujours des jeux à montrer)
              <button key={library.id} type="button" disabled={(!large && !open) || (lit && on.length === 1)} title={library.description} data-k={`${id}-${library.id}`} aria-pressed={lit} className={lit ? 'is-on' : ''} onClick={() => set({ libraries: lit ? on.filter((one) => one !== library.id) : [...on, library.id] })}>
                {library.label}
              </button>
            )
          })}
        </div>
      )
      if (large) {
        return (
          <div className="pn-open">
            <p>
              <span>{about}</span>
            </p>
            {chips}
          </div>
        )
      }
      return (
        <Fold k={id} first={first} title={name} about={open ? about : undefined} end={tn(on.length, '{n} allumée', '{n} allumées')} open={!!open} onToggle={unfold}>
          {chips}
        </Fold>
      )
    }
    case 'libraryOrder': {
      const on = settings.libraries.filter((one) => LIBRARIES.some((library) => library.id === one))
      const places = on.map((_, i) => ({ id: i, name: t('Place {n}', { n: i + 1 }) }))
      const list = (
        <div className="gm-list">
          {(large || open) &&
            on.map((one, at) => (
              <Turn
                key={one}
                k={`${id}-${one}`}
                title={LIBRARIES.find((library) => library.id === one)!.label}
                values={places}
                value={at}
                onChange={(to) => {
                  const next = on.filter((other) => other !== one)
                  next.splice(to, 0, one)
                  set({ libraries: next })
                }}
              />
            ))}
        </div>
      )
      if (large) {
        return (
          <div className="pn-open">
            <p>
              <b>{name}</b>
              <span>{about}</span>
            </p>
            {list}
          </div>
        )
      }
      return (
        <Fold k={id} first={first} title={name} about={open ? about : undefined} open={!!open} onToggle={unfold}>
          {list}
        </Fold>
      )
    }
  }
}

/** Les vignettes d'un réglage. `films` : de petits films, avec les images d'un jeu ; celui qui est choisi et celui qu'on vise rejouent. */
function Pictures({ films, children }: { films?: boolean; children: ReactElement[] }): ReactElement {
  const { game, games } = useMenuData()
  const [art, setArt] = useState<CSSProperties>({})
  useEffect(() => {
    if (!films) return
    let alive = true
    // (le jeu du carrousel ; dans le menu en jeu, celui qui tourne)
    void launchPreviewArt(hubNow.shown.game ?? game ?? games.find((one) => one.coverFile)).then((found) => alive && setArt(found))
    return () => {
      alive = false
    }
  }, [films])
  return (
    <div className={`pn-pictures${films ? ' is-films' : ''}`} style={art}>
      {children}
    </div>
  )
}

/** Ce qui est dit du choix fait. Chaque phrase a déjà sa place : d'un choix à l'autre, rien ne bouge dessous, sous la souris. */
const Said = ({ choices, here }: { choices: Choice[]; here?: Choice }): ReactElement => (
  <span className="pn-said">
    {choices.map((one) => (
      <span key={one.id} className={one === here ? 'is-there' : ''} aria-hidden={one !== here}>
        {one.about ? t('{nom}. {phrase}', { nom: one.name, phrase: one.about }) : one.name}
      </span>
    ))}
  </span>
)
