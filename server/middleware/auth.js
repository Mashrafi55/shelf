const jwt = require('jsonwebtoken')
const User = require('../models/User')

// The signed-in user for this request, or null. Raising a user's tokenVersion
// makes every token issued before that moment stop working.
const userFromRequest = async (req) => {
  const header = req.headers.authorization
  // an explicit header wins over the cookie, which may be left over from an earlier session
  const token = header?.startsWith('Bearer ') ? header.slice(7) : req.cookies?.token
  if (!token) return null
  let decoded
  try { decoded = jwt.verify(token, process.env.JWT_SECRET) } catch { return null }
  const user = await User.findById(decoded.id).select('-password')
  return user && (decoded.v || 0) === user.tokenVersion ? user : null
}

const protect = async (req, res, next) => {
  try {
    req.user = await userFromRequest(req)
  } catch (error) {
    // a database problem is not a login problem: a 401 here would sign people out
    console.error('Auth check failed:', error.message)
    return res.status(503).json({ message: 'Something went wrong, please try again' })
  }
  if (!req.user) return res.status(401).json({ message: 'Please log in again' })
  next()
}

const optionalProtect = async (req, res, next) => {
  req.user = await userFromRequest(req).catch(() => null)
  next()
}

// use after protect
const requireVerified = (req, res, next) => {
  if (req.user.emailVerified) return next()
  res.status(403).json({ message: 'Please confirm your email first', code: 'EMAIL_NOT_VERIFIED' })
}

// use after protect. While the server cannot send confirmation emails nobody could confirm, so signing in is enough.
const requireVerifiedIfPossible = (req, res, next) => (process.env.SMTP_HOST ? requireVerified(req, res, next) : next())

module.exports = { protect, optionalProtect, requireVerified, requireVerifiedIfPossible }
