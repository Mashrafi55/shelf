// Usage: npm run setup-email
// Asks for a Gmail address and an app password, checks them with Gmail by sending a test email
// to that address, and only then saves them in .env. The password is never shown or logged.
const fs = require('fs')
const path = require('path')
const readline = require('readline')
const nodemailer = require('nodemailer')

const ENV_FILE = path.join(process.cwd(), '.env')
const host = process.env.SMTP_HOST || 'smtp.gmail.com'
const port = Number(process.env.SMTP_PORT) || 587

const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY })
const lines = rl[Symbol.asyncIterator]()
let hidden = false
const write = rl._writeToOutput?.bind(rl)
if (write) rl._writeToOutput = (text) => { if (!hidden) write(text) }

const ask = async (question, secret = false) => {
  process.stdout.write(question)
  hidden = secret
  const { value, done } = await lines.next()
  hidden = false
  if (secret) process.stdout.write('\n')
  if (done) throw new Error('Cancelled, nothing was saved')
  return value.trim()
}

const save = (settings) => {
  const old = fs.existsSync(ENV_FILE) ? fs.readFileSync(ENV_FILE, 'utf8') : ''
  const kept = old.split(/\r?\n/).filter(line => !Object.keys(settings).some(key => line.startsWith(`${key}=`)))
  const text = `${kept.join('\n').trimEnd()}\n\n${Object.entries(settings).map(([k, v]) => `${k}=${v}`).join('\n')}\n`
  fs.writeFileSync(`${ENV_FILE}.tmp`, text.trimStart(), { mode: 0o600 })
  fs.renameSync(`${ENV_FILE}.tmp`, ENV_FILE)
}

const run = async () => {
  console.log('Make an app password first: https://myaccount.google.com/apppasswords\n')
  const user = await ask('Your Gmail address: ')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(user)) throw new Error('That is not an email address. Nothing was saved.')
  const pass = (await ask('App password (16 letters, hidden while you type): ', true)).replace(/\s+/g, '')
  if (!/^[a-z]{16}$/i.test(pass)) throw new Error(`An app password has exactly 16 letters, this had ${pass.length} characters. Nothing was saved.`)

  console.log('Checking with Gmail...')
  const mail = nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass }, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000 })
  try {
    await mail.sendMail({ from: user, to: user, subject: 'Shelf can send email', text: 'Email is set up correctly for Shelf.' })
  } catch (error) {
    if (error.code === 'EAUTH') throw new Error('Gmail did not accept this address and app password. Nothing was saved.')
    throw new Error(`Could not send the test email (${error.code || error.message}). Nothing was saved.`)
  }
  save({ SMTP_HOST: host, SMTP_PORT: port, SMTP_USER: user, SMTP_PASS: pass })
  console.log(`\nIt works. A test email is on its way to ${user}, and the settings are saved.\nRestart the Shelf server to use them.`)
}

run().then(() => process.exit(0), error => { console.error(`\n${error.message}`); process.exit(1) })
