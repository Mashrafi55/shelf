const mongoose = require('mongoose')
const Book = require('../models/Book')
const User = require('../models/User')
const SavedBook = require('../models/SavedBook')
const Favourite = require('../models/Favourite')
const Purchase = require('../models/Purchase')
const Review = require('../models/Review')

// Points for what people do on Shelf. Everything is counted once per person,
// so one person clicking repeatedly cannot push a book up.
const POINTS = { reader: 1, favourite: 2, review: 2, purchase: 3 }

// Gutenberg downloads only give a starting order: 100 downloads = 2 points, 100,000 = 5 points
const startingScore = (downloads) => Math.log10((downloads || 0) + 1)

const computePopularity = async (book) => {
  const _id = new mongoose.Types.ObjectId(String(book._id))
  const [readers, savers, favourites, reviews, buyers] = await Promise.all([
    User.distinct('_id', { 'readingProgress.book': _id }),
    SavedBook.distinct('user', { book: _id }),
    Favourite.distinct('user', { book: _id }),
    Review.countDocuments({ book: _id }), // one per person
    Purchase.distinct('user', { book: _id }),
  ])
  const people = new Set([...readers, ...savers].map(String)).size
  return startingScore(book.gutenbergDownloads)
    + people * POINTS.reader + favourites.length * POINTS.favourite
    + reviews * POINTS.review + buyers.length * POINTS.purchase
}

// Never throws: the order of a list must not break saving or reading a book
const updatePopularity = async (bookId) => {
  try {
    const book = await Book.findById(bookId).select('gutenbergDownloads')
    if (!book) return
    await Book.updateOne({ _id: book._id }, { popularity: await computePopularity(book) }, { timestamps: false })
  } catch (error) {
    console.error('Could not update popularity:', error.message)
  }
}

module.exports = { updatePopularity }
