const nodemailer = require('nodemailer')

const clientUrl = () => (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',')[0].trim()

let transporter
const getTransporter = () => {
  if (!process.env.SMTP_HOST) return null
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    })
  }
  return transporter
}

const escapeHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// Throws if the email could not be sent. Without SMTP settings the email is printed to the
// server console during development, because nothing can be delivered.
const sendMail = async ({ to, subject, name, intro, button, link, outro }) => {
  const text = [`Hi ${name},`, link ? `${intro}\n${link}` : intro, outro].filter(Boolean).join('\n\n')
  const t = getTransporter()
  if (!t) {
    if (process.env.NODE_ENV !== 'production') {
      console.log(`\n--- email (SMTP not configured) ---\nTo: ${to}\nSubject: ${subject}\n\n${text}\n-----------------------------------\n`)
    }
    throw Object.assign(new Error('Email is not set up on this server yet'), { code: 'MAIL_NOT_CONFIGURED' })
  }
  const p = (s, style = '') => `<p style="font-size:16px;line-height:1.6;margin:0 0 20px;${style}">${s}</p>`
  const html = `<div style="background:#f7f0e6;padding:32px 16px;font-family:Arial,sans-serif;color:#1a0a00">
<div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px">
<p style="font-family:Georgia,serif;font-style:italic;font-size:32px;color:#5c3317;margin:0 0 24px">Shelf</p>
${p(`Hi ${escapeHtml(name)},`)}${p(escapeHtml(intro))}
${link ? p(`<a href="${escapeHtml(link)}" style="display:inline-block;background:#5c3317;color:#f7f0e6;text-decoration:none;font-weight:bold;padding:14px 28px;border-radius:999px">${escapeHtml(button)}</a>`) : ''}
${outro ? p(escapeHtml(outro), 'font-size:14px;color:#8b6b50;margin:0') : ''}
</div></div>`
  await t.sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER || 'Shelf <no-reply@shelf.local>', to, subject, text, html })
}

const sendVerificationEmail = (user, token) => sendMail({
  to: user.pendingEmail || user.email,
  subject: 'Confirm your Shelf email',
  name: user.name,
  intro: 'Confirm your email address to use everything on Shelf:',
  button: 'Confirm email',
  link: `${clientUrl()}/verify-email?token=${token}`,
  outro: 'This link expires in 24 hours. If you did not ask for this, you can ignore this email.',
})

const sendPasswordResetEmail = (user, token) => sendMail({
  to: user.email,
  subject: 'Reset your Shelf password',
  name: user.name,
  intro: 'Use this link to choose a new password:',
  button: 'Choose a new password',
  link: `${clientUrl()}/reset-password?token=${token}`,
  outro: 'This link expires in 1 hour. If you did not ask for this, you can ignore this email. Your password has not changed.',
})

const sendEmailChangedNotice = (to, user) => sendMail({
  to,
  subject: 'Your Shelf email was changed',
  name: user.name,
  intro: `Your Shelf account now uses ${user.email}. If you did not do this, someone else may have access to your account.`,
})

module.exports = { sendVerificationEmail, sendPasswordResetEmail, sendEmailChangedNotice }
