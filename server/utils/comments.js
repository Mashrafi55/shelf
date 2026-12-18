const Comment = require('../models/Comment')

// Removes every comment matching the filter. A comment that still has replies loses its text and
// author but keeps its place, so other people's replies are not lost with it.
const removeComments = async (filter) => {
  const comments = await Comment.find(filter).select('parent').lean()
  const ids = comments.map(c => c._id)
  await Comment.updateMany({ _id: { $in: ids } }, { $set: { deleted: true }, $unset: { user: '', text: '', editedAt: '' } })
  await Comment.deleteMany({ _id: { $in: ids }, parent: { $ne: null } })
  // placeholders nobody replies to any more, including ones whose last reply just went
  const threads = comments.map(c => c.parent || c._id)
  const answered = await Comment.distinct('parent', { parent: { $in: threads } })
  await Comment.deleteMany({ _id: { $in: threads, $nin: answered }, deleted: true })
}

module.exports = { removeComments }
