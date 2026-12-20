// Quelles pages de la documentation relire pour cette modification ?
//
// Utilisé par la GitHub Action .github/workflows/docs-check.yml sur chaque Pull Request (et utilisable à la main) :
//   node scripts/docs-check.mjs <fichier modifié> <fichier modifié> …
//
// Chaque page de docs/ cite, dans sa liste « **Fichiers :** », les fichiers du code qu'elle explique (liens vers
// ../../src/… ou ../../server/…). Pour chaque fichier de
// src/ ou server/ modifié, on liste les pages qui le citent. On écrit un petit message en Markdown (vide s'il n'y a rien à dire) :
//  - les pages à relire (✅ si elles sont déjà modifiées dans la même PR) ;
//  - les fichiers modifiés qu'aucune page ne cite (partie pas encore documentée).
// C'est seulement un rappel : il ne bloque jamais la PR.

import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, normalize, relative, sep } from 'node:path'

const DOCS = 'docs'

/** Tous les fichiers .md de docs/ (sans le dossier .vitepress). */
function markdownFiles(folder) {
  const files = []
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name)
    if (entry.isDirectory() && !entry.name.startsWith('.')) files.push(...markdownFiles(path))
    else if (entry.name.endsWith('.md')) files.push(path)
  }
  return files
}

/** Chemin avec des / (comme Git), quel que soit le système. */
const slash = (path) => path.split(sep).join('/')

/**
 * Fichiers du code qu'une page explique : les liens vers src/… ou server/… de sa liste « **Fichiers :** » (jusqu'à la première
 * ligne vide), ramenés à un chemin depuis la racine. Les autres liens de la page (un renvoi en passant, le glossaire…)
 * ne comptent pas : sinon presque chaque PR ferait relire le glossaire.
 */
function citedFiles(page) {
  const block = /\*\*Fichiers :\*\*([\s\S]*?)(?:\r?\n\s*\r?\n|$)/.exec(readFileSync(page, 'utf8'))
  const cited = new Set()
  if (!block) return cited
  for (const match of block[1].matchAll(/\]\(((?:\.\.\/)+(?:src|server)\/[^)#\s]+)/g)) {
    cited.add(slash(normalize(relative('.', join(dirname(page), match[1])))))
  }
  return cited
}

const changed = process.argv.slice(2).map(slash)
const changedCode = changed.filter((f) => f.startsWith('src/') || f.startsWith('server/'))
if (changedCode.length === 0) process.exit(0) // pas de code modifié : rien à dire

const pages = markdownFiles(DOCS).map((page) => ({ page: slash(page), cited: citedFiles(page) }))

/** Page → fichiers modifiés qu'elle explique. */
const toReview = new Map()
const undocumented = []
for (const file of changedCode) {
  const citing = pages.filter((p) => p.cited.has(file))
  if (citing.length === 0) undocumented.push(file)
  for (const { page } of citing) toReview.set(page, [...(toReview.get(page) ?? []), file])
}

const lines = ['### 📚 Documentation à vérifier', '']
if (toReview.size > 0) {
  lines.push('Cette PR modifie du code expliqué dans ces pages. Sont-elles toujours justes ?', '')
  for (const [page, files] of toReview) {
    const done = changed.includes(page) ? '✅ ' : ''
    lines.push(`- ${done}\`${page}\` ← ${files.map((f) => `\`${f.replace(/^src\//, '')}\``).join(', ')}`)
  }
  lines.push('')
}
if (undocumented.length > 0) {
  lines.push("Fichiers modifiés qu'aucune page ne cite encore (à ajouter dans la liste **Fichiers** d'une page ?) :", '')
  for (const file of undocumented) lines.push(`- \`${file}\``)
  lines.push('')
}
lines.push('<sub>Simple rappel automatique (scripts/docs-check.mjs) : il ne bloque jamais la PR. ✅ = page déjà modifiée dans cette PR.</sub>')
console.log(lines.join('\n'))
