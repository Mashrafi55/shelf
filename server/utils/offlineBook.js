const Cover = require('../models/Cover')
const BookPage = require('../models/BookPage')
const { fetchGutenbergPages } = require('./fetchGutenbergPage')

const toPage = (p, i) => ({ pageNumber: i + 1, content: p.content || '', chapterTitle: p.chapterTitle || '', chapterNumber: p.chapterNumber || '' })

const allPages = async (book) => {
  if (book.bookType === 'gutenberg') return (await fetchGutenbergPages(book.gutenbergId)).map(toPage)
  if (book.bookType === 'uploaded') return (await BookPage.find({ book: book._id }).sort({ pageNumber: 1 }).lean()).map(toPage)
  return book.pages.map(toPage)
}

// The cover as a data: URI so it also shows without internet, or null. Only covers from our own
// database and Gutenberg are fetched: the server must not open any other address an admin typed in.
const inlineCover = async (url) => {
  if (url.startsWith('data:image/')) return url
  try {
    const own = url.match(/^\/api\/covers\/([a-f\d]{24})$/i)
    if (own) {
      const cover = await Cover.findById(own[1])
      return cover && `data:${cover.contentType};base64,${cover.data.toString('base64')}`
    }
    if (!url.startsWith('https://www.gutenberg.org/')) return null
    const res = await fetch(url, { signal: AbortSignal.timeout(8_000) })
    const type = res.headers.get('content-type') || ''
    if (!res.ok || !/^image\/(jpeg|png|webp)/.test(type)) return null
    const data = Buffer.from(await res.arrayBuffer())
    return data.length <= 1024 * 1024 ? `data:${type};base64,${data.toString('base64')}` : null
  } catch { return null }
}

module.exports = { allPages, inlineCover }
