const mongoose = require('mongoose')

const commentSchema = new mongoose.Schema({
  book: { type: mongoose.Schema.Types.ObjectId, ref: 'Book', required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // empty once deleted
  parent: { type: mongoose.Schema.Types.ObjectId, ref: 'Comment', default: null }, // set on replies
  text: { type: String, trim: true, maxlength: 1000 },
  editedAt: Date,
  deleted: { type: Boolean, default: false }, // kept as "Comment deleted" because others replied to it
}, { timestamps: true })

commentSchema.index({ book: 1, parent: 1, _id: -1 })
commentSchema.index({ parent: 1 })
commentSchema.index({ user: 1 })

module.exports = mongoose.model('Comment', commentSchema)
