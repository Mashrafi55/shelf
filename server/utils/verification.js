const { createToken } = require('./tokens')
const { sendVerificationEmail } = require('./mailer')

const DAY = 24 * 60 * 60 * 1000
const RESEND_WAIT = 60 * 1000

// Emails a fresh confirmation link. Never throws: returns { sent, message }.
const sendVerification = async (user) => {
  try {
    const { raw, hash } = createToken()
    user.emailVerifyToken = hash
    user.emailVerifyExpires = new Date(Date.now() + DAY)
    user.emailVerifySentAt = new Date()
    await user.save()
    await sendVerificationEmail(user, raw)
    return { sent: true, message: `We sent a confirmation link to ${user.pendingEmail || user.email}` }
  } catch (error) {
    console.error('Could not send verification email:', error.message)
    return {
      sent: false,
      message: error.code === 'MAIL_NOT_CONFIGURED' ? error.message : 'We could not send the confirmation email. Please try again later.',
    }
  }
}

const secondsToWait = (user) =>
  Math.max(0, Math.ceil(((user.emailVerifySentAt?.getTime() || 0) + RESEND_WAIT - Date.now()) / 1000))

module.exports = { sendVerification, secondsToWait }
