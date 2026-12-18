const mongoose = require('mongoose')
const Book = require('../models/Book')
const Comment = require('../models/Comment')
const { isHidden } = require('./bookController')
const { removeComments } = require('../utils/comments')

const PER_PAGE = 20

const handle = (action) => async (req, res) => {
  try {
    const book = await Book.findById(req.params.id).select('isPublished')
    if (!book || isHidden(book, req.user)) return res.status(404).json({ message: 'Book not found' })
    await action(req, res, book)
  } catch (error) {
    console.error('Comment request failed:', error.message)
    res.status(500).json({ message: 'Something went wrong' })
  }
}

const FIELDS = 'user parent text editedAt deleted createdAt'
const author = { path: 'user', select: 'name' }

// @GET /api/books/:id/comments?before=<id> - Newest first, each with its replies (oldest first)
const getComments = handle(async (req, res, book) => {
  const { before } = req.query
  const filter = { book: book._id, parent: null }
  if (typeof before === 'string' && mongoose.isValidObjectId(before)) filter._id = { $lt: before }

  const [found, total] = await Promise.all([
    Comment.find(filter).sort({ _id: -1 }).limit(PER_PAGE + 1).select(FIELDS).populate(author).lean(),
    Comment.countDocuments({ book: book._id, deleted: false }),
  ])
  const comments = found.slice(0, PER_PAGE)
  const replies = await Comment.find({ parent: { $in: comments.map(c => c._id) } })
    .sort({ _id: 1 }).select(FIELDS).populate(author).lean()
  res.json({
    comments: comments.map(c => ({ ...c, replies: replies.filter(r => r.parent.equals(c._id)) })),
    total,
    hasMore: found.length > PER_PAGE,
  })
})

// @POST /api/books/:id/comments  { text, parent? }
const addComment = handle(async (req, res, book) => {
  const { text, parent } = req.body
  if (parent && !(await Comment.exists({ _id: parent, book: book._id, parent: null, deleted: false }))) {
    return res.status(404).json({ message: 'That comment was deleted' })
  }
  const comment = await Comment.create({ book: book._id, user: req.user._id, parent: parent || null, text })
  await comment.populate(author)
  res.status(201).json(comment)
})

// @PUT /api/books/:id/comments/:commentId  { text } - Edit your own comment
const editComment = handle(async (req, res, book) => {
  const comment = await Comment.findOneAndUpdate(
    { _id: req.params.commentId, book: book._id, user: req.user._id },
    { text: req.body.text, editedAt: new Date() },
    { returnDocument: 'after' }
  )
  if (!comment) return res.status(404).json({ message: 'Comment not found' })
  res.json(comment)
})

// @DELETE /api/books/:id/comments/:commentId - Your own, or any as admin
const deleteComment = handle(async (req, res, book) => {
  const filter = { _id: req.params.commentId, book: book._id, deleted: false }
  if (req.user.role !== 'admin') filter.user = req.user._id
  if (!(await Comment.exists(filter))) return res.status(404).json({ message: 'Comment not found' })
  await removeComments(filter)
  res.json({ message: 'Comment deleted' })
})

module.exports = { getComments, addComment, editComment, deleteComment }
