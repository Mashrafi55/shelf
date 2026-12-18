const Book = require('../models/Book')
const { fetchMeta } = require('./gutenberg')

// Saves how often a book was downloaded from Gutenberg (its starting popularity)
const refreshDownloads = async (book) => {
  if (book.bookType !== 'gutenberg' || !book.gutenbergId) return
  const { downloads } = await fetchMeta(book.gutenbergId)
  if (downloads > 0) await Book.updateOne({ _id: book._id }, { gutenbergDownloads: downloads }, { timestamps: false })
}

module.exports = { refreshDownloads }
