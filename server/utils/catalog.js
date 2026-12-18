// Browsable list of every Project Gutenberg book, built from the catalogue file Gutenberg publishes
// for offline use. It is downloaded once a week and kept on disk, so browsing and searching are local.

const fs = require('fs/promises')
const path = require('path')
const { promisify } = require('util')
const gunzip = promisify(require('zlib').gunzip)
const { formatAuthors } = require('./gutenberg')

const CATALOG_URL = 'https://www.gutenberg.org/cache/epub/feeds/pg_catalog.csv.gz'
const POPULAR_URL = 'https://www.gutenberg.org/browse/scores/top'
const DIR = path.join(__dirname, '..', 'cache', 'catalog')
const MAX_AGE = 7 * 24 * 60 * 60 * 1000
const RETRY_AFTER = 10 * 60 * 1000
const PAGE_SIZE = 30

const readCached = async (name) => {
  const file = path.join(DIR, name)
  try {
    const [data, stat] = await Promise.all([fs.readFile(file), fs.stat(file)])
    return { data, time: stat.mtimeMs }
  } catch { return null }
}

const download = async (url, name, timeout) => {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeout) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data = Buffer.from(await res.arrayBuffer())
  await fs.mkdir(DIR, { recursive: true })
  // write then rename, so a stopped download never leaves a broken file behind
  const file = path.join(DIR, name)
  await fs.writeFile(`${file}.tmp`, data)
  await fs.rename(`${file}.tmp`, file)
  return data
}

const parseCsv = (text) => {
  const rows = []
  let row = []
  const cell = /(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r?\n|$)/y
  while (cell.lastIndex < text.length) {
    const match = cell.exec(text)
    if (!match) throw new Error('Could not read the Gutenberg catalogue')
    row.push(match[1] !== undefined ? match[1].replace(/""/g, '"') : match[2])
    if (match[3] !== ',') { rows.push(row); row = [] }
  }
  return rows
}

const normalize = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

// "Doyle, Arthur Conan, 1859-1930; Someone, Else [Translator]" -> "Arthur Conan Doyle"
const readAuthors = (raw) => {
  const names = raw.split('; ').filter(Boolean)
  const writers = names.filter(n => !/\[[^\]]+\]\s*$/.test(n))
  const cleaned = (writers.length ? writers : names)
    .map(n => n.replace(/\s*\[[^\]]+\]\s*$/, '').replace(/,\s*[^,]*\d{2,4}[^,]*$/, ''))
  return cleaned.length ? formatAuthors(cleaned) : 'Unknown'
}

// popular now, then well-known classics, then other English books, then other languages
const CLASSIC_RE = /Best Books Ever|Harvard Classics|Classics of Literature/
const buildCatalog = (csv, popularHtml) => {
  const popular = new Map()
  // the 30-day list is the steadiest, so it goes first
  const start = Math.max(popularHtml.indexOf('id="books-last30"'), 0)
  for (const [, id] of (popularHtml.slice(start) + popularHtml.slice(0, start)).matchAll(/href="\/ebooks\/(\d+)"/g)) {
    if (!popular.has(id)) popular.set(id, popular.size)
  }

  const [header, ...rows] = parseCsv(csv)
  const col = Object.fromEntries(header.map((name, i) => [name.replace(/^\uFEFF/, ''), i]))
  const books = []
  for (const row of rows) {
    if (row[col.Type] !== 'Text') continue
    const id = row[col['Text#']]
    const title = row[col.Title].replace(/\s*[\r\n]+\s*/, ': ').replace(/\s*[\r\n]+\s*/g, '; ')
    const author = readAuthors(row[col.Authors])
    const language = row[col.Language]
    const categories = row[col.Bookshelves].split('; ').filter(s => s.startsWith('Category: ')).map(s => s.slice(10))
    const english = language.split('; ').includes('en')
    const tier = popular.has(id) ? 0 : !english ? 3 : CLASSIC_RE.test(row[col.Bookshelves]) ? 1 : 2
    books.push({
      id: Number(id), title, author, language, categories,
      order: tier * 1e9 + (popular.get(id) ?? Number(id)),
      titleKey: normalize(title),
      nameKey: ` ${normalize(`${title} ${author}`)}`,
      topicKey: ` ${normalize(`${title} ${author} ${row[col.Subjects]} ${row[col.Bookshelves]}`)}`,
    })
  }
  if (!books.length) throw new Error('The Gutenberg catalogue is empty')
  return books.sort((a, b) => a.order - b.order)
}

// [{ name, count }] in alphabetical order
const countCategories = (books) => {
  const counts = new Map()
  for (const book of books) for (const name of book.categories) counts.set(name, (counts.get(name) || 0) + 1)
  return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name))
}

let catalog = null // { books, categories, time }
let loading = null
let lastAttempt = 0

const load = async () => {
  const [csv, popular] = await Promise.all([readCached('pg_catalog.csv.gz'), readCached('popular.html')])
  const build = async (gz, html, time) => {
    const books = buildCatalog((await gunzip(gz)).toString('utf8'), html?.toString('utf8') || '')
    return { books, categories: countCategories(books), time }
  }
  if (!catalog && csv) {
    try {
      catalog = await build(csv.data, popular?.data, csv.time)
      return
    } catch { /* damaged file: download it again */ }
  }
  lastAttempt = Date.now()
  const [newCsv, newPopular] = await Promise.all([
    download(CATALOG_URL, 'pg_catalog.csv.gz', 120_000),
    // the popular list only affects the order, so the catalogue still works without it
    download(POPULAR_URL, 'popular.html', 20_000).catch(() => popular?.data),
  ])
  catalog = await build(newCsv, newPopular, Date.now())
}

const refresh = () => {
  loading ??= load().finally(() => { loading = null })
  return loading
}

const getCatalog = async () => {
  if (!catalog) await refresh()
  // an old list is still useful: show it now and update it in the background
  else if (Date.now() - catalog.time > MAX_AGE && Date.now() - lastAttempt > RETRY_AFTER) refresh().catch(() => {})
  return catalog
}

const browseCatalog = async ({ query = '', category = '', page = 1 } = {}) => {
  const { books: all, categories } = await getCatalog()
  let books = category ? all.filter(b => b.categories.includes(category)) : all
  const key = normalize(query)
  if (key) {
    const words = key.split(' ').map(w => ` ${w}`) // match from the start of a word
    const groups = [[], [], []] // exact title; title, author or a popular book; subject only
    for (const book of books) {
      if (!words.every(w => book.topicKey.includes(w))) continue
      groups[book.titleKey === key ? 0 : book.order < 1e9 || words.every(w => book.nameKey.includes(w)) ? 1 : 2].push(book)
    }
    books = groups.flat()
  } else if (query.trim()) books = []

  return {
    books: books.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map(({ id, title, author, language }) => ({
      id, title, author, language, cover: `https://www.gutenberg.org/cache/epub/${id}/pg${id}.cover.medium.jpg`,
    })),
    categories,
    total: books.length,
    page,
    pages: Math.max(1, Math.ceil(books.length / PAGE_SIZE)),
  }
}

module.exports = { browseCatalog }
