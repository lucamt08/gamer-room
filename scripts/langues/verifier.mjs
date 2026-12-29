// Vérifie que TOUT est traduit :  npm run langues
//
//  1. Aucun texte affiché oublié dans le code (écrit en français sans passer par t('…'), tn, rich, later).
//  2. Chaque langue a tous les textes, avec les mêmes {valeurs} et les mêmes <b>balises</b>, et toutes les formes de
//     ses pluriels (le russe en a 4).
//  3. Pas de vieux texte qui ne sert plus dans les langues.
//  4. Les messages du serveur des comptes sont tous connus de l'appli.
//
//  npm run langues -- --liste            tous les textes à traduire, avec leur fichier
//  npm run langues -- --manquants de     ce qui manque dans une langue, prêt à traduire
//  npm run langues -- --ranger           remet les fichiers de langues dans l'ordre du code, sans les vieux textes
//
// Un texte qui ne doit PAS être traduit (nom technique…) : le commentaire « pas-a-traduire » sur sa ligne ou juste
// au-dessus (« pas-a-traduire: tout le fichier » en haut d'un fichier).
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { calleeName, IGNORE_MARK, jsxText, LOCALES, parseSource, ROOT, sourceFiles, templateText, textsOf, walkTree } from './lire.mjs'

const args = process.argv.slice(2)
const problems = []

// ---------- Les textes du code ----------
const texts = new Map() // clé → { key, plural, places: ['src/…:12'] }
for (const path of sourceFiles()) {
  const { translated, broken } = textsOf(path)
  for (const { key, plural, file, line } of translated) {
    const entry = texts.get(key) ?? texts.set(key, { key, plural, places: [] }).get(key)
    entry.places.push(`${file}:${line}`)
  }
  for (const b of broken) if (!b.file.includes('/i18n/')) problems.push(`${b.file}:${b.line}  pluriel illisible (écrire les deux textes en entier) : ${b.text}`)
}

if (args[0] === '--liste') {
  for (const { key, places } of texts.values()) console.log(`${places[0]}\t${key.replaceAll('\n', '\\n')}`)
  process.exit(0)
}

// ---------- 1. Les textes oubliés dans le code ----------
// Un mot compte comme « du texte affiché » s'il est déjà dans un texte traduit : le vocabulaire de l'appli elle-même.
const wordsOf = (s) => s.toLowerCase().match(/[a-zà-ÿœ]{2,}/g) ?? []
const vocabulary = new Set([...texts.keys()].flatMap(wordsOf))
// Des mots de l'appli qui sont aussi des mots techniques (noms de marques, d'actions, d'attributs) : pas une preuve
const TECHNICAL_WORDS = new Set(
  'app web site bluetooth usb menu page pages volume stats pop rock rap menu clip clips image menu pause style version code tab esc mode place palette son launcher apple music spotify steam epic gog riot battle net xbox windows discord deezer instant gaming youtube google store microsoft online client games game room gamer premium playlist album albums playlists hub npub ctrl alt maj api flawless widescreen dll exe lnk url http https ludusavi pcgamingwiki wikidata unity unreal godot index action actions date format description support documents type kinguin eneba dlcompare share play tidal amazon'.split(' ')
)
const isWord = (w) => vocabulary.has(w) && !TECHNICAL_WORDS.has(w)

/** Les endroits où un texte s'affiche à coup sûr : le moindre mot y compte. */
const SHOWN_NAMES =
  /^(label|labels|hint|title|subtitle|sub|text|message|placeholder|alt|detail|details|value|effect|badge|note|name|heading|caption|description|empty|error|tooltip|summary|blurb|line|lines|aria-label|aria-valuetext|aria-description|aria-roledescription|data-vk-label)$/i
const TECHNICAL_ATTRIBUTES =
  /^(className|id|key|type|role|d|viewBox|fill|stroke\w*|style|href|src|rel|target|pad|keyName|autoComplete|kind|placement|variant|icon|glyph|transform|size|mask|filter|inputMode|preload|points|xmlns|partition|allow|useragent|data-(?!vk-label).*|aria-(?!label$|valuetext$|roledescription$|description$).*)$/
const TECHNICAL_CALLS =
  /^(console\.\w+|require|log|warn|note|debug|RegExp|URL|fetch|matchMedia|execFile\w*|spawn\w*|exec\w*|join|resolve|.*\.(func|struct|includes|startsWith|endsWith|indexOf|split|test|match|querySelector|querySelectorAll|matches|closest|getElementById|addEventListener|removeEventListener|classList\.\w+|setAttribute|getAttribute|setProperty|getPropertyValue|send|invoke|handle|on|once|off|get|set|has|append|getContext|appendSwitch|executeJavaScript|createHash|setPath|getPath))$/
/** Dans le journal (console, `log`) : jamais affiché. */
const LOG_START = /^\s*\[[^\]]{2,40}\]/

