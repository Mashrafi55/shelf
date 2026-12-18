import { useState } from 'react'
import toast from 'react-hot-toast'
import GoogleButton from '../GoogleButton'
import useConfig from '../../hooks/useConfig'
import useResendVerification from '../../hooks/useResendVerification'
import ConfirmIdentity from './ConfirmIdentity'
import useAccountAction from './useAccountAction'
import { Button, Field, Row, Section } from './ui'

const form = { display: 'flex', flexDirection: 'column', gap: '20px' }

// account = the answer of GET /user/profile
function AccountSection({ account, reload }) {
  const config = useConfig()
  const googleReady = !!config?.googleClientId
  const noEmail = config?.emailReady === false
  const { run, busy } = useAccountAction(reload)
  const { resend, sending } = useResendVerification()
  const [open, setOpen] = useState(null) // 'email' | 'password'
  const [name, setName] = useState(account.name)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState({ next: '', again: '' })

  const close = () => { setOpen(null); setEmail(''); setPassword({ next: '', again: '' }) }
  const save = async (...args) => { if (await run(...args)) close() }

  const emailReady = () => {
    if (/^\S+@\S+\.\S+$/.test(email.trim())) return true
    toast.error('Enter your new email address')
    return false
  }
  const passwordReady = () => {
    if (password.next.length < 8) toast.error('Use at least 8 characters')
    else if (password.next !== password.again) toast.error('The new passwords do not match')
    else return true
    return false
  }

  return (
    <Section title="Account">
      <form onSubmit={e => { e.preventDefault(); run('put', 'profile', { name }, 'Name updated') }} style={{ display: 'flex', alignItems: 'flex-end', gap: '16px' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <Field id="settings-name" label="Name" value={name} onChange={e => setName(e.target.value)} required maxLength={60} autoComplete="name" />
        </div>
        <Button type="submit" disabled={busy || !name.trim() || name.trim() === account.name}>Save</Button>
      </form>

      {noEmail && (
        <Row label="Shelf cannot send emails yet" note={account.role === 'admin'
          ? 'No links have been sent. To turn email on, run "npm run setup-email" in the server folder, then restart the server.'
          : 'Confirming or changing your email will work once this is fixed. You can still read everything.'} />
      )}
      <Row label={account.email} note={account.emailVerified ? 'Confirmed' : noEmail ? 'Not confirmed yet.' : 'Not confirmed yet. Check your inbox and spam folder.'}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {!noEmail && !account.emailVerified && !account.pendingEmail && <Button disabled={sending} onClick={resend}>Resend link</Button>}
          {!noEmail && open !== 'email' && <Button onClick={() => { close(); setOpen('email') }}>Change email</Button>}
        </div>
      </Row>
      {account.pendingEmail && (
        <Row label={`Waiting for ${account.pendingEmail}`} note={noEmail ? 'No link has been sent to this address yet.' : 'Open the link we sent there to finish the change.'}>
          <div style={{ display: 'flex', gap: '8px' }}>
            {!noEmail && <Button disabled={sending} onClick={resend}>Resend link</Button>}
            <Button disabled={busy} onClick={() => run('delete', 'email')}>Cancel change</Button>
          </div>
        </Row>
      )}
      {open === 'email' && (
        <div style={form}>
          <Field id="settings-email" label="New email" type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" />
          <ConfirmIdentity id="email" hasPassword={account.hasPassword} action="Send link" busy={busy} ready={emailReady} onCancel={close}
            onConfirm={proof => save('put', 'email', { email, ...proof })} />
        </div>
      )}

      <Row label="Password" note={account.hasPassword ? 'Changing it logs out your other devices.' : 'You log in with Google. Add a password to log in without it.'}>
        {open !== 'password' && <Button onClick={() => { close(); setOpen('password') }}>{account.hasPassword ? 'Change password' : 'Add password'}</Button>}
      </Row>
      {open === 'password' && (
        <div style={form}>
          <Field id="settings-new" label="New password" type="password" value={password.next} autoComplete="new-password"
            onChange={e => setPassword({ ...password, next: e.target.value })} />
          <Field id="settings-again" label="Repeat new password" type="password" value={password.again} autoComplete="new-password"
            onChange={e => setPassword({ ...password, again: e.target.value })} />
          <ConfirmIdentity id="password" hasPassword={account.hasPassword} action="Save password" busy={busy} ready={passwordReady} onCancel={close}
            onConfirm={proof => save('put', 'password', { newPassword: password.next, ...proof })} />
        </div>
      )}

      {(googleReady || account.googleConnected) && (
        <Row label="Google" note={account.googleConnected ? 'Connected. You can log in with Google.' : 'Connect it to log in without a password.'}>
          {account.googleConnected
            ? <Button disabled={busy || !account.hasPassword} title={account.hasPassword ? undefined : 'Add a password first'} onClick={() => run('delete', 'google')}>Disconnect</Button>
            : <div style={{ width: '240px' }}><GoogleButton text="signin_with" onCredential={credential => run('post', 'google', { credential })} /></div>}
        </Row>
      )}
    </Section>
  )
}

export default AccountSection
