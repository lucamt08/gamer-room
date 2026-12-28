// Ce PC, pour sa ligne du menu sous le carrousel (pcLine.tsx) : la place sur les disques, les manettes branchées, les
// sorties du son, et les mises à jour que les magasins gardent pour plus tard. Relu à chaque ouverture du menu (on a pu brancher un casque), les manettes un peu plus souvent quand
// la ligne est à l'écran.
import { useEffect, useState } from 'react'
import type { AudioDevice, AudioVolume, ControllerDevice, DiskSpace, InstallProgress } from '@shared/types'
import { describeControllers } from '../controllers/identify'
import type { ControllerFamily } from '../controllers/controllerFamily'
import { readGamepads } from '../input/relayedPads'

export interface FloorPad {
  key: string
  family: ControllerFamily
  name: string
  connection: string
}
export interface PcData {
  disks: DiskSpace[]
  pads: FloorPad[]
  outputs: AudioDevice[]
  volume: AudioVolume | null
  /** Les jeux que leur magasin a à télécharger (leurs numéros), ceux qui attendent compris. */
  toDownload: string[]
}

let last: PcData = { disks: [], pads: [], outputs: [], volume: null, toDownload: [] }
const PADS_EVERY_MS = 3000

export function usePcData(open: boolean, near: boolean): { pc: PcData; readSound: () => void } {
  const [pc, setPc] = useState(last)
  const put = (patch: Partial<PcData>): void =>
    setPc((now) => {
      const next = { ...now, ...patch }
      // (rien de neuf : la ligne n'est pas redessinée)
      if (JSON.stringify(next) === JSON.stringify(now)) return now
      last = next
      return next
    })
  const readSound = (): void => {
    window.api.audioOutputs().then((outputs) => put({ outputs }), () => undefined)
    window.api.audioVolume().then((volume) => put({ volume }), () => undefined)
  }
  useEffect(() => {
    if (!open) return
    readSound()
    window.api.diskSpaces().then((disks) => put({ disks }), () => undefined)
    const note = (progress: InstallProgress): void => put({ toDownload: Object.keys(progress).sort() })
    window.api.getInstallProgress().then(note, () => undefined)
    return window.api.onInstallProgress(note)
  }, [open])
  useEffect(() => {
    if (!open) return
    const read = (): void => {
      const pads = readGamepads()
        .filter((pad): pad is NonNullable<typeof pad> => !!pad)
        .filter((pad, _n, all) => pad.mapping === 'standard' || !all.some((other) => other.mapping === 'standard'))
      const show = (devices: ControllerDevice[]): void =>
        put({ pads: describeControllers(pads, devices).map(({ key, family, name, connection }) => ({ key, family, name, connection })) })
      window.api.listControllers().then(show, () => show([]))
    }
    read()
    if (!near) return
    const timer = setInterval(read, PADS_EVERY_MS)
    return () => clearInterval(timer)
  }, [open, near])
  return { pc, readSound }
}
