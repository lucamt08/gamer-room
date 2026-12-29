// La ligne « CE PC » du menu sous le hub (le joueur l'ajoute s'il veut) : trois chiffres, la place libre, le volume et les
// manettes. Celui qu'on vise est dit en une phrase dessous.
import { useState, type ReactElement } from 'react'
import { formatPercent, listText, t } from '@shared/i18n'
import { formatSize } from '@shared/playtime'
import { openPage } from '../panels/openPage'
import { Choice, Says, Underlined } from './Choice'
import { useMenuContent } from './menuContent'
import { lineSize } from './motion'
import { usePcData } from './usePcData'

interface Thing {
  k: 'disk' | 'sound' | 'pads'
  figure: string
  unit?: string
  name: string
  about: string
  verb: string
  go: () => void
}

export default function PcRow(): ReactElement {
  const { open, games, actions } = useMenuContent()
  const pc = usePcData(open)
  const [aimed, setAimed] = useState<Thing['k']>('disk')
  // (des jeux sur plusieurs disques : celui où il reste le plus de place, et son nom est dit)
  const disk = pc.disks.length > 0 ? pc.disks.reduce((best, one) => (one.freeBytes > best.freeBytes ? one : best)) : null
  const [free = '…', unit] = disk ? formatSize(disk.freeBytes).split(' ') : []
  const output = pc.outputs.find((one) => one.isDefault)
  const pad = pc.pads[0]
  const heaviest = games
    .filter((game) => game.installed !== false && game.sizeBytes)
    .sort((a, b) => b.sizeBytes! - a.sizeBytes!)
    .slice(0, 2)
    .map((game) => t('{jeu} ({taille})', { jeu: game.name, taille: formatSize(game.sizeBytes) }))
  const things: Thing[] = [
    {
      k: 'disk',
      figure: free,
      unit,
      name: disk && pc.disks.length > 1 ? t('Place libre sur {disque}', { disque: disk.root.slice(0, 2) }) : t('Place libre'),
      about: heaviest.length > 0 ? t('Tes jeux les plus lourds : {jeux}.', { jeux: listText(heaviest) }) : t('La place qu’il reste pour tes jeux.'),
      verb: t('Gérer mes jeux'),
      go: () => actions.current.openManage()
    },
    {
      k: 'sound',
      figure: pc.volume ? formatPercent(pc.volume.muted ? 0 : pc.volume.level) : '…',
      name: t('Volume'),
      about: output ? t('Le son sort par : {sortie}. Ici, tu changes de casque ou d’enceintes.', { sortie: output.name }) : t('Volume, casque, enceintes.'),
      verb: t('Ouvrir le son'),
      go: () => openPage('volume')
    },
    {
      k: 'pads',
      figure: String(pc.pads.length),
      name: pc.pads.length > 1 ? t('Manettes') : t('Manette'),
      about: pad ? [pad.name, pad.connection].filter(Boolean).join(', ') : t('Aucune manette branchée pour l’instant.'),
      verb: t('Régler mes manettes'),
      go: () => actions.current.openControllers()
    }
  ]
  return (
    <div className={`hm-figures${lineSize()}`}>
      <div className="hm-figures-in">
        {things.map((thing, i) => (
          <Choice key={thing.k} k={thing.k} verb={thing.verb} first={i === 0} onPress={thing.go} onAim={() => setAimed(thing.k)} className={thing.k === aimed ? 'is-told' : ''}>
            <span className="hm-figure">
              {thing.figure}
              {thing.unit && <small>{thing.unit}</small>}
            </span>
            <span className="hm-under">
              <Underlined>{thing.name}</Underlined>
            </span>
          </Choice>
        ))}
      </div>
      <Says id={aimed}>{things.find((thing) => thing.k === aimed)?.about}</Says>
    </div>
  )
}
