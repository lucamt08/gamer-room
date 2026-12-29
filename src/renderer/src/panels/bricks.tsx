// Les briques des pages (Amis, Son, Paramètres…) : un titre, une ligne, un oui / non, une valeur qui tourne, une jauge, un mot
// à presser. Elles vont dans le menu sur le côté comme en plein écran (frame.ts). Une ligne s'allume sur place, elle ne
// grossit jamais. `k` : le nom de la ligne, pour y revenir (« Retour » retombe où l'on était). Allure : panels.css.
import { useEffect, useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { formatPercent, t } from '@shared/i18n'
import { Icon, type IconName } from '../gamemenu/icons'
import type { Role } from '../gamemenu/menuItems'
import { Swap } from '../gamemenu/parts'
import { useFrameOf, usePageKeys } from './frame'
import { takeFirst } from './pageNav'

const names = (...list: (string | false | undefined)[]): string => list.filter(Boolean).join(' ')

/** Un niveau d'une page (la liste, puis un ami…). L'ancien part d'abord ; en revenant, on retombe où l'on était. */
export function Level({ id, children }: { id: string; children: ReactNode }): ReactElement {
  /** La dernière ligne choisie de chaque niveau. */
  const kept = useRef(new Map<string, string>())
  const { detail } = useFrameOf()
  return (
    <div
      className="pn-levels"
      onFocusCapture={(event) => {
        const k = (event.target as HTMLElement).closest<HTMLElement>('[data-k]')?.dataset.k
        if (k) kept.current.set(id, k)
      }}
    >
      <Swap id={id}>
        <LevelBody kept={() => kept.current.get(id) ?? detail.aim ?? null}>{children}</LevelBody>
      </Swap>
    </div>
  )
}

function LevelBody({ children, kept }: { children: ReactNode; kept: () => string | null }): ReactElement {
  const { arrive } = useFrameOf()
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => arrive(root.current, kept()), [])
  return (
    <div ref={root} className="pn-body">
      {children}
    </div>
  )
}

/**
 * Le titre d'une page, avec de quoi revenir. En plein écran, son nom est déjà dans le bandeau : il ne se montre que plus
 * loin (`back`), ou s'il dit autre chose (`keep`).
 */
export function Head({ title, back, keep }: { title: string; back?: () => void; keep?: boolean }): ReactElement | null {
  const { leave, large } = useFrameOf()
  if (large && !back) return keep ? <h2 className="gm-h pn-head-large">{title}</h2> : null
  return (
    <div className="pn-head">
      <h2 className="gm-h" onClick={back ?? leave}>
        <button type="button" className="gm-back" tabIndex={-1} aria-label={t('Retour')}>
          <Icon name="left" />
        </button>
        {title}
      </h2>
    </div>
  )
}

/** Le petit titre d'un groupe de lignes. */
export function SubTitle({ children, end }: { children: ReactNode; end?: ReactNode }): ReactElement {
  return (
    <h3 className="gm-h3 pn-h3">
      <span>{children}</span>
      {end}
    </h3>
  )
}

/** « Il y a une suite » : la petite flèche au bout d'une ligne. */
export const Chevron = (): ReactElement => <Icon name="right" className="pn-chevron" />

interface RowProps {
  k?: string
  image?: ReactNode
  icon?: IconName
  title: ReactNode
  about?: ReactNode
  end?: ReactNode
  /** Allumée : celle qui est choisie, celui qui est là. */
  lit?: boolean
  /** Choisie d'avance quand on arrive. */
  first?: boolean
  role?: Role
  /** Sans lui : une ligne qui se lit (elle se choisit quand même, pour que la manette fasse défiler). */
  onPress?: () => void
  className?: string
}