const FRENCH =
  /[àâäçéèêëîïôöùûüœÀÂÇÉÈÊÎÔÙÛŒ’«»…]|\b(le|la|les|de|du|des|un|une|et|en|sur|pour|pas|dans|ton|tes|ta|ce|cette|au|aux|par|ou|avec|sans|depuis|plus|est|sont|qui|que|tu|il|elle|on|jeu|jeux|mon|mes|ma)\b/i

function isForgotten(text, shown) {
  const s = text.replaceAll('{}', ' ').trim()
  if (!/\p{L}{2,}/u.test(s) || LOG_START.test(s)) return false
  if (/^([a-z][\w+.-]*:|#|\.{0,2}\/|[A-Z]:\\|\\\\|--|@|HK(CU|LM)|SOFTWARE\\)/i.test(s) && !/\s/.test(s)) return false
  if (/<!doctype|#version|#define|gl_FragCoord|^\d+ \{?\}?\s*px |\bpx '/.test(s)) return false // (dessins de la carte graphique, polices)
  const words = wordsOf(s)
  // À un endroit affiché : n'importe quel mot de l'appli, même seul (« heures », « min »…)
  if (shown) return words.some(isWord) && !/^[a-z]+([-_][a-z0-9]+)+$|^[a-z]+[A-Z]\w*$/.test(s)
  // Ailleurs : une phrase en français, ou un mot de l'appli avec une majuscule ou un espace (pas un nom de variable)
  if (/^[\w./:-]+$/.test(s)) return /^[A-ZÀ-Ý][a-zà-ÿœ]+$/.test(s) && words.some(isWord)
  if (/[{};]\s*$|=>|\bfunction\b|\bconst\b|::|\$\(|\bvar\(--|^\s*[.#@][\w-]+/.test(s) && !/[’«»…]/.test(s)) return false
  if (/^[-\d\s.,a-zA-Z]+$/.test(s) && /\d/.test(s) && !FRENCH.test(s)) return false
  return FRENCH.test(s) && words.some(isWord)
}

function shownPlace(node, parents, code) {
  for (let i = 0; i < parents.length && i < 7; i++) {
    const p = parents[i]
    if (p.type === 'JSXAttribute') {
      const attribute = code.slice(p.name.start, p.name.end)
      return attribute !== 'name' && SHOWN_NAMES.test(attribute) // (<Icon name="search">)
    }
    if (p.type === 'JSXExpressionContainer') {
      if (parents[i + 1]?.type === 'JSXAttribute') continue
      return true // (du texte entre deux balises)
    }
    if (p.type === 'ObjectProperty') return !p.computed && SHOWN_NAMES.test(p.key.name ?? p.key.value ?? '')
    if (p.type === 'ObjectMethod') return p.kind === 'get' && SHOWN_NAMES.test(p.key.name ?? '')
    if (!/^(ConditionalExpression|LogicalExpression|TemplateLiteral|BinaryExpression|TSAsExpression|ReturnStatement|BlockStatement|ParenthesizedExpression)$/.test(p.type)) return false
  }
  return false
}

for (const path of sourceFiles()) {
  const code = readFileSync(path, 'utf8')
  const lines = code.split('\n')
  if (lines.slice(0, 40).some((l) => l.includes(`${IGNORE_MARK}: tout le fichier`))) continue
  const file = relative(ROOT, path).replaceAll('\\', '/')
  const ignored = (n) => [lines[n - 1], lines[n - 2]].some((l, i) => l?.includes(IGNORE_MARK) && (i === 0 || /^\s*(\/\/|\/?\*|\{\/\*)/.test(l)))
  const visit = (node, parents, field) => {
    if (/^TS(?!AsExpression|NonNull|Satisfies)|^(Import|ExportAll)/.test(node.type)) return false
    if (node.type === 'JSXAttribute' && TECHNICAL_ATTRIBUTES.test(code.slice(node.name.start, node.name.end))) {
      // (un dessin donné en attribut peut contenir un texte : icon={<X label="…" />})
      return node.value?.type === 'JSXExpressionContainer' && /JSX/.test(node.value.expression.type)
    }
    if (node.type === 'CallExpression' || node.type === 'NewExpression') {
      const name = calleeName(node, code)
      const translator = /^(t|tn|rich|richn|later)$/.test(name)
      if (translator || TECHNICAL_CALLS.test(name)) {
        // (les valeurs et les fonctions données à l'appel peuvent, elles, contenir un texte oublié)
        for (const arg of node.arguments) if (!/^(StringLiteral|TemplateLiteral|BinaryExpression)$/.test(arg.type)) walkTree(arg, visit, [node, ...parents], 'arguments')
        if (node.callee.type === 'MemberExpression') walkTree(node.callee.object, visit, [node, ...parents], 'callee')
        return false
      }
      if (/Error$/.test(name) && /^src\/(main\/(cdpPipe|steamVdf|clips|saves\/manifest)|preload)/.test(file)) return false
    }
    if (!['StringLiteral', 'TemplateLiteral', 'JSXText'].includes(node.type)) return true
    const parent = parents[0]
    const technical =
      (parent?.type === 'BinaryExpression' && /^([!=]==?|in)$/.test(parent.operator)) ||
      parent?.type === 'SwitchCase' ||
      parent?.type === 'TaggedTemplateExpression' ||
      (parent?.type === 'MemberExpression' && field === 'property') ||
      (/^(ObjectProperty|ObjectMethod|ClassProperty)$/.test(parent?.type) && field === 'key')
    if (technical) return node.type === 'TemplateLiteral'
    const text = node.type === 'StringLiteral' ? node.value : node.type === 'JSXText' ? jsxText(node.value) : templateText(node)
    const line = node.loc.start.line
    if (isForgotten(text, node.type === 'JSXText' || shownPlace(node, parents, code)) && !ignored(line)) {
      problems.push(`${file}:${line}  texte pas traduit : ${text.trim().replaceAll('\n', ' ').slice(0, 140)}`)
    }
    return true
  }
  walkTree(parseSource(code, path).program, visit)
}

// ---------- 2 et 3. Les langues ----------
const placeholders = (s) => [...new Set(s.match(/\{\w*\}/g) ?? [])].sort().join(' ')
const tags = (s) => (s.match(/<\/?\w+>/g) ?? []).sort().join(' ')
const languages = readdirSync(LOCALES).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5))
const wanted = args[0] === '--manquants' ? args[1] : null

for (const language of languages) {
  const path = join(LOCALES, `${language}.json`)
  const dictionary = JSON.parse(readFileSync(path, 'utf8'))
  const forms = new Intl.PluralRules(language).resolvedOptions().pluralCategories
  if (args[0] === '--ranger') {
    const sorted = {}
    for (const key of texts.keys()) if (dictionary[key] !== undefined) sorted[key] = dictionary[key]
    writeFileSync(path, `${JSON.stringify(sorted, null, 2)}\n`)
    continue
  }
  const missing = []
  for (const { key, plural, places } of texts.values()) {
    const value = dictionary[key]
    const say = (what) => problems.push(`${language}.json  ${what} : « ${key.slice(0, 90)} » (${places[0]})`)
    if (value === undefined) {
      missing.push({ key, places })
      continue
    }
    const french = key.replace(/¦[^|]*/g, '')
    if (!plural) {
      if (typeof value !== 'string' || !value.trim()) say('texte vide ou pluriel inattendu')
      else {
        if (placeholders(value) !== placeholders(french)) say(`{valeurs} différentes (${placeholders(value) || 'aucune'})`)
        if (tags(value) !== tags(french)) say('<balises> différentes')
        if (value.includes('¦')) say('la précision « ¦ » ne se traduit pas')
      }
      continue
    }
    if (typeof value !== 'object') {
      say('il faut les formes du pluriel')
      continue
    }
    const [one, many] = french.split(' || ')
    for (const form of forms) {
      const text = value[form]
      if (typeof text !== 'string' || !text.trim()) {
        say(`forme « ${form} » du pluriel absente`)
        continue
      }
      // ({n} peut manquer là où un seul nombre est possible : « un ami »)
      const strip = (s) => placeholders(s.replaceAll('{n}', ''))
      if (strip(text) !== strip(many) && strip(text) !== strip(one)) say(`{valeurs} différentes dans « ${form} »`)
      if (many.includes('{n}') && !text.includes('{n}') && !(form === 'one' || form === 'zero' || form === 'two')) say(`{n} absent dans « ${form} »`)
      if (tags(text) !== tags(many)) say(`<balises> différentes dans « ${form} »`)
    }
  }
  if (wanted === language) {
    for (const { key, places } of missing) console.log(`${places[0]}\t${key.replaceAll('\n', '\\n')}`)
    process.exit(0)
  }
  if (missing.length) problems.push(`${language}.json  ${missing.length} textes à traduire, dont « ${missing[0].key.slice(0, 60)} » (npm run langues -- --manquants ${language})`)
  const old = Object.keys(dictionary).filter((key) => !texts.has(key))
  if (old.length) problems.push(`${language}.json  ${old.length} vieux textes qui ne servent plus, dont « ${old[0].slice(0, 60)} » (npm run langues -- --ranger)`)
}
if (args[0] === '--ranger') {
  console.log('Fichiers de langues rangés.')
  process.exit(0)
}

// ---------- 4. Les messages du serveur des comptes ----------
const server = join(ROOT, 'server', 'comptes', 'src')
if (existsSync(server)) {
  for (const name of readdirSync(server)) {
    const code = readFileSync(join(server, name), 'utf8')
    for (const [, message] of code.matchAll(/(?:new Refus\(\d+, '[^']+', |perime\()'([^']+)'/g)) {
      if (!texts.has(message)) problems.push(`server/comptes/src/${name}  message à ajouter dans src/main/account/accountServerTexts.ts : ${message}`)
    }
  }
}

if (problems.length) {
  console.log(problems.join('\n'))
  console.log(`\n${problems.length} problème${problems.length > 1 ? 's' : ''}.`)
  process.exit(1)
}
console.log(`Tout est traduit : ${texts.size} textes, ${languages.length + 1} langues.`)
