// Lit le code de Gamer Room et en sort les textes affichés, pour les autres scripts de ce dossier :
//  - ceux qui passent déjà par la traduction : t('…'), tn(n, '…', '…'), rich('…') ;
//  - ceux qui RESSEMBLENT à un texte affiché et n'y passent pas (oubliés ?).
// Le code est lu comme un arbre (@babel/parser), pas comme du texte : un commentaire ou un nom de classe CSS n'est
// donc jamais pris pour un texte affiché.
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from '@babel/parser'

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
export const LOCALES = join(ROOT, 'src', 'shared', 'i18n', 'locales')

/** Les fonctions de traduction (shared/i18n/i18n.ts, renderer i18n/rich.tsx) et la place de leurs textes. */
const ALL_TRANSLATORS = { t: [0], tn: [1, 2], rich: [0], richn: [1, 2], later: [0] }

/** Les fonctions de traduction que ce fichier importe vraiment (un « later » d'ailleurs n'en est pas une). */
function translatorsOf(ast) {
  const found = {}
  for (const node of ast.program.body) {
    if (node.type !== 'ImportDeclaration' || !/i18n/.test(node.source.value)) continue
    for (const s of node.specifiers) if (Object.hasOwn(ALL_TRANSLATORS, s.imported?.name)) found[s.local.name] = ALL_TRANSLATORS[s.imported.name]
  }
  return found
}

/** Attributs JSX qui ne sont jamais du texte affiché. */
const TECHNICAL_ATTRIBUTES =
  /^(className|id|key|type|role|d|viewBox|fill|stroke|style|href|src|rel|target|name|pad|keyName|keys|autoComplete|transform|points|xmlns|preload|kind|placement|variant|size|mask|filter|clipPath|gradientUnits|gradientTransform|offset|stopColor|cx|cy|x|y|width|height|rx|ry|data-(?!vk-label).*|aria-(?!label$|valuetext$|roledescription$|description$).*|inputMode|spellCheck|decoding|loading|draggable|crossOrigin|textAnchor|dominantBaseline|fontFamily|strokeLinecap|strokeLinejoin|strokeWidth|maskUnits|patternUnits|tone|glyph|icon|form|side|place|layout|motion|look)$/

/** Appels dont les textes ne s'affichent jamais (journal, Windows, recherches dans du texte…). */
const TECHNICAL_CALLS =
  /^(console\.\w+|require|log|warn|note|.*\.(func|struct|alias|proto|pointer|includes|startsWith|endsWith|indexOf|querySelector|querySelectorAll|closest|matches|getElementById|addEventListener|removeEventListener|getAttribute|setProperty|getPropertyValue|createElement|createElementNS|on|once|off|send|invoke|handle|split|replace|replaceAll|localeCompare|append|get|has|load|toLocaleDateString|toLocaleTimeString|toLocaleString|getContext|appendSwitch|classList\.\w+)|(z|koffi)\..*|RegExp|URL|Set|Intl\..*|fetch|matchMedia|CSS\.supports)$/

/** Commentaire qui dit « ce texte n'est pas à traduire » (sur la même ligne, ou celle d'avant). */
export const IGNORE_MARK = 'pas-a-traduire'