/** Une ligne. */
export function Row({ k, image, icon, title, about, end, lit, first, role, onPress, className }: RowProps): ReactElement {
  const look = { className: names('gm-row', lit && 'is-lit', first && 'is-first', className), 'data-k': k, 'data-role': role }
  const inside = (
    <>
      {(image || icon) && <span className="gm-row-pic">{image ?? <Icon name={icon!} />}</span>}
      <span className="gm-row-text">
        <b>{title}</b>
        {about && <small>{about}</small>}
      </span>
      {end && <span className="gm-row-end">{end}</span>}
    </>
  )
  return onPress ? (
    <button type="button" {...look} onClick={onPress}>
      {inside}
    </button>
  ) : (
    <div {...look} tabIndex={0}>
      {inside}
    </div>
  )
}

/** Oui ou non : toute la ligne est l'interrupteur. */
export function Switch(props: { k?: string; title: string; about?: ReactNode; on: boolean; first?: boolean; before?: ReactNode; className?: string; onChange: (on: boolean) => void }): ReactElement {
  const { k, title, about, on, first, before, className, onChange } = props
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      data-k={k}
      data-role="on"
      className={names('gm-row pn-switch', on && 'is-lit', first && 'is-first', className)}
      onClick={() => onChange(!on)}
    >
      {before}
      <span className="gm-row-text">
        <b>{title}</b>
        {about && <small>{about}</small>}
      </span>
      <span className="pn-toggle">
        <i />
      </span>
    </button>
  )
}

/** Une valeur qui tourne : gauche / droite (ou ses deux flèches) ; « Valider » prend la suivante. */
export function Turn<T extends string | number>(props: { k?: string; title: string; about?: ReactNode; values: readonly { id: T; name: string }[]; value: T; first?: boolean; onChange: (value: T) => void }): ReactElement {
  const { k, title, about, values, value, first, onChange } = props
  const at = Math.max(0, values.findIndex((one) => one.id === value))
  const box = useRef<HTMLDivElement>(null)
  const turn = (step: number, around = false): void => {
    const to = around ? (at + step + values.length) % values.length : Math.min(values.length - 1, Math.max(0, at + step))
    if (to !== at) onChange(values[to].id)
  }
  // (gauche et droite, à la manette et au clavier : pageNav.ts lui envoie « turn »)
  const last = useRef(turn)
  last.current = turn
  useEffect(() => {
    const element = box.current
    const listen = (event: Event): void => last.current((event as CustomEvent<number>).detail)
    element?.addEventListener('turn', listen)
    return () => element?.removeEventListener('turn', listen)
  }, [])
  const arrow = (step: -1 | 1, off: boolean): ReactElement => (
    <i
      className={off ? 'is-off' : ''}
      onClick={(event) => {
        event.stopPropagation()
        turn(step)
      }}
    >
      <Icon name={step < 0 ? 'left' : 'right'} />
    </i>
  )
  return (
    <div
      ref={box}
      role="button"
      tabIndex={0}
      data-k={k}
      data-turns=""
      data-role="on"
      className={names('gm-row pn-value', first && 'is-first')}
      onClick={() => turn(1, true)}
    >
      <span className="gm-row-text">
        <b>{title}</b>
        {about && <small>{about}</small>}
      </span>
      <span className="pn-turn">
        {arrow(-1, at === 0)}
        <b>{values[at]?.name}</b>
        {arrow(1, at === values.length - 1)}
      </span>
    </div>
  )
}

/** Une jauge et sa valeur. */
export function Slider(props: { k?: string; title: string; value: number; min?: number; max?: number; step?: number; text?: string; first?: boolean; onChange: (value: number) => void }): ReactElement {
  const { k, title, value, min = 0, max = 100, step = 5, text, first, onChange } = props
  return (
    <label className="gm-slide pn-slider" data-role="on">
      <span>{title}</span>
      <input
        className={names('gm-range', first && 'is-first')}
        type="range"
        data-k={k}
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={title}
        style={{ ['--at' as string]: (value - min) / (max - min) }}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <b>{text ?? formatPercent(value)}</b>
    </label>
  )
}

