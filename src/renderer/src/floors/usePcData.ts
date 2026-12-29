// Ce PC, pour sa ligne du menu sous le hub (PcRow.tsx) : la place sur les disques, les manettes branchées et les sorties du
// son. Relu à chaque ouverture du menu (on a pu brancher un casque), les manettes un peu plus souvent.
import { useEffect, useState } from 'react'
import type { AudioDevice, AudioVolume, ControllerDevice, DiskSpace } from '@shared/types'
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
}

let last: PcData = { disks: [], pads: [], outputs: [], volume: null }
const PADS_EVERY_MS = 3000

export function usePcData(open: boolean): PcData {
  const [pc, setPc] = useState(last)
  const put = (patch: Partial<PcData>): void =>
    setPc((now) => {
      const next = { ...now, ...patch }
      // (rien de neuf : la ligne n'est pas redessinée)
      if (JSON.stringify(next) === JSON.stringify(now)) return now
      last = next
      return next
    })
  useEffect(() => {
    if (!open) return
    window.api.audioOutputs().then((outputs) => put({ outputs }), () => undefined)
    window.api.audioVolume().then((volume) => put({ volume }), () => undefined)
    window.api.diskSpaces().then((disks) => put({ disks }), () => undefined)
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
    const timer = setInterval(read, PADS_EVERY_MS)
    return () => clearInterval(timer)
  }, [open])
  return pc
}
