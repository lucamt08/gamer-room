// La ligne « CE PC » du menu sous le carrousel : ce qui se télécharge, les disques (chaque jeu à sa vraie taille), les
// manettes branchées et les sorties du son. Données : usePcData.ts.
import type { Download as GameDownload, Downloads } from '@shared/downloads'
import type { Game } from '@shared/types'
import { formatPercent, formatNumber, t, tn } from '@shared/i18n'
import { formatSize } from '@shared/playtime'
import { FAMILY_LABEL } from '../controllers/controllerFamily'
import { coverOf, relativeDay } from '../carnet/carnetView'
import { downloadGauge, downloadLabel, timeLeftSentence, updateFact, updateText } from '../downloads/downloadTexts'
import type { FloorActions, FloorLineData, FloorPiece } from './floorTypes'
import { Hours } from './gameDrawings'
import { Disk, Download, Pad, Volume, type DiskSpot } from './pcDrawings'
import type { PcData } from './usePcData'

export interface PcLineInput {
  pc: PcData
  games: Game[]
  /** Les téléchargements, tous magasins confondus, mises à jour qui attendent comprises (App.tsx). */
  downloads: Downloads
  actions: { current: FloorActions }
  /** Le son a changé de sortie : le relire. */
  readSound: () => void
}

export function pcLine(input: PcLineInput): FloorLineData {
  return { id: 'pc', label: t('Ce PC'), pieces: [...downloads(input), ...disks(input), ...updates(input), ...pads(input), ...sounds(input)] }
}

/** Où en est ce téléchargement (son pourcentage est déjà écrit sur son dessin). */
function downloadLine(download: GameDownload): string {
  if (download.state !== 'downloading') return download.update ? updateText(download) : downloadLabel(download)
  return [download.update ? t('Se met à jour') : t('Se télécharge'), timeLeftSentence(download)].filter(Boolean).join(' · ')
}

function downloads({ games, downloads, actions }: PcLineInput): FloorPiece[] {
  return Object.entries(downloads)
    .filter(([, download]) => !download.quiet)
    .map(([id, download]) => ({ game: games.find((game) => game.id === id), download, percent: downloadGauge(download) ?? 0 }))
    .filter((item): item is typeof item & { game: Game } => !!item.game)
    .sort((a, b) => b.percent - a.percent)
    .map(({ game, download, percent }, n) => ({
      id: `download-${game.id}`,
      group: 'downloads',
      width: n === 0 ? 34 : 24,
      form: 'object',
      role: 'act',
      icon: 'download',
      label: game.name,
      line: downloadLine(download),
      verb: t('Voir'),
      draw: () => <Download image={coverOf(game)} percent={percent} />,
      run: () => actions.current.openDownloads(game.id)
    }))
}

/** Les mises à jour que Steam garde pour plus tard : un seul élément pour toutes, ses jeux sont dans son tiroir. */
function updates({ games, downloads, actions }: PcLineInput): FloorPiece[] {
  const waiting = games.filter((game) => game.steamAppId && downloads[game.id]?.quiet)
  if (waiting.length === 0) return []
  return [
    {
      id: 'updates',
      group: 'updates',
      width: 20,
      form: 'object',
      role: 'nav',
      icon: 'download',
      label: t('Mises à jour'),
      line: t('En attente dans Steam'),
      draw: () => <Hours big={formatNumber(waiting.length)} unit={tn(waiting.length, 'jeu', 'jeux')} />,
      drawer: waiting.map((game) => ({
        id: game.id,
        label: game.name,
        ratio: 2 / 3,
        look: 'image',
        image: coverOf(game),
        facts: [updateFact(downloads[game.id])],
        verb: t('Voir'),
        role: 'nav',
        run: () => actions.current.openDownloads(game.id)
      }))
    }
  ]
}

const GIB = 1024 ** 3
/** La largeur du dessin d'un disque, le vide entre deux jeux, et la plus petite largeur d'un jeu (en dessous, il rejoint « le reste »). */
const DISK = 56
const GAP = 0.34
const SMALLEST = 2.6
/** La place gardée pour le nombre de Go libres, même quand le disque est presque plein. */
const FREE_LEAST = 11.5

