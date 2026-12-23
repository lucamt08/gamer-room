// Le matériel de ce PC, pour la page « Ton PC » du premier démarrage (renderer firstRun/PcStep.tsx) : l'écran, la
// carte graphique, le processeur et la mémoire, et si le PC est sur batterie. Tout vient d'Electron et de Node
// (rien à lancer : pas de PowerShell, rien qui bloque le processus principal). Le son et la manette sont lus par
// l'interface elle-même (window.api.audioOutputs, readGamepads).
import { app, powerMonitor, screen } from 'electron'
import { cpus, totalmem } from 'node:os'
import type { PcHardware } from '@shared/types'
import { t } from '@shared/i18n'
import { getHub } from './hub'

/** Le pilote « Microsoft Basic Render » (pas une vraie carte graphique) : numéro de fabricant 0x1414. */
const MICROSOFT_VENDOR = 0x1414

interface GpuDevice {
  active?: boolean
  vendorId?: number
  deviceId?: number
  deviceString?: string
}

/** « ANGLE (NVIDIA, NVIDIA GeForce RTX 3070 (0x00002484) Direct3D11 vs_5_0 ps_5_0, D3D11) » → le nom de la carte. */
function nameFromRenderer(renderer: string | undefined): string {
  const inside = renderer?.match(/^ANGLE \([^,]*,\s*(.+?)\s*(\(0x[0-9a-f]+\))?\s*Direct3D/i)?.[1]
  return inside?.trim() ?? ''
}

async function readGpu(): Promise<PcHardware['gpu']> {
  try {
    const info = (await app.getGPUInfo('complete')) as {
      gpuDevice?: GpuDevice[]
      auxAttributes?: { glRenderer?: string }
    }
    // (une même carte peut être listée deux fois : on ne la compte qu'une fois)
    const seen = new Set<string>()
    const devices = (info.gpuDevice ?? []).filter((d) => {
      const id = `${d.vendorId}:${d.deviceId}`
      if (d.vendorId === MICROSOFT_VENDOR || !d.deviceId || seen.has(id)) return false
      seen.add(id)
      return true
    })
    // (la carte utilisée par Gamer Room : la plus puissante, voir force_high_performance_gpu dans index.ts)
    const active = devices.find((d) => d.active) ?? devices[0]
    const name = active?.deviceString?.trim() || nameFromRenderer(info.auxAttributes?.glRenderer)
    return name ? { name, count: Math.max(1, devices.length) } : null
  } catch {
    return null
  }
}

/** Le nom du processeur sans ses espaces en trop (« AMD Ryzen 7 5800X 8-Core Processor »). */
function cpuName(): string {
  return (cpus()[0]?.model ?? '').replace(/\s+/g, ' ').trim()
}

export async function getPcHardware(): Promise<PcHardware> {
  // L'écran où est le hub (sinon l'écran principal), en vrais pixels
  const hub = getHub()
  const display = hub && !hub.isDestroyed() ? screen.getDisplayMatching(hub.getBounds()) : screen.getPrimaryDisplay()
  return {
    screen: {
      label: display.label || t('Écran'),
      width: Math.round(display.size.width * display.scaleFactor),
      height: Math.round(display.size.height * display.scaleFactor),
      hz: Math.round(display.displayFrequency || 60)
    },
    gpu: await readGpu(),
    cpu: cpuName(),
    // (Windows en garde un peu pour lui et la puce graphique du processeur : 31,2 Go vus pour 32 Go dans le PC)
    memoryGb: Math.ceil(totalmem() / 1024 ** 3),
    onBattery: powerMonitor.isOnBatteryPower()
  }
}
