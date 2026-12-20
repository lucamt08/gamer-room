// « Comment ça marche ? » : les sauvegardes expliquées en 4 pages courtes, chacune avec un petit dessin (textes de la
// maquette maquettes/sauvegardes). Montrée par onglets dans l'avant-lancement (Y / touche E sur les points,
// SaveDialogs.tsx), et toutes à la suite dans Paramètres › Sauvegardes (SavesSettings.tsx).

import type { ReactNode } from 'react'

export type HelpTab = 'points' | 'restore' | 'cloud' | 'players'

export const HELP_TABS: { id: HelpTab; label: string }[] = [
  { id: 'points', label: 'Les points' },
  { id: 'restore', label: 'Revenir en arrière' },
  { id: 'cloud', label: 'Le Cloud' },
  { id: 'players', label: 'Les joueurs' }
]

interface HelpPage {
  title: string
  lines: ReactNode[]
  art: ReactNode
}

/** Les pages ; `kept` : points gardés par jeu (Paramètres › Sauvegardes). */
function pages(kept: number): Record<HelpTab, HelpPage> {
  return {
    points: {
      title: 'Un point = toute ta partie, à un moment',
      lines: [
        <>
          Gamer Room copie <b>toutes</b> les sauvegardes du jeu d’un coup, dans tes Documents.
        </>,
        <>
          Il en fait un <b>à la fin de chaque partie</b>, seulement si elle a changé. Et quand tu veux.
        </>,
        <>
          Il garde les {kept} derniers. Ceux que tu <b>épingles</b> ne sont jamais effacés, même si tu désinstalles le jeu.
        </>
      ],
      art: (
        <svg viewBox="0 0 320 220">
          <g fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinejoin="round">
            <rect x={40} y={56} width={120} height={84} rx={10} />
            <rect x={56} y={40} width={120} height={84} rx={10} opacity={0.55} />
            <rect x={72} y={24} width={120} height={84} rx={10} opacity={0.3} />
          </g>
          <g fill="none" stroke="var(--accent)" strokeWidth={2.4} strokeLinecap="round">
            <path d="M70 120l22-26 18 18 14-14 26 22" />
            <circle cx={74} cy={80} r={7} />
          </g>
          <g fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" opacity={0.5}>
            <path d="M214 92h70M214 116h52M214 140h62" />
          </g>
          <path d="M232 60l-6-6h-7l3 9-5 4h20l-5-4 3-9h-7z" fill="var(--accent)" />
        </svg>
      )
    },
    restore: {
      title: 'Revenir en arrière, sans risque',
      lines: [
        <>
          <b>1.</b> Ta partie actuelle est d’abord mise de côté : le point « Avant le retour », gardé 30 jours.
        </>,
        <>
          <b>2.</b> Le dossier du jeu redevient <b>exactement</b> comme au moment du point.
        </>,
        <>
          <b>3.</b> Gamer Room vérifie chaque fichier. Au moindre souci, il remet ta partie d’avant.
        </>,
        <>Jamais pendant que le jeu tourne.</>
      ],
      art: (
        <svg viewBox="0 0 320 220">
          <g fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinejoin="round">
            <rect x={20} y={70} width={90} height={64} rx={9} />
            <rect x={210} y={70} width={90} height={64} rx={9} stroke="var(--accent)" />
          </g>
          <path d="M126 102h70m-10-10 10 10-10 10" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
          <path d="M65 150v26h190v-26" fill="none" stroke="currentColor" strokeWidth={2.4} strokeDasharray="2 7" strokeLinecap="round" opacity={0.6} />
          <g transform="translate(140 158)">
            <path d="M20 4l14 6v11c0 9-6 16-14 19-8-3-14-10-14-19V10z" fill="var(--bg)" stroke="var(--accent)" strokeWidth={2.4} strokeLinejoin="round" />
            <path d="M13 21l5 5 9-10" fill="none" stroke="var(--accent)" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
          </g>
          <text x={65} y={56} textAnchor="middle" fill="currentColor" fontSize={15} opacity={0.7}>
            maintenant
          </text>
          <text x={255} y={56} textAnchor="middle" fill="var(--accent)" fontSize={15}>
            le point
          </text>
        </svg>
      )
    },
    cloud: {
      title: 'Gamer Room et le Cloud',
      lines: [
        <>
          Steam (comme Epic…) garde aussi ta partie <b>sur Internet</b>, pour la retrouver sur un autre PC.
        </>,
        <>
          Gamer Room <b>ne touche jamais au Cloud</b> : ses points restent sur ce PC.
        </>,
        <>
          Après un retour en arrière, Steam peut demander quelle version garder : choisis <b>« ce PC »</b>. Au lancement,
          Gamer Room vérifie que c’est bien ton point qui est chargé ; sinon il arrête le jeu, et rien n’est perdu.
        </>,
        <>Un jeu qui remet toujours la partie du Cloud ? Coupe son Cloud dans Steam : Propriétés › Général.</>
      ],
      art: (
        <svg viewBox="0 0 320 220">
          <g fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round">
            <rect x={24} y={90} width={104} height={70} rx={9} />
            <path d="M60 178h32M76 160v18" />
            <path d="M214 128h62a24 24 0 0 0 2-48 36 36 0 0 0-68 10 19 19 0 0 0 4 38z" />
          </g>
          <path
            d="M140 104h56m-10-9 10 9-10 9M196 136h-56m10 9-10-9 10-9"
            fill="none"
            stroke="var(--muted)"
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x={44} y={104} width={64} height={40} rx={6} fill="none" stroke="var(--accent)" strokeWidth={2.4} />
          <text x={76} y={78} textAnchor="middle" fill="var(--accent)" fontSize={15}>
            les points
          </text>
          <text x={246} y={34} textAnchor="middle" fill="currentColor" fontSize={15} opacity={0.7}>
            le Cloud
          </text>
        </svg>
      )
    },
    players: {
      title: 'Chaque joueur a ses parties',
      lines: [
        <>
          Le jeu ne lit qu’une partie à la fois. Avant de lancer, Gamer Room <b>range</b> celle du dernier joueur et{' '}
          <b>met la tienne</b> en place.
        </>,
        <>Les réglages du jeu (image, touches) restent les mêmes pour tous.</>,
        <>
          Le Cloud et les succès Steam sont ceux du <b>compte Steam</b> : ils suivent le dernier qui a joué.
        </>,
        <>Lancé sans Gamer Room, le jeu prend la partie du dernier joueur.</>
      ],
      art: (
        <svg viewBox="0 0 320 220">
          <g fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round">
            <rect x={110} y={24} width={100} height={64} rx={9} stroke="var(--accent)" />
            <rect x={20} y={140} width={80} height={54} rx={8} />
            <rect x={120} y={140} width={80} height={54} rx={8} opacity={0.55} />
            <rect x={220} y={140} width={80} height={54} rx={8} opacity={0.55} />
            <path d="M60 136v-18c0-8 6-14 14-14h36" stroke="var(--accent)" />
            <path d="M102 98l8 6-8 6" stroke="var(--accent)" />
          </g>
          <text x={160} y={62} textAnchor="middle" fill="var(--accent)" fontSize={15}>
            dans le jeu
          </text>
          <g fill="currentColor" stroke="none">
            <circle cx={60} cy={167} r={11} />
            <circle cx={160} cy={167} r={11} opacity={0.55} />
            <circle cx={260} cy={167} r={11} opacity={0.55} />
          </g>
        </svg>
      )
    }
  }
}

/** Une page de l'aide (ou toutes à la suite : `tab` absent). */
export default function SavesHelp({ tab, kept }: { tab?: HelpTab; kept: number }) {
  const all = pages(kept)
  const shown = tab ? [tab] : HELP_TABS.map((t) => t.id)
  return (
    <div className={`saves-help${tab ? '' : ' is-all'}`}>
      {shown.map((id) => {
        const page = all[id]
        return (
          <section key={id} className="saves-help-page">
            <div className="saves-help-art" aria-hidden="true">
              {page.art}
            </div>
            <div className="saves-help-text">
              <h3>{page.title}</h3>
              <ul>
                {page.lines.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </div>
          </section>
        )
      })}
    </div>
  )
}
