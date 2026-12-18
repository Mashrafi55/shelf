const jwt = require('jsonwebtoken')
const { sessionCookie } = require('./cookieOptions')

const generateToken = (user) =>
  jwt.sign({ id: user._id, v: user.tokenVersion || 0 }, process.env.JWT_SECRET, { expiresIn: '30d' })

const userPayload = (user, token) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  onboardingComplete: user.onboardingComplete,
  emailVerified: user.emailVerified,
  token,
})

// sets the login cookie and returns what the website needs to know about the user
const startSession = (res, user) => {
  const token = generateToken(user)
  res.cookie('token', token, sessionCookie)
  return userPayload(user, token)
}

module.exports = { startSession }