/** Un texte à écrire. `onDone` : on a fini (on quitte le champ, ou Entrée) ; il répond faux s'il n'en veut pas (un nom vide). */
export function Field(props: { k?: string; title: string; about?: ReactNode; value: string; empty?: string; first?: boolean; max?: number; secret?: boolean; onDone: (value: string) => boolean | void }): ReactElement {
  const { k, title, about, value, empty, first, max, secret, onDone } = props
  const box = useRef<HTMLInputElement>(null)
  // (la valeur a changé ailleurs, et on n'est pas en train d'écrire : le champ la suit)
  useEffect(() => {
    if (box.current && document.activeElement !== box.current) box.current.value = value
  }, [value])
  const last = useRef({ value, onDone })
  last.current = { value, onDone }
  const done = (input: HTMLInputElement): void => {
    // (refusé : l'ancien revient, on ne laisse pas à l'écran ce qui n'a pas été gardé)
    if (input.value !== last.current.value && last.current.onDone(input.value) === false) input.value = last.current.value
  }
  // (la page s'en va pendant qu'on écrit : ce qui est écrit compte)
  useLayoutEffect(() => {
    const input = box.current
    return () => {
      if (input) done(input)
    }
  }, [])
  return (
    <label className="gm-row pn-field">
      <span className="gm-row-text">
        <b>{title}</b>
        {about && <small>{about}</small>}
      </span>
      <input
        ref={box}
        className={first ? 'is-first' : undefined}
        type={secret ? 'password' : 'text'}
        data-k={k}
        data-vk-label={title}
        defaultValue={value}
        placeholder={empty}
        maxLength={max}
        spellCheck={false}
        autoComplete="off"
        onBlur={(event) => done(event.currentTarget)}
        onKeyDown={(event) => event.key === 'Enter' && done(event.currentTarget)}
      />
    </label>
  )
}

/** Un mot à presser. */
export function Word(props: { k?: string; children: ReactNode; first?: boolean; danger?: boolean; icon?: IconName; lit?: boolean; onPress: () => void }): ReactElement {
  const { k, children, first, danger, icon, lit, onPress } = props
  return (
    <button type="button" data-k={k} className={names('gm-word pn-word', first && 'is-first', danger && 'is-danger', lit && 'is-lit')} onClick={onPress}>
      {icon && <Icon name={icon} />}
      {children}
    </button>
  )
}

/** Une ligne qui demande d'abord si on est sûr (« Retirer… ») : sa question prend sa place. */
export function Sure({ k, icon, title, about, question, onYes }: { k: string; icon?: IconName; title: string; about?: ReactNode; question: string; onYes: () => void }): ReactElement {
  const { byMouse } = useFrameOf()
  const [asking, setAsking] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const no = (): void => setAsking(false)
  usePageKeys(asking ? no : null)
  // (ce qui était choisi vient de laisser sa place : à la manette et au clavier, on choisit ce qui l'a prise)
  const before = useRef(asking)
  useLayoutEffect(() => {
    if (before.current === asking) return
    before.current = asking
    if (byMouse()) return
    takeFirst(box.current, null)
    document.activeElement?.scrollIntoView({ block: 'nearest' })
  }, [asking])
  return (
    <div ref={box} className="pn-ask">
      {asking ? (
        <div className="pn-sure">
          <p>{question}</p>
          <div className="gm-words">
            <Word first onPress={no}>
              {t('Non, on garde')}
            </Word>
            <Word danger onPress={onYes}>
              {t('Retirer')}
            </Word>
          </div>
        </div>
      ) : (
        <Row k={k} icon={icon} title={title} about={about} onPress={() => setAsking(true)} />
      )}
    </div>
  )
}

/** Une ligne qui en déplie d'autres dessous. `end` : sa valeur, à droite. */
export function Fold(props: { k?: string; title: string; about?: ReactNode; end?: ReactNode; open: boolean; first?: boolean; className?: string; onToggle: () => void; children: ReactNode }): ReactElement {
  const { k, title, about, end, open, first, className, onToggle, children } = props
  return (
    <div className={names('pn-fold', open && 'is-open', className)}>
      <Row
        k={k}
        first={first}
        title={title}
        about={about}
        end={
          <>
            {end}
            <Icon name="right" className="pn-fold-arrow" />
          </>
        }
        onPress={onToggle}
      />
      <div className="pn-fold-in">
        <div>{children}</div>
      </div>
    </div>
  )
}
