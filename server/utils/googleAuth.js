const { OAuth2Client } = require('google-auth-library')

const client = new OAuth2Client()

// Checks the signature, expiry and audience of the token from Google's button.
// Throws if it was not issued by Google for this website.
const verifyGoogleToken = async (credential) => {
  const ticket = await client.verifyIdToken({ idToken: credential, audience: process.env.GOOGLE_CLIENT_ID })
  const { sub, email, email_verified: verified, name, hd, iat } = ticket.getPayload()
  if (!sub || !email || !verified) throw new Error('Google account has no confirmed email')
  const address = email.toLowerCase()
  return {
    googleId: sub,
    issuedAt: iat * 1000,
    email: address,
    name: (name || address.split('@')[0]).slice(0, 60),
    // Google runs these mailboxes itself, so it knows who owns them today. For any other address
    // it only knows that the person could open the mailbox when they made their Google account.
    ownsMailbox: address.endsWith('@gmail.com') || !!hd,
  }
}

module.exports = { verifyGoogleToken }
