// PARAMÈTRES, en plein écran : les rubriques à gauche en grands mots, leurs réglages à droite, tout déplié. À la manette, on voit
// chaque rubrique rien qu'en passant dessus. « Voir mon hub » : la page s'efface un instant, pour regarder ce qu'on vient de changer.
import { useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { t } from '@shared/i18n'
import { Icon } from '../gamemenu/icons'
import { Swap } from '../gamemenu/parts'
import { Level } from '../panels/bricks'
import { useFrameOf, usePageKeys } from '../panels/frame'
import { takeFirstSoon } from '../panels/pageNav'
import { groupOf, itemOf, searchSettings, settingGroups, type GroupId, type SettingGroup } from '../panels/settings/groups'
import { OneSetting } from '../panels/settings/OneSetting'
import { Inside } from '../panels/settings/Settings'
import { PageHead, useColumns } from './parts'
import { Peek } from './Peek'

/** Dans chaque rubrique, les réglages qui vont ensemble ('' : sans petit titre). */
const parts = (id: GroupId): [string, string[]][] | null => {
  const curious = t('Pour les curieux')
  switch (id) {
    case 'look':
      return [[t('Les couleurs'), ['button-color', 'background-color']], [t('Le fond animé'), ['background', 'motion']], [t('Les jeux à l’écran'), ['place', 'behind', 'relief']], [t('Quand un jeu se lance'), ['launch']], [t('Et aussi'), ['styles']]]
    case 'menus':
      return [[t('Le menu à gauche de l’écran'), ['game-menu']], [t('Le menu sous les jeux'), ['hub-menu']], [t('Les bibliothèques, en haut du hub'), ['libraries']], [curious, ['library-order']]]
    case 'sound':
      return [['', ['open-sound', 'my-music', 'trailers']], [t('Les petits bruits de Gamer Room'), ['noise-menus', 'noise-menus-level', 'noise-games', 'noise-games-level']]]
    case 'controls':
      return [[t('Les boutons'), ['keys', 'guide', 'guide-only']], [t('Le stick'), ['pad-speed', 'pad-faster', 'gyro', 'gyro-speed']], [t('La souris'), ['wheel', 'drag']], [curious, ['wheel-faster', 'drag-speed']]]
    case 'games':
      return [[t('Ta bibliothèque'), ['search-games', 'exe', 'remove-games']], [t('Pendant que tu joues'), ['playtime', 'clips']], [t('Tes sauvegardes'), ['saves', 'saves-kept', 'saves-all']], [curious, ['saves-folder', 'saves-list', 'saves-guide']]]
    case 'app':
      return [['', ['language', 'start-full', 'fullscreen', 'update', 'welcome']], [curious, ['kill', 'art-key', 'flawless']]]
    default:
      return null
  }
}

export default function SettingsPage(): ReactElement {
  const { detail, byMouse } = useFrameOf()
  const [at, setAt] = useState<GroupId>(() => groupOf(detail.group)?.id ?? groupOf(detail.aim)?.id ?? 'look')
  /** La page d'un réglage (la langue, la boîte mail…). */
  const [inside, setInside] = useState<string | null>(null)
  const [text, setText] = useState('')
  const [peeking, setPeeking] = useState(false)
  const left = useRef<HTMLElement>(null)
  const right = useRef<HTMLDivElement>(null)
  const words = text.trim()
  // (un mot cherché : « bas » descend dans ce qu'il a trouvé, pas dans les rubriques, sauf s'il n'a rien trouvé)
  const down = useRef<() => void>(() => {})
  usePageKeys(null, (action) => {
    if (action !== 'down' || !words || (document.activeElement as HTMLElement | null)?.dataset.k !== 'search') return false
    down.current()
    return !!right.current?.contains(document.activeElement)
  })
  const { toRight } = useColumns({ left, right, back: () => (words ? 'search' : at), enters: (row) => row.classList.contains('fp-word') })
  down.current = toRight
  const shown = inside ? `in:${inside}` : words ? 'search' : at
  // (une autre rubrique : ses réglages commencent en haut)
  const arrived = useRef(false)
  useLayoutEffect(() => {
    if (arrived.current) right.current?.closest<HTMLElement>('.fp-body')?.scrollTo({ top: 0 })
    arrived.current = true
  }, [shown])
  /** La page d'un réglage vient d'arriver, ou l'on en revient : à la manette, son premier choix est pris, ou la ligne d'où l'on était parti. */
  const wasInside = useRef<string | null>(null)
  const onArrive = (): void => {
    const before = wasInside.current
    wasInside.current = inside
    if (before === inside || left.current?.contains(document.activeElement)) return
    takeFirstSoon(() => right.current, byMouse, right.current, inside ? null : before)
  }
  const pick = (id: GroupId): void => {
    setText('')
    setInside(null)
    setAt(id)
  }
  return (
    <>
      <Level id="settings">
        <div className="fp-two fp-settings">
          <aside ref={left} className="fp-side">
            <PageHead title={t('Paramètres')} />
            {/* (Entrée, ou OK du clavier virtuel : on va à ce qui est trouvé) */}
            <form className="fp-search" onSubmit={(event) => { event.preventDefault(); if (words) toRight() }}>
              <label className="pn-search">
                <Icon name="search" />
                <input data-k="search" data-vk-submit value={text} placeholder={t('Chercher un réglage')} aria-label={t('Chercher un réglage')} onChange={(event) => { setInside(null); setText(event.target.value) }} />
                {text && (
                  <button type="button" aria-label={t('Effacer')} onClick={() => setText('')}>
                    <Icon name="quit" />
                  </button>
                )}
              </label>
            </form>
            <nav className={`fp-words${words ? ' is-far' : ''}`}>
              {settingGroups().map((one) => (
                <button
                  key={one.id}
                  type="button"
                  data-k={one.id}
                  data-role="on"
                  className={`fp-word${one.id === at && !words ? ` is-here${inside ? '' : ' is-first'}` : ''}`}
                  onFocus={() => !byMouse() && (one.id !== at || words) && pick(one.id)}
                  onClick={() => { pick(one.id); if (!byMouse()) toRight() }}
                >
                  <b>
                    <span>{one.name}</span>
                  </b>
                  <small>{one.about}</small>
                </button>
              ))}
            </nav>
          </aside>
          <div ref={right} className="fp-main">
            <Swap id={shown} out={90}>
              <Arrival onArrive={onArrive}>
                {inside ? <Inside item={itemOf(inside)} back={() => setInside(null)} /> : words ? <Found text={words} onInside={setInside} /> : <Group group={groupOf(at)!} onInside={setInside} onPeek={at === 'look' ? () => setPeeking(true) : undefined} />}
              </Arrival>
            </Swap>
          </div>
        </div>
      </Level>
      {peeking && <Peek onEnd={() => setPeeking(false)} />}
    </>
  )
}

/** Dit quand ce qui est à droite vient d'être posé (l'ancien s'en va d'abord : gamemenu/parts.tsx, Swap). */
function Arrival({ onArrive, children }: { onArrive: () => void; children: ReactNode }): ReactNode {
  useLayoutEffect(onArrive, [])
  return children
}

function Group({ group, onInside, onPeek }: { group: SettingGroup; onInside: (id: string) => void; onPeek?: () => void }): ReactElement {
  const [open, setOpen] = useState<string | null>(null)
  const sorted = parts(group.id) ?? []
  // (un réglage ajouté dans groups.tsx et pas encore rangé ici se voit quand même, à la fin)
  const others = group.items.map((item) => item.id).filter((id) => !sorted.some(([, ids]) => ids.includes(id)))
  const sections: [string, string[]][] = others.length > 0 ? [...sorted, ['', others]] : sorted
  return (
    <div className="fp-group">
      {onPeek && (
        <button type="button" className="fp-peek-button" data-k="peek" onClick={onPeek}>
          <Icon name="full" />
          <span>{t('Voir mon hub')}</span>
        </button>
      )}
      {sections.map(([title, ids], n) => (
        <section key={title || n} className={`fp-part is-${ids[0]}`}>
          {title && <h2>{title}</h2>}
          <div className="gm-list pn-settings">
            {ids.map((id, i) => (
              <OneSetting key={id} item={itemOf(id)} large first={n === 0 && i === 0} open={open === id} onOpen={setOpen} onInside={onInside} />
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

/** Ce que « Chercher un réglage » a trouvé, chacun avec le nom de sa rubrique. */
function Found({ text, onInside }: { text: string; onInside: (id: string) => void }): ReactElement {
  const [open, setOpen] = useState<string | null>(null)
  const found = searchSettings(text)
  return (
    <section className="fp-part">
      <h2>{t('« {texte} »', { texte: text })}</h2>
      {found.length === 0 ? (
        <p className="gm-say">{t('Rien ne s’appelle comme ça. Essaie un autre mot : « couleur », « manette », « clips »…')}</p>
      ) : (
        <div className="gm-list pn-settings">
          {found.map(({ group, item }) => (
            <div key={item.id} className="pn-found">
              <small>{group.name}</small>
              <OneSetting item={item} large open={open === item.id} onOpen={setOpen} onInside={onInside} />
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
