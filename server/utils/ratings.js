const mongoose = require('mongoose')
const Review = require('../models/Review')
const Book = require('../models/Book')
const { updatePopularity } = require('./popularity')

// Order for "Top rated": every book starts as if it already had 5 reviews of 3.5 stars, so one
// 5-star review cannot beat many good ones. Readers always see the real average, not this number.
const START_REVIEWS = 5
const START_RATING = 3.5
const ratingScore = (sum, count) => (count ? (START_REVIEWS * START_RATING + sum) / (START_REVIEWS + count) : 0)

// Recompute a book's rating numbers from its reviews
const recalcBookRating = async (bookId) => {
  const [stats] = await Review.aggregate([
    { $match: { book: new mongoose.Types.ObjectId(String(bookId)) } },
    { $group: { _id: null, sum: { $sum: '$rating' }, count: { $sum: 1 } } }
  ])
  const { sum = 0, count = 0 } = stats || {}
  await Book.updateOne({ _id: bookId }, {
    averageRating: count ? sum / count : 0,
    totalRatings: count,
    ratingScore: ratingScore(sum, count),
  }, { timestamps: false })
  await updatePopularity(bookId)
}

module.exports = { recalcBookRating }
