// Usage: npm run update-popularity
// Gets the current download count of every Gutenberg book, then recalculates ratings and popularity.
require('dotenv').config({ quiet: true })
const mongoose = require('mongoose')
const Book = require('../models/Book')
const { refreshDownloads } = require('../utils/gutenbergDownloads')
const { recalcBookRating } = require('../utils/ratings')

const run = async () => {
  await mongoose.connect(process.env.MONGO_URI)
  const books = await Book.find().select('title bookType gutenbergId')
  let next = 0
  let failed = 0
  const worker = async () => {
    while (next < books.length) {
      const book = books[next++]
      try {
        await refreshDownloads(book)
      } catch (error) {
        failed++
        console.error(`no download count for ${book.title}: ${error.message}`)
      }
      await recalcBookRating(book._id)
    }
  }
  await Promise.all([worker(), worker(), worker()])
  console.log(`Updated ${books.length} books, ${failed} without a new download count`)
  const top = await Book.find().sort({ popularity: -1 }).limit(6).select('title popularity gutenbergDownloads')
  for (const b of top) console.log(`${b.popularity.toFixed(2)}  ${b.title} (${b.gutenbergDownloads} downloads)`)
  await mongoose.disconnect()
}

run().catch(error => { console.error(error.message); process.exit(1) })