/** Est-ce que ça ressemble à une phrase ou un mot écrit pour quelqu'un ? */
export function looksLikeText(value) {
  // (une valeur au milieu d'un gabarit compte comme un chiffre)
  const s = value.replaceAll('{}', '0').trim()
  if (!/\p{L}{2,}/u.test(s)) return false
  if (/^(https?:|file:|[a-z][\w+.-]*:\/\/|#|\.{0,2}\/|[A-Z]:\\|HK(CU|LM)|SOFTWARE\\)/i.test(s)) return false
  if (/[àâäçéèêëîïôöùûüÿœæÀÂÄÇÉÈÊËÎÏÔÖÙÛÜŸŒÆ’…«»]/.test(s)) return true
  if (/^[^\s]+$/.test(s)) return /^[A-Z][a-z]+[.!?…:]?$/.test(s) // un seul mot : seulement « Jouer », « Fermer »…
  if (/[{};=<>|\\$@]|^\w+\(|:\s*\w+;|\d(px|ms|s|vh|vw|%|deg)\b|rgba?\(|--/.test(s)) return false
  if (/^[a-z0-9 ._-]+$/.test(s) && !/\b(le|la|les|de|du|des|un|une|et|en|sur|pour|pas|dans|ton|tes|ce|au|par|jeu|jeux|ou|à|avec|sans|depuis|plus)\b/.test(s)) return false
  return true
}

export function sourceFiles() {
  const files = []
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name)
      if (entry.isDirectory()) walk(path)
      else if (/\.tsx?$/.test(entry.name) && !entry.name.endsWith('.d.ts')) files.push(path)
    }
  }
  walk(join(ROOT, 'src'))
  return files
}

export const parseSource = (code, path) =>
  parse(code, { sourceType: 'module', plugins: ['typescript', ...(path.endsWith('x') ? ['jsx'] : [])] })

/** Parcourt l'arbre : visit(nœud, parents) ; parents[0] = le plus proche. Renvoyer false : ne pas descendre. */
export function walkTree(node, visit, parents = [], field = '') {
  if (!node || typeof node.type !== 'string') return
  if (visit(node, parents, field) === false) return
  const next = [node, ...parents]
  for (const key of Object.keys(node)) {
    if (key === 'loc' || key === 'leadingComments' || key === 'trailingComments' || key === 'innerComments' || key === 'extra') continue
    const child = node[key]
    if (Array.isArray(child)) for (const c of child) walkTree(c, visit, next, key)
    else if (child && typeof child === 'object') walkTree(child, visit, next, key)
  }
}

export const calleeName = (node, code) => code.slice(node.callee.start, node.callee.end).replace(/\s+/g, '').replaceAll('?.', '.')

/** Le texte d'un gabarit `…${x}…`, avec {} à la place des valeurs. */
export const templateText = (node) => node.quasis.map((q) => q.value.cooked).join('{}')

/** Le texte JSX tel que React l'affiche (les retours à la ligne du code ne comptent pas). */
export function jsxText(raw) {
  const lines = raw.split(/\r?\n/)
  return lines
    .map((line, i) => {
      let s = line.replace(/\t/g, ' ')
      if (i > 0) s = s.replace(/^ +/, '')
      if (i < lines.length - 1) s = s.replace(/ +$/, '')
      return s
    })
    .filter(Boolean)
    .join(' ')
}

/** Une chaîne de texte constante : 'x', `x` ou 'x' + 'y' (coupée sur plusieurs lignes). Sinon null. */
export function constantText(node) {
  if (!node) return null
  if (node.type === 'StringLiteral') return node.value
  if (node.type === 'TemplateLiteral' && node.expressions.length === 0) return node.quasis[0].value.cooked
  if (node.type === 'BinaryExpression' && node.operator === '+') {
    const left = constantText(node.left)
    const right = constantText(node.right)
    return left !== null && right !== null ? left + right : null
  }
  return null
}

/**
 * Tous les textes d'un fichier : { translated: [{ key, line, plural }], missed: [{ text, line, kind }], broken: [...] }.
 * `key` : le texte français ; pour un pluriel, « singulier || pluriel ».
 */
export function textsOf(path) {
  const code = readFileSync(path, 'utf8')
  const ast = parseSource(code, path)
  const TRANSLATORS = translatorsOf(ast)
  const lines = code.split('\n')
  const ignored = (line) => !!lines[line - 1]?.includes(IGNORE_MARK) || !!lines[line - 2]?.trim().match(new RegExp(`^(//|/\\*|\\{/\\*).*${IGNORE_MARK}`))
  const wholeFileIgnored = lines.slice(0, 40).some((l) => l.includes(`${IGNORE_MARK}: tout le fichier`))
  const file = relative(ROOT, path).replaceAll('\\', '/')
  const translated = []
  const missed = []
  const broken = []
  /** Appels dont le texte est calculé : t(nom). Le texte doit être écrit ailleurs, dans un later('…'). */
  const computed = []

  // 1. Les textes traduits : TOUS les appels du fichier, où qu'ils soient (même dans un setAttribute(…) ou un style)
  walkTree(ast.program, (node) => {
    if (node.type !== 'CallExpression') return true
    const name = calleeName(node, code)
    if (!Object.hasOwn(TRANSLATORS, name)) return true
    const line = node.loc.start.line
    if (TRANSLATORS[name].length > 1) {
      const texts = TRANSLATORS[name].map((i) => constantText(node.arguments[i]))
      if (texts.every((text) => text !== null)) translated.push({ key: texts.join(' || '), line, file, plural: true })
      else broken.push({ file, line, text: code.slice(node.start, node.end).slice(0, 120) })
      return true
    }
    // (t(muet ? 'Coupé' : 'Son') : les deux textes comptent)
    const branches = (arg) =>
      arg?.type === 'ConditionalExpression'
        ? [...branches(arg.consequent), ...branches(arg.alternate)]
        : arg?.type === 'LogicalExpression'
          ? [...branches(arg.left), ...branches(arg.right)]
          : [arg]
    for (const branch of branches(node.arguments[0])) {
      const text = constantText(branch)
      if (text !== null) translated.push({ key: text, line, file, plural: false })
      else computed.push({ file, line, text: code.slice(node.start, node.end).slice(0, 120) })
    }
    return true
  })

  // 2. Les textes oubliés : tout ce qui ressemble à un texte affiché, hors de ces appels
  walkTree(ast.program, (node, parents, field) => {
    if (/^TS(?!AsExpression|NonNull|Satisfies)/.test(node.type)) return false
    if (/^(Import|ExportAll)/.test(node.type)) return false

    if (node.type === 'CallExpression' || node.type === 'NewExpression') {
      const name = calleeName(node, code)
      if (Object.hasOwn(TRANSLATORS, name)) {
        node.arguments.forEach((arg, i) => {
          if (!TRANSLATORS[name].includes(i)) walkTree(arg, inner, [node, ...parents], 'arguments')
        })
        return false
      }
      if (TECHNICAL_CALLS.test(name)) {
        // (les fonctions données à l'appel peuvent, elles, afficher des textes)
        for (const arg of node.arguments) if (/Function|Arrow/.test(arg.type)) walkTree(arg, inner, [node, ...parents], 'arguments')
        walkTree(node.callee, inner, [node, ...parents], 'callee')
        return false
      }
    }
    return inner(node, parents, field)
  })

  function inner(node, parents, field) {
    if (/^TS(?!AsExpression|NonNull|Satisfies)/.test(node.type)) return false
    const parent = parents[0]
    const line = node.loc?.start.line
    if (node.type === 'CallExpression' || node.type === 'NewExpression') {
      const name = calleeName(node, code)
      if (Object.hasOwn(TRANSLATORS, name) || TECHNICAL_CALLS.test(name)) {
        reenter(node, parents, field)
        return false
      }
    }
    if (node.type === 'JSXAttribute') {
      const attribute = code.slice(node.name.start, node.name.end)
      if (TECHNICAL_ATTRIBUTES.test(attribute)) {
        // (le contenu d'un attribut technique peut contenir du JSX : icon={<X label="…" />})
        if (node.value?.type === 'JSXExpressionContainer' && /JSX/.test(node.value.expression.type)) return true
        return false
      }
    }
    if (node.type === 'JSXText') {
      const text = jsxText(node.value)
      if (/\p{L}/u.test(text) && !ignored(line) && !wholeFileIgnored) missed.push({ file, line, text: text.trim(), kind: 'jsx', node, parents })
      return false
    }
    if (node.type === 'StringLiteral' || node.type === 'TemplateLiteral') {
      const text = node.type === 'StringLiteral' ? node.value : templateText(node)
      const skip =
        (parent?.type === 'BinaryExpression' && /^[!=]==?$/.test(parent.operator)) ||
        parent?.type === 'SwitchCase' ||
        ((parent?.type === 'ObjectProperty' || parent?.type === 'ClassProperty') && field === 'key') ||
        (parent?.type === 'MemberExpression' && field === 'property') ||
        parent?.type === 'TaggedTemplateExpression'
      if (!skip && looksLikeText(text) && !ignored(line) && !wholeFileIgnored)
        missed.push({ file, line, text, kind: node.type === 'StringLiteral' ? 'str' : 'tpl', node, parents, field })
      return node.type === 'TemplateLiteral'
    }
    return true
  }

  function reenter(node, parents) {
    const name = calleeName(node, code)
    if (Object.hasOwn(TRANSLATORS, name)) {
      node.arguments.forEach((arg, i) => {
        if (!TRANSLATORS[name].includes(i)) walkTree(arg, inner, [node, ...parents], 'arguments')
      })
      return
    }
    for (const arg of node.arguments) if (/Function|Arrow|JSX/.test(arg.type)) walkTree(arg, inner, [node, ...parents], 'arguments')
    walkTree(node.callee, inner, [node, ...parents], 'callee')
  }

  return { file, code, ast, translated, missed, broken, computed }
}