function disks({ pc, games, actions }: PcLineInput): FloorPiece[] {
  return pc.disks
    .map((disk) => {
      const here = games
        .filter((game) => game.installed !== false && !game.sizeIsEstimate && !!game.sizeBytes && (game.gameFolder || game.exePath || '').toUpperCase().startsWith(disk.root))
        .sort((a, b) => b.sizeBytes! - a.sizeBytes!)
      return { disk, here, size: here.reduce((sum, game) => sum + game.sizeBytes!, 0) }
    })
    .filter((item) => item.here.length > 0)
    .sort((a, b) => b.size - a.size)
    .map(({ disk, here, size }, _, all): FloorPiece => {
      // L'échelle : les jeux et la place libre se partagent la largeur. (Le reste du disque, Windows et les documents, n'est
      // pas dessiné : ce n'est pas à Gamer Room de le vider.)
      const free = Math.max(FREE_LEAST, (disk.freeBytes / (size + disk.freeBytes)) * DISK)
      const scale = (DISK - free) / size
      const spots: (DiskSpot & { game: Game })[] = []
      let x = 0
      for (const game of here) {
        const width = game.sizeBytes! * scale
        if (width < SMALLEST) break
        spots.push({ id: game.id, game, image: coverOf(game), x, width: width - GAP })
        x += width
      }
      const rest = { x, width: DISK - free - x - GAP }
      return {
        id: `disk-${disk.root}`,
        group: 'disks',
        width: DISK,
        form: 'object',
        role: 'nav',
        icon: 'disk',
        label: all.length > 1 ? t('Disque {lettre}', { lettre: disk.root.slice(0, 2) }) : t('Place sur le disque'),
        line: t('{taille} de jeux', { taille: formatSize(size) }),
        draw: (hold) => (
          <Disk spots={spots} rest={rest} free={{ x: DISK - free, width: free, text: formatNumber(Math.floor(disk.freeBytes / GIB)) }} hold={hold} />
        ),
        parts: spots.map((spot) => ({
          id: spot.id,
          label: spot.game.name,
          line: [formatSize(spot.game.sizeBytes), spot.game.lastPlayedAt ? t('joué {quand}', { quand: relativeDay(Date.parse(spot.game.lastPlayedAt)) }) : t('jamais lancé')].join(', '),
          verb: t('Voir le jeu'),
          x: spot.x,
          run: () => actions.current.goToGame(spot.id)
        }))
      }
    })
}

function pads({ pc, actions }: PcLineInput): FloorPiece[] {
  const run = (): void => actions.current.openControllers()
  if (pc.pads.length === 0)
    return [
      {
        id: 'no-pad',
        group: 'pads',
        width: 18,
        form: 'object',
        role: 'nav',
        icon: 'pad',
        label: t('Manettes'),
        line: t('Pas de manette branchée'),
        verb: t('Ouvrir'),
        dim: true,
        draw: () => <Pad family="xbox" />,
        run
      }
    ]
  return pc.pads.map((pad) => ({
    id: `pad-${pad.key}`,
    group: 'pads',
    width: 18,
    form: 'object',
    role: 'nav',
    icon: 'pad',
    label: pad.name || FAMILY_LABEL[pad.family],
    line: pad.connection === 'USB' ? t('Branchée en USB') : pad.connection ? t('Reliée en Bluetooth') : t('Branchée'),
    verb: t('Régler'),
    draw: () => <Pad family={pad.family} />,
    run
  }))
}

/** Windows écrit « Haut-parleurs (Realtek(R) Audio) » : ce que c'est, puis, entre parenthèses, de quel appareil. */
export function splitDevice(name: string): { what: string; device: string } {
  const at = name.match(/^(.+?)\s*\((.+)\)\s*$/)
  return at ? { what: at[1], device: at[2] } : { what: name, device: '' }
}

function sounds({ pc, actions, readSound }: PcLineInput): FloorPiece[] {
  // (celle par où le son sort d'abord)
  return [...pc.outputs]
    .sort((a, b) => Number(b.isDefault) - Number(a.isDefault))
    .slice(0, 5)
    .map((device) => ({ ...device, ...splitDevice(device.name), whole: device }))
    .map((device) => ({
      id: `sound-${device.id}`,
      group: 'sound',
      width: 17,
      form: 'object',
      role: 'act',
      icon: 'speaker',
      label: device.what,
      line: device.isDefault
        ? pc.volume?.muted
          ? t('Le son sort ici, coupé')
          : t('Le son sort ici, {percent}', { percent: formatPercent(pc.volume?.level ?? 0) })
        : device.device || t('Autre sortie du son'),
      verb: device.isDefault ? t('Régler le volume') : t('Choisir'),
      draw: () => <Volume level={pc.volume?.muted ? 0 : (pc.volume?.level ?? 0)} live={device.isDefault} />,
      run: () => {
        if (device.isDefault) actions.current.openSound()
        else void actions.current.setAudioOutput(device.whole).then(readSound)
      }
    }))
}
