// « Comment ça marche ? » (Paramètres › Sauvegardes, SavesSettings.tsx) : les copies des sauvegardes expliquées en deux
// pages courtes, chacune avec un petit dessin, l'une sous l'autre.

import type { ReactNode } from 'react'
import { t, tn } from '@shared/i18n'
import { rich } from '../../i18n/rich'

interface HelpPage {
  id: string
  title: string
  lines: ReactNode[]
  art: ReactNode
}

/** Le mot important d'une ligne. */
const b = (children: ReactNode): ReactNode => <b>{children}</b>

/** Les pages ; `kept` : copies gardées par jeu (Paramètres › Sauvegardes). */
function pages(kept: number): HelpPage[] {
  return [
    {
      id: 'copies',
      title: t('Une copie de tes sauvegardes, au cas où'),
      lines: [
        <>{rich('Gamer Room copie <b>toutes</b> les sauvegardes du jeu d’un coup, dans tes Documents.', { b })}</>,
        <>{rich('Il le fait <b>à la fin de chaque partie</b>, seulement si elles ont changé.', { b })}</>,
        <>{tn(kept, 'Il garde la dernière copie de chaque jeu, même si tu désinstalles le jeu.', 'Il garde les {n} dernières copies de chaque jeu, même si tu désinstalles le jeu.')}</>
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
        </svg>
      )
    },
    {
      id: 'safe',
      title: t('Ta partie ne risque rien'),
      lines: [
        <>{rich('Gamer Room <b>lit</b> les fichiers du jeu pour les copier : il n’y écrit, ne remplace et n’efface jamais rien.', { b })}</>,
        <>{rich('Il ne touche pas non plus au <b>Cloud</b> de Steam, d’Epic… : tes copies restent sur ce PC.', { b })}</>,
        <>{t('Si OneDrive garde tes Documents, les copies sont aussi gardées en ligne.')}</>
      ],
      art: (
        <svg viewBox="0 0 320 220">
          <g fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinejoin="round">
            <rect x={20} y={70} width={90} height={64} rx={9} />
            <rect x={210} y={70} width={90} height={64} rx={9} stroke="var(--accent)" />
          </g>
          <path d="M126 102h70m-10-10 10 10-10 10" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
          <g transform="translate(140 150)">
            <path d="M20 4l14 6v11c0 9-6 16-14 19-8-3-14-10-14-19V10z" fill="var(--bg)" stroke="var(--accent)" strokeWidth={2.4} strokeLinejoin="round" />
            <path d="M13 21l5 5 9-10" fill="none" stroke="var(--accent)" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
          </g>
          <text x={65} y={56} textAnchor="middle" fill="currentColor" fontSize={15} opacity={0.7}>
            {t('le jeu')}
          </text>
          <text x={255} y={56} textAnchor="middle" fill="var(--accent)" fontSize={15}>
            {t('la copie')}
          </text>
        </svg>
      )
    }
  ]
}

export default function SavesHelp({ kept }: { kept: number }) {
  return (
    <div className="saves-help">
      {pages(kept).map((page) => (
        <section key={page.id} className="saves-help-page">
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
      ))}
    </div>
  )
}
