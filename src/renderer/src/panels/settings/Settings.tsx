// PARAMÈTRES, dans le menu sur le côté. On arrive sur ce qui se change À LA VOLÉE (Quick) ; tous les autres sont derrière
// « Tous les paramètres », sans jamais quitter le menu : les rubriques, puis leurs réglages (groups.tsx). En plein écran :
// fullpage/SettingsPage.tsx.
import { useState, type ReactElement } from 'react'
import { t, tn } from '@shared/i18n'
import { languageInfo, language } from '@shared/i18n'
import { useMenuData, type MenuData } from '../../gamemenu/data/menuData'
import { BACKGROUND_STYLES } from '../../lava/backgroundStyles'
import { TILE_ICON_PATHS, type TileIconName } from '../../home/TileIcon'
import { changeSettings, useSettings } from '../../settingsStore'
import { Chevron, Fold, Head, Level, Row, Turn } from '../bricks'
import { useFrameOf, usePageKeys } from '../frame'
import { outputTitle } from '../names'
import { openPage } from '../openPage'
import { groupOf, itemOf, settingGroups, type SettingGroup, type SettingItem } from './groups'
import { OneSetting } from './OneSetting'

/** Pas pendant une partie : ils changent le hub lui-même. */
const HUB_ONLY = ['styles', 'welcome', 'flawless']
export const inThisPlace = (inGame: boolean) => (item: SettingItem): boolean => !inGame || !HUB_ONLY.includes(item.id)

export default function Settings(): ReactElement {
  const { detail } = useFrameOf()
  // (on revient de « Son », qui est une ligne de la liste : c'est elle qu'on retrouve)
  const [at, setAt] = useState<string>(groupOf(detail.group)?.id ?? (groupOf(detail.aim) ? 'list' : 'quick'))
  const [groupId, itemId] = at.split('/')
  const group = groupOf(groupId)
  const item = group && itemId ? group.items.find((one) => one.id === itemId) : undefined
  return (
    <Level id={at}>
      {item ? (
        <Inside item={item} back={() => setAt(groupId)} />
      ) : group ? (
        <OneGroup group={group} back={() => setAt('list')} onInside={(id) => setAt(`${group.id}/${id}`)} />
      ) : at === 'quick' ? (
        <Quick all={() => setAt('list')} />
      ) : (
        <Groups go={(one) => (one.open ? one.open() : setAt(one.id))} back={() => setAt('quick')} />
      )}
    </Level>
  )
}

/** Ce qu'on a envie de changer sans rien quitter : d'un geste, et le hub (ou le jeu) reste derrière. */
function Quick({ all }: { all: () => void }): ReactElement | null {
  const { inGame } = useFrameOf()
  const { game } = useMenuData()
  const settings = useSettings()
  if (!settings) return null
  const one = (id: string, first = false): ReactElement => <OneSetting key={id} item={itemOf(id)} first={first} />
  return (
    <>
      <Head title={t('Paramètres')} />
      <div className="gm-list pn-settings is-quick">
        {inGame && game ? (
          <>
            <Row k="this-game" first title={t('Réglages de ce jeu')} about={game.name} end={<Chevron />} onPress={() => openPage('game', { game: game.id }, { id: 'settings', detail: { aim: 'this-game' } })} />
            {one('clips')}
            {one('saves')}
            {one('button-color')}
          </>
        ) : (
          <>
            {one('button-color', true)}
            {one('background-color')}
            <Turn k="background" title={t('Fond animé')} values={BACKGROUND_STYLES.map((style) => ({ id: style.id, name: style.label }))} value={settings.classicBackground} onChange={(classicBackground) => changeSettings({ classicBackground })} />
            {one('fullscreen')}
            {one('clips')}
          </>
        )}
        <Row k="all" title={t('Tous les paramètres')} about={t('Son, manette, jeux, compte, langue')} end={<Chevron />} onPress={all} />
      </div>
    </>
  )
}

const Drawing = ({ name }: { name: TileIconName }): ReactElement => (
  <svg className="gm-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={TILE_ICON_PATHS[name]} />
  </svg>
)

/** Où en est chaque rubrique, en deux mots. */
function useGroupStates(): (group: SettingGroup) => string {
  const data: MenuData = useMenuData()
  const settings = useSettings()
  return (group) => {
    if (!settings) return ''
    switch (group.id) {
      case 'look':
        return BACKGROUND_STYLES.find((one) => one.id === settings.classicBackground)?.label ?? ''
      case 'menus':
        return settings.gameMenu === 'volet' ? t('Le volet') : t('Un seul trait')
      case 'sound':
        return outputTitle(data)
      case 'games':
        return tn(data.games.length, '{n} jeu', '{n} jeux')
      case 'account':
        return data.social?.myName ?? ''
      case 'app':
        return languageInfo(language()).name
      default:
        return ''
    }
  }
}

function Groups({ go, back }: { go: (group: SettingGroup) => void; back: () => void }): ReactElement {
  usePageKeys(back)
  const state = useGroupStates()
  return (
    <>
      <Head title={t('Tous les paramètres')} back={back} />
      <div className="gm-list">
        {settingGroups().map((group, i) => (
          <Row
            key={group.id}
            k={group.id}
            first={i === 0}
            image={<Drawing name={group.icon} />}
            title={group.name}
            about={group.about}
            end={
              <>
                <span className="pn-summary">{state(group)}</span>
                <Chevron />
              </>
            }
            onPress={() => go(group)}
          />
        ))}
      </div>
    </>
  )
}

function OneGroup({ group, back, onInside }: { group: SettingGroup; back: () => void; onInside: (id: string) => void }): ReactElement {
  usePageKeys(back)
  const { inGame } = useFrameOf()
  const [open, setOpen] = useState<string | null>(null)
  const [more, setMore] = useState(false)
  const items = group.items.filter(inThisPlace(inGame))
  const one = (item: SettingItem, first = false): ReactElement => <OneSetting key={item.id} item={item} first={first} open={open === item.id} onOpen={setOpen} onInside={onInside} />
  const rare = items.filter((item) => item.more)
  return (
    <>
      <Head title={group.name} back={back} />
      <div className="gm-list pn-settings">
        {items.filter((item) => !item.more).map((item, i) => one(item, i === 0))}
        {rare.length > 0 && (
          <Fold k={`${group.id}-more`} className="pn-more" title={t('Pour les curieux')} about={more ? undefined : t('Des réglages dont presque personne n’a besoin')} open={more} onToggle={() => setMore(!more)}>
            <div className="gm-list">{more && rare.map((item) => one(item))}</div>
          </Fold>
        )}
      </div>
    </>
  )
}

/** La page d'un réglage qui a besoin de plus qu'une ligne (la langue, la boîte mail…). */
export function Inside({ item, back }: { item: SettingItem; back: () => void }): ReactElement {
  usePageKeys(back)
  return (
    <>
      <Head title={item.name} back={back} />
      {(item.kind === 'inside' || item.kind === 'live') && item.page?.()}
    </>
  )
}
