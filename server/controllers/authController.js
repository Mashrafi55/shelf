const User = require('../models/User')
const { cookieOptions } = require('../utils/cookieOptions')
const { createToken, hashToken } = require('../utils/tokens')
const { startSession } = require('../utils/session')
const { sendPasswordResetEmail, sendEmailChangedNotice } = require('../utils/mailer')
const { sendVerification, secondsToWait } = require('../utils/verification')
const { verifyGoogleToken } = require('../utils/googleAuth')

const HOUR = 60 * 60 * 1000
const isDuplicate = (error) => error.code === 11000

// @POST /api/auth/register
const register = async (req, res) => {
  try {
    const { name, email, password } = req.body

    const userExists = await User.findOne({ email })
    if (userExists) return res.status(400).json({ message: 'Email already registered' })

    const user = await User.create({ name, email, password })
    const mail = await sendVerification(user)
    res.status(201).json({ ...startSession(res, user), emailSent: mail.sent, emailMessage: mail.message })
  } catch (error) {
    if (isDuplicate(error)) return res.status(400).json({ message: 'Email already registered' })
    res.status(500).json({ message: 'Something went wrong' })
  }
}

// @POST /api/auth/login
const login = async (req, res) => {
  try {
    const { email, password } = req.body
    const user = await User.findOne({ email })
    // accounts made with Google have no password, so matchPassword is false for them
    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password' })
    }
    res.json(startSession(res, user))
  } catch (error) {
    res.status(500).json({ message: 'Something went wrong' })
  }
}

// @POST /api/auth/google  { credential } - Log in or sign up with Google
const googleLogin = async (req, res) => {
  if (!process.env.GOOGLE_CLIENT_ID) return res.status(503).json({ message: 'Google login is not set up yet' })
  let google
  try {
    google = await verifyGoogleToken(req.body.credential)
  } catch (error) {
    console.error('Google login rejected:', error.message)
    return res.status(401).json({ message: 'Google could not confirm your account. Please try again.' })
  }

  try {
    let user = await User.findOne({ googleId: google.googleId })
    if (user) return res.json(startSession(res, user))

    user = await User.findOne({ email: google.email })
    if (!user) {
      user = await User.create({ name: google.name, email: google.email, googleId: google.googleId, emailVerified: true })
      return res.status(201).json(startSession(res, user))
    }

    // An account with this email exists. Only join them when Google runs the mailbox, and never hand
    // over an admin account whose email was never confirmed (it may be a made-up address).
    if (user.googleId || !google.ownsMailbox || (user.role === 'admin' && !user.emailVerified)) {
      return res.status(409).json({ message: 'This email already has an account. Log in with your password, then connect Google in Settings.' })
    }
    if (!user.emailVerified) {
      // someone typed this address without owning it: they must not keep access
      user.password = undefined
      user.tokenVersion += 1
      user.passwordResetToken = undefined
      user.passwordResetExpires = undefined
    }
    user.emailVerified = true
    user.emailVerifyToken = undefined
    user.emailVerifyExpires = undefined
    user.pendingEmail = undefined
    user.googleId = google.googleId
    await user.save()
    res.json(startSession(res, user))
  } catch (error) {
    if (isDuplicate(error)) return res.status(409).json({ message: 'Please try again' })
    console.error('Google login failed:', error.message)
    res.status(500).json({ message: 'Something went wrong' })
  }
}

// @POST /api/auth/logout
const logout = async (req, res) => {
  res.clearCookie('token', cookieOptions)
  res.json({ message: 'Logged out successfully' })
}

// @POST /api/auth/verify-email  { token } - Confirms a new account, or a change of address
const verifyEmail = async (req, res) => {
  try {
    const user = await User.findOne({
      emailVerifyToken: hashToken(req.body.token),
      emailVerifyExpires: { $gt: new Date() }
    }).select('+emailVerifyToken +emailVerifyExpires')
    if (!user) return res.status(400).json({ message: 'This confirmation link is invalid or has expired' })

    const oldEmail = user.pendingEmail && user.emailVerified ? user.email : null
    if (user.pendingEmail) user.email = user.pendingEmail
    user.pendingEmail = undefined
    user.emailVerified = true
    user.emailVerifyToken = undefined
    user.emailVerifyExpires = undefined
    await user.save()
    if (oldEmail) sendEmailChangedNotice(oldEmail, user).catch(error => console.error('Could not send email change notice:', error.message))
    res.json({ message: 'Email confirmed' })
  } catch (error) {
    if (isDuplicate(error)) return res.status(400).json({ message: 'Another account already uses this email' })
    res.status(500).json({ message: 'Something went wrong' })
  }
}

// @POST /api/auth/resend-verification  (logged in)
const resendVerification = async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
    if (user.emailVerified && !user.pendingEmail) return res.json({ message: 'Email already confirmed' })
    const wait = secondsToWait(user)
    if (wait) return res.status(429).json({ message: `Please wait ${wait} seconds before asking for another link` })
    const mail = await sendVerification(user)
    res.status(mail.sent ? 200 : 503).json({ message: mail.message })
  } catch (error) {
    res.status(500).json({ message: 'Something went wrong' })
  }
}

// @POST /api/auth/forgot-password  { email }
// Always answers the same way, without waiting for the email, so it can't reveal which emails have accounts.
const forgotPassword = async (req, res) => {
  res.json({ message: 'If an account exists for that email, a reset link is on its way' })
  try {
    const user = await User.findOne({ email: req.body.email })
    if (!user) return
    const { raw, hash } = createToken()
    user.passwordResetToken = hash
    user.passwordResetExpires = new Date(Date.now() + HOUR)
    await user.save()
    await sendPasswordResetEmail(user, raw)
  } catch (error) {
    console.error('Could not send password reset email:', error.message)
  }
}

// @POST /api/auth/reset-password  { token, password }
const resetPassword = async (req, res) => {
  try {
    const user = await User.findOne({
      passwordResetToken: hashToken(req.body.token),
      passwordResetExpires: { $gt: new Date() }
    }).select('+passwordResetToken +passwordResetExpires')
    if (!user) return res.status(400).json({ message: 'This reset link is invalid or has expired' })

    user.password = req.body.password
    user.passwordResetToken = undefined
    user.passwordResetExpires = undefined
    user.emailVerified = true // the link was opened from this mailbox
    user.tokenVersion += 1 // sign out everyone who was using the old password
    await user.save()
    res.json({ message: 'Password updated. You can log in now.' })
  } catch (error) {
    res.status(500).json({ message: 'Something went wrong' })
  }
}

module.exports = { register, login, googleLogin, logout, verifyEmail, resendVerification, forgotPassword, resetPassword }
