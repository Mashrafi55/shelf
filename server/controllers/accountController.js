// Settings that affect the account itself: email, password, Google, sessions, data
const User = require('../models/User')
const Review = require('../models/Review')
const Comment = require('../models/Comment')
const Favourite = require('../models/Favourite')
const SavedBook = require('../models/SavedBook')
const Bookmark = require('../models/Bookmark')
const Purchase = require('../models/Purchase')
const { cookieOptions } = require('../utils/cookieOptions')
const { startSession } = require('../utils/session')
const { sendVerification, secondsToWait } = require('../utils/verification')
const { verifyGoogleToken } = require('../utils/googleAuth')
const { removeComments } = require('../utils/comments')
const { recalcBookRating } = require('../utils/ratings')

const fail = (status, message) => Object.assign(new Error(message), { status })

// turns thrown errors into answers, so the handlers below only contain the normal path
const handle = (action) => async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
    if (!user) throw fail(401, 'Please log in again')
    await action(req, res, user)
  } catch (error) {
    if (!error.status) console.error('Account change failed:', error.message)
    res.status(error.status || 500).json({ message: error.status ? error.message : 'Something went wrong' })
  }
}

const checkGoogle = async (credential) => {
  if (!process.env.GOOGLE_CLIENT_ID) throw fail(503, 'Google login is not set up yet')
  try {
    return await verifyGoogleToken(credential)
  } catch {
    throw fail(400, 'Google could not confirm your account. Please try again.')
  }
}

// A stolen session alone must not be enough to take over or delete an account,
// so these changes need the password, or a Google login made in the last few minutes.
const confirmIdentity = async (user, { currentPassword, credential }) => {
  if (credential) {
    const google = await checkGoogle(credential)
    if (google.googleId !== user.googleId) throw fail(400, 'That is a different Google account')
    if (Date.now() - google.issuedAt > 5 * 60 * 1000) throw fail(400, 'Please choose your Google account again')
    return
  }
  if (!currentPassword) throw fail(400, user.password ? 'Enter your current password' : 'Confirm with Google first')
  if (!(await user.matchPassword(currentPassword))) throw fail(400, 'Current password is incorrect')
}

// @PUT /api/user/password - Change the password, or add one to a Google account
const changePassword = handle(async (req, res, user) => {
  await confirmIdentity(user, req.body)
  user.password = req.body.newPassword
  user.tokenVersion += 1 // other devices must log in with the new password
  await user.save()
  res.json({ message: 'Password updated', session: startSession(res, user) })
})

// @PUT /api/user/email - The address only changes after the link sent to it is opened
const changeEmail = handle(async (req, res, user) => {
  await confirmIdentity(user, req.body)
  const { email } = req.body
  if (email === user.email) throw fail(400, 'This is already your email')
  if (await User.exists({ email })) throw fail(400, 'Another account already uses this email')
  const wait = secondsToWait(user)
  if (wait) throw fail(429, `Please wait ${wait} seconds and try again`)
  user.pendingEmail = email
  const mail = await sendVerification(user)
  res.status(mail.sent ? 200 : 503).json({ message: mail.message })
})

// @DELETE /api/user/email - Keep the current address after all
const cancelEmailChange = handle(async (req, res, user) => {
  if (user.pendingEmail) {
    user.pendingEmail = undefined
    user.emailVerifyToken = undefined
    user.emailVerifyExpires = undefined
    await user.save()
  }
  res.json({ message: 'Email change cancelled' })
})

// @POST /api/user/google - Connect a Google account
const connectGoogle = handle(async (req, res, user) => {
  if (user.googleId) throw fail(400, 'A Google account is already connected')
  const google = await checkGoogle(req.body.credential)
  if (await User.exists({ googleId: google.googleId })) throw fail(409, 'That Google account is connected to another Shelf account')
  user.googleId = google.googleId
  if (google.email === user.email) user.emailVerified = true
  await user.save()
  res.json({ message: 'Google connected' })
})

// @DELETE /api/user/google
const disconnectGoogle = handle(async (req, res, user) => {
  if (!user.password) throw fail(400, 'Add a password first, so you can still log in')
  user.googleId = undefined
  await user.save()
  res.json({ message: 'Google disconnected' })
})

// @POST /api/user/logout-others - Sign out everywhere except here
const logoutOthers = handle(async (req, res, user) => {
  user.tokenVersion += 1
  await user.save()
  res.json({ message: 'Other devices were logged out', session: startSession(res, user) })
})

// @GET /api/user/export - Everything Shelf stores about this person
const exportData = handle(async (req, res, user) => {
  const mine = { user: user._id }
  const [reviews, comments, favourites, library, bookmarks, purchases] = await Promise.all(
    [Review, Comment, Favourite, SavedBook, Bookmark, Purchase].map(Model =>
      Model.find(mine).select('-user -__v').populate('book', 'title author').lean()))
  await user.populate('readingProgress.book', 'title author')
  const { name, email, emailVerified, role, genres, preferences, readingProgress, createdAt } = user.toObject()
  res.setHeader('Content-Disposition', 'attachment; filename="shelf-data.json"')
  res.json({
    exportedAt: new Date(),
    account: { name, email, emailVerified, role, genres, preferences, googleConnected: !!user.googleId, createdAt },
    readingProgress, library, favourites, bookmarks, reviews, comments, purchases,
  })
})

// @POST /api/user/delete-account
const deleteAccount = handle(async (req, res, user) => {
  await confirmIdentity(user, req.body)
  if (user.role === 'admin' && await User.countDocuments({ role: 'admin' }) <= 1) {
    throw fail(400, 'You are the only admin. Make someone else an admin before deleting this account.')
  }
  const mine = { user: user._id }
  const models = [Review, Favourite, SavedBook, Bookmark, Purchase]
  const touched = new Set(user.readingProgress.map(p => String(p.book)))
  for (const ids of await Promise.all(models.map(Model => Model.distinct('book', mine)))) ids.forEach(id => touched.add(String(id)))

  await Promise.all(models.map(Model => Model.deleteMany(mine)))
  await removeComments(mine)
  await User.deleteOne({ _id: user._id })
  res.clearCookie('token', cookieOptions)
  res.json({ message: 'Your account was deleted' })
  // the books' ratings and popularity no longer include this person
  for (const id of touched) await recalcBookRating(id).catch(error => console.error('Could not update rating:', error.message))
})

module.exports = { changePassword, changeEmail, cancelEmailChange, connectGoogle, disconnectGoogle, logoutOthers, exportData, deleteAccount }
