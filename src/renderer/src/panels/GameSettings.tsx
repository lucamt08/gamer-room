// RÉGLAGES D'UN JEU : le plein écran, le launcher, le nom, la jaquette… au même endroit, avec des mots simples. Chaque changement
// s'enregistre tout de suite. (Les DA de test gardent leur fenêtre : components/GameEditor.tsx.)
import { useEffect, useState, type ReactElement } from 'react'
import type { FwsGameInfo, Game, GamePatch } from '@shared/types'
import type { PageRequest } from '@shared/pages'
import type { SaveOneResult } from '@shared/saves'
import { t } from '@shared/i18n'
import { canSkipLauncher, shouldSkipLauncher } from '@shared/launch'
import { formatPlaytime, playtimeFromSteam, totalPlaytimeSeconds } from '@shared/playtime'
import { hubNow } from '../film/hub/orders'
import { useMenuData } from '../gamemenu/data/menuData'
import { coverUrl } from '../home/useShowcase'
import { Chevron, Field, Fold, Head, Level, Row, SubTitle, Sure, Switch, Turn } from './bricks'
import { useFrameOf } from './frame'
import { askHub } from './openPage'

/** Un petit écran : le jeu va jusqu'aux bords, ou reste dans sa fenêtre. */
export const SmallScreen = ({ full }: { full: boolean }): ReactElement => (
  <span className={`pn-screen${full ? ' is-full' : ''}`} aria-hidden="true">
    <i />
  </span>
)

function copyText(result: SaveOneResult): string {
  switch (result) {
    case 'made':
      return t('Copié à l’instant.')
    case 'unchanged':
      return t('Rien n’a changé depuis la dernière copie.')
    case 'nothing':
      return t('Rien à copier pour ce jeu.')
    default:
      return t('Impossible pour l’instant')
  }
}

/** De quel jeu on parle : celui qu'on demande, sinon celui qui tourne, sinon celui qui est choisi dans le hub. (Gardé tant que la page est là.) */
export function useAskedGame(asked: string | undefined): string | undefined {
  const { game } = useMenuData()
  const [id] = useState(asked ?? game?.id ?? hubNow.shown.game?.id)
  return id
}

export default function GameSettings(): ReactElement {
  const { detail, large, leave } = useFrameOf()
  const { games } = useMenuData()
  const id = useAskedGame(detail.game)
  const game = games.find((one) => one.id === id)
  const [more, setMore] = useState(false)
  const [copy, setCopy] = useState('')
  if (!game) {
    return (
      <Level id="none">
        <Head title={t('Réglages du jeu')} />
        <p className="gm-say">{t('Choisis d’abord un jeu dans le hub.')}</p>
      </Level>
    )
  }
  const set = (patch: GamePatch): void => void window.api.updateGame(game.id, patch)
  const back: PageRequest = { id: 'game', detail: { game: game.id, aim: 'cover' } }
  const cover = coverUrl(game)
  const time = formatPlaytime(totalPlaytimeSeconds(game))
  const saveNow = (): void => {
    setCopy(t('Copie en cours…'))
    void window.api.makeSavePoint(game.id).then(
      (result) => setCopy(copyText(result)),
      () => setCopy(copyText('failed'))
    )
  }
  return (
    <Level id="game">
      <Head title={t('Réglages du jeu')} />
      {!large && (
        <div className="pn-game">
          {cover && <img src={cover} alt="" draggable={false} />}
          <p>
            <b>{game.name}</b>
            <small>{time ? t('{duration} de jeu', { duration: time }) : game.lastPlayedAt ? t("Moins d'une minute") : t('Jamais lancé')}</small>
          </p>
        </div>
      )}
      <SubTitle>{t('À l’écran')}</SubTitle>
      <div className="gm-list">
        <Switch
          k="full"
          first
          className="pn-full"
          before={<SmallScreen full={game.forceFullscreen} />}
          title={t('Plein écran')}
          about={game.forceFullscreen ? t('Le jeu va jusqu’aux bords, sans cadre de fenêtre.') : t('Le jeu garde la fenêtre qu’il choisit lui-même.')}
          on={game.forceFullscreen}
          onChange={(forceFullscreen) => set({ forceFullscreen })}
        />
        {canSkipLauncher(game) && (
          <Switch k="launcher" title={t('Passer le launcher')} about={t('On arrive droit dans le jeu, sans la fenêtre de l’éditeur.')} on={shouldSkipLauncher(game)} onChange={(skipLauncher) => set({ skipLauncher })} />
        )}
      </div>
      <SubTitle>{t('Dans le hub')}</SubTitle>
      <div className="gm-list">
        <Field k="name" title={t('Son nom¦du jeu')} value={game.name} onDone={(text) => (text.trim() ? set({ name: text.trim() }) : false)} />
        <Row k="cover" title={t('Changer la jaquette')} about={t('En choisir une autre.')} end={<Chevron />} onPress={() => askHub({ do: 'window', window: 'cover', gameId: game.id, back })} />
        <Row k="saves" title={t('Copier mes sauvegardes')} about={copy || t('Tout de suite, dans Documents.')} onPress={saveNow} />
      </div>
      <Fold k="more" className="pn-more" title={t('Pour les curieux')} about={more ? undefined : t('Des réglages dont presque personne n’a besoin')} open={more} onToggle={() => setMore(!more)}>
        <div className="gm-list">
          {more && (
            <>
              <Field k="args" title={t('Options de lancement')} about={t('Des mots que le jeu comprend, comme « -windowed ».')} value={game.args} empty={t('Aucune¦option')} onDone={(args) => set({ args: args.trim() })} />
              {!playtimeFromSteam(game) && <PlayedBefore game={game} onChange={(playtimeSeconds) => set({ playtimeSeconds })} />}
              <Widescreen game={game} onChange={(fwsModule) => set({ fwsModule })} />
              {game.exePath && <p className="gm-say pn-path">{game.exePath}</p>}
            </>
          )}
        </div>
      </Fold>
      <div className="gm-list">
        <Sure
          k="remove"
          title={t('Retirer de Gamer Room')}
          about={t('Le jeu reste sur ton PC.')}
          question={t('Retirer {name} de Gamer Room ? Le jeu reste sur ton PC.', { name: game.name })}
          onYes={() => void window.api.removeGame(game.id).then(leave)}
        />
      </div>
    </Level>
  )
}

