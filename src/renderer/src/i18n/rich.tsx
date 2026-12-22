// Une phrase traduite qui contient autre chose que du texte : du gras, une touche, un lien, un prénom en couleur…
// La phrase reste ENTIÈRE (jamais coupée en morceaux) : chaque langue place ces éléments où il faut.
//
//   rich('Appuie sur {touche} pour <b>lancer le jeu</b>.', {
//     touche: <ControlKey pad="face-down" keyName={t('Entrée')} />,
//     b: (children) => <strong>{children}</strong>
//   })
import { Fragment, type ReactNode } from 'react'
import { t, tn } from '@shared/i18n'

type RichPart = ReactNode | ((children: ReactNode) => ReactNode)
type RichParts = Record<string, RichPart>

const TOKEN = /\{(\w+)\}|<(\w+)>([\s\S]*?)<\/\2>/g

/** Remplace {nom} et <nom>…</nom> par leurs éléments, dans l'ordre choisi par la langue. */
function assemble(sentence: string, parts: RichParts): ReactNode {
  const out: ReactNode[] = []
  let last = 0
  for (const match of sentence.matchAll(TOKEN)) {
    const [whole, value, tag, inside] = match
    if (match.index > last) out.push(sentence.slice(last, match.index))
    const part = parts[value ?? tag]
    if (value) out.push(typeof part === 'function' ? part(null) : (part ?? whole))
    else out.push(typeof part === 'function' ? part(assemble(inside, parts)) : assemble(inside, parts))
    last = match.index + whole.length
  }
  if (last < sentence.length) out.push(sentence.slice(last))
  return out.map((piece, index) => <Fragment key={index}>{piece}</Fragment>)
}

/** Une phrase traduite avec des éléments dedans. */
export const rich = (french: string, parts: RichParts): ReactNode => assemble(t(french), parts)

/** La même chose avec un pluriel ({n} = le nombre). */
export const richn = (count: number, one: string, many: string, parts: RichParts): ReactNode => assemble(tn(count, one, many), parts)
