// Usage: npm run update-genres [-- --dry]
// Picks the genre of every Gutenberg book again and tidies its title. --dry only shows the changes.
// Note: this replaces genres that were chosen by hand.
require('dotenv').config({ quiet: true })
const mongoose = require('mongoose')
const Book = require('../models/Book')
const { fetchMeta, genreOf, cleanTitle } = require('../utils/gutenberg')

const dry = process.argv.includes('--dry')

const run = async () => {
  await mongoose.connect(process.env.MONGO_URI)
  const books = await Book.find({ bookType: 'gutenberg' }).select('title genre gutenbergId')
  let changed = 0
  let failed = 0
  for (const book of books) {
    try {
      const update = { genre: genreOf(await fetchMeta(book.gutenbergId)), title: cleanTitle(book.title) }
      if (update.genre === book.genre && update.title === book.title) continue
      console.log(`${book.genre} -> ${update.genre}: ${update.title}`)
      if (!dry) await Book.updateOne({ _id: book._id }, { $set: update })
      changed++
    } catch (error) {
      failed++
      console.error(`failed ${book.gutenbergId} (${book.title}): ${error.message}`)
    }
  }
  console.log(`${dry ? 'Would change' : 'Changed'} ${changed} of ${books.length} books, ${failed} failed`)
  await mongoose.disconnect()
}

run().catch(error => { console.error(error.message); process.exit(1) })
