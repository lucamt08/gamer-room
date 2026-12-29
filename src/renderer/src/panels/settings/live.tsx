// Les lignes des Paramètres qui savent quelque chose de plus qu'un réglage : où en est le compte, le plein écran du hub, la mise à
// jour, la copie de toutes les sauvegardes. Rangées dans leurs rubriques par groups.tsx.
import { useEffect, useRef, useState, type ReactElement } from 'react'
import type { AccountStatus, UpdateStatus } from '@shared/types'
import { t, tn } from '@shared/i18n'
import { Chevron, Row, Switch } from '../bricks'

interface Line {
  k: string
  first?: boolean
  /** Ouvre la page qui va avec (groups.tsx, `page`). */
  onInside: () => void
}

export function AccountState({ k, first, onInside }: Line): ReactElement {
  const [status, setStatus] = useState<AccountStatus | null>(null)
  useEffect(() => {
    void window.api.accountStatus().then(setStatus)
    return window.api.onAccountStatus(setStatus)
  }, [])
  const state = !status ? '' : status.state === 'signed-in' ? status.pseudo : t('Pas connecté')
  return <Row k={k} first={first} title={t('Compte Gamer Room')} about={t('Pour retrouver tes amis sur un autre PC. Facultatif.')} end={<>{state}<Chevron /></>} onPress={onInside} />
}

/** Le plein écran du hub (F11 le change aussi : on le relit quand la fenêtre change de taille). */
export function FullscreenSwitch({ k, first }: Line): ReactElement {
  const [on, setOn] = useState(true)
  useEffect(() => {
    const read = (): void => void window.api.isHubFullscreen().then(setOn)
    read()
    window.addEventListener('resize', read)
    window.addEventListener('focus', read)
    return () => {
      window.removeEventListener('resize', read)
      window.removeEventListener('focus', read)
    }
  }, [])
  return (
    <Switch
      k={k}
      first={first}
      title={t('Plein écran')}
      about={t('Aussi avec la touche F11.')}
      on={on}
      onChange={(next) => {
        setOn(next)
        void window.api.toggleFullscreen().then(() => window.api.isHubFullscreen()).then(setOn)
      }}
    />
  )
}

export function UpdateRow({ k, first }: Line): ReactElement {
  const [version, setVersion] = useState('')
  const [status, setStatus] = useState<UpdateStatus>({ state: 'idle' })
  useEffect(() => {
    void window.api.getVersion().then(setVersion)
    return window.api.onUpdateStatus(setStatus)
  }, [])
  const row = (end: string, about: string | undefined, press: () => void): ReactElement => (
    <Row k={k} first={first} title={t('Mises à jour')} about={about} end={end} lit={status.state === 'available' || status.state === 'downloaded'} onPress={press} />
  )
  const check = (): void => void window.api.checkUpdate()
  switch (status.state) {
    case 'checking':
      return row(t('Un instant…'), undefined, () => {})
    case 'not-available':
      return row(t('{version}, à jour', { version }), undefined, check)
    case 'available':
      return row(t('Télécharger et installer'), t('Nouvelle version {version} disponible !', { version: status.version }), () => void window.api.downloadUpdate())
    case 'downloading':
      return row('', t('Téléchargement de la mise à jour… {percent} %', { percent: status.percent }), () => {})
    case 'downloaded':
      return row(t('Redémarrer et installer'), t('Version {version} prête.', { version: status.version }), () => void window.api.installUpdate())
    case 'error':
      return row(t('Réessayer'), t('Mise à jour impossible : {message}', { message: status.message }), check)
    default:
      return row(version && t('Version {version}', { version }), undefined, check)
  }
}

/** Une copie des sauvegardes de tous les jeux, maintenant. */
export function SaveAll({ k, first }: Line): ReactElement {
  const [state, setState] = useState('')
  const busy = useRef(false)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    void window.api.savesInfo().then(({ copied }) => alive.current && !busy.current && setState(tn(copied.length, '{n} jeu déjà copié', '{n} jeux déjà copiés')))
    return () => {
      alive.current = false
    }
  }, [])
  const copy = async (): Promise<void> => {
    if (busy.current) return
    busy.current = true
    setState(t('En cours…'))
    const result = await window.api.makeAllSavePoints().catch(() => null)
    busy.current = false
    if (!alive.current) return
    if (!result) return setState(t('Impossible pour l’instant'))
    const parts = [
      result.made > 0 ? tn(result.made, '{n} jeu copié', '{n} jeux copiés') : t('Aucune nouvelle copie'),
      result.unchanged > 0 && tn(result.unchanged, '{n} n’avait pas changé', '{n} n’avaient pas changé'),
      result.failed > 0 && tn(result.failed, '{n} raté', '{n} ratés')
    ]
    setState(parts.filter(Boolean).join(' · '))
  }
  return <Row k={k} first={first} title={t('Tout copier maintenant')} about={state} onPress={() => void copy()} />
}