/** Le temps joué avant Gamer Room, en heures : le compteur part de là. */
function PlayedBefore({ game, onChange }: { game: Game; onChange: (seconds: number) => void }): ReactElement {
  const hours = String(Math.round((game.playtimeSeconds ?? 0) / 360) / 10)
  const write = (text: string): boolean | void => {
    const value = Number(text.replace(',', '.'))
    if (!text.trim() || !Number.isFinite(value) || value < 0) return false
    onChange(Math.round(value * 3600))
  }
  return <Field k="played" title={t('Temps de jeu déjà joué')} about={t('En heures. Le compteur continue à partir de là.')} value={hours} onDone={write} />
}

/** Le correctif Flawless Widescreen de ce jeu (rien si ce programme n'est pas sur le PC). */
function Widescreen({ game, onChange }: { game: Game; onChange: (key: string) => void }): ReactElement | null {
  const [info, setInfo] = useState<FwsGameInfo | null>(null)
  useEffect(() => {
    void window.api.fwsGameInfo(game.id).then(setInfo, () => {})
  }, [game.id])
  if (!info?.installed) return null
  const value = game.fwsModule ?? 'auto'
  const found = info.modules.find((one) => one.key === info.detectedKey)
  const chosen = info.modules.find((one) => one.key === value)
  const auto = !found
    ? t('Automatique (aucun correctif pour ce jeu)')
    : found.anticheat
      ? t('Automatique ({correctif} — non activé : anti-cheat)', { correctif: found.name })
      : t('Automatique ({correctif})', { correctif: found.name })
  const values = [{ id: 'auto', name: auto }, { id: 'off', name: t('Désactivé') }, ...info.modules.map((one) => ({ id: one.key, name: one.name }))]
  const warning = chosen?.anticheat
    ? t("⚠️ Ce jeu a un anti-cheat : désactive-le avant de jouer avec ce correctif, sinon tu risques d'être banni en ligne.")
    : value === 'auto' && found?.anticheat
      ? t("Ce correctif prévient d'un anti-cheat : il n'est pas activé automatiquement. Choisis-le dans la liste seulement si tu as désactivé l'anti-cheat du jeu (risque de bannissement en ligne).")
      : undefined
  return <Turn k="widescreen" title={t('Correctif Flawless Widescreen')} about={warning} values={values} value={value} onChange={onChange} />
}
