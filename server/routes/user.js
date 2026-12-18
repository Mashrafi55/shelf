const express = require('express')
const router = express.Router()
const {
  getProfile,
  updateProfile,
  updateGenres,
  getLibrary,
  addToLibrary,
  removeFromLibrary,
  getFavourites,
  toggleFavourite,
  getBookmarks,
  addBookmark,
  deleteBookmark,
  updateProgress,
  getCurrentlyReading
} = require('../controllers/userController')
const {
  changePassword, changeEmail, cancelEmailChange, connectGoogle, disconnectGoogle, logoutOthers, exportData, deleteAccount
} = require('../controllers/accountController')
const { protect } = require('../middleware/auth')
const { validate, validateIds } = require('../middleware/validate')
const { authLimiter: authWriteLimit } = require('../middleware/rateLimiters')
const schemas = require('../validators/schemas')

router.get('/profile', protect, getProfile)
router.put('/profile', protect, validate(schemas.profile), updateProfile)
router.put('/password', authWriteLimit, protect, validate(schemas.changePassword), changePassword)
router.put('/email', authWriteLimit, protect, validate(schemas.changeEmail), changeEmail)
router.delete('/email', protect, cancelEmailChange)
router.post('/google', authWriteLimit, protect, validate(schemas.googleLogin), connectGoogle)
router.delete('/google', protect, disconnectGoogle)
router.post('/logout-others', protect, logoutOthers)
router.get('/export', protect, exportData)
router.post('/delete-account', authWriteLimit, protect, validate(schemas.identity), deleteAccount)
router.put('/genres', protect, validate(schemas.genres), updateGenres)
router.get('/library', protect, getLibrary)
router.post('/library/:bookId', validateIds('bookId'), protect, validate(schemas.libraryStatus), addToLibrary)
router.delete('/library/:bookId', validateIds('bookId'), protect, removeFromLibrary)
router.get('/favourites', protect, getFavourites)
router.post('/favourites/:bookId', validateIds('bookId'), protect, toggleFavourite)
router.get('/bookmarks', protect, getBookmarks)
router.post('/bookmarks', protect, validate(schemas.bookmark), addBookmark)
router.delete('/bookmarks/:id', validateIds('id'), protect, deleteBookmark)
router.put('/progress', protect, validate(schemas.progress), updateProgress)
router.get('/currentlyreading', protect, getCurrentlyReading)

module.exports = router