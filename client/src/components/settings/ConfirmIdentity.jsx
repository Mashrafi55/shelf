import { useState } from 'react'
import GoogleButton from '../GoogleButton'
import useAuthStyles from '../../hooks/useAuthStyles'
import { Button, Field } from './ui'

// Form ending for sensitive changes: asks for the password, or a Google login for accounts without one.
// onConfirm receives { currentPassword } or { credential }. `ready` checks the fields above it.
function ConfirmIdentity({ id, hasPassword, action, busy, danger, ready = () => true, onConfirm, onCancel }) {
  const { text } = useAuthStyles()
  const [password, setPassword] = useState('')

  return (
    <>
      {hasPassword ? (
        <Field id={`${id}-current`} label="Current password" type="password" required autoComplete="current-password"
          value={password} onChange={e => setPassword(e.target.value)} />
      ) : (
        <div>
          <p style={{ ...text, marginBottom: '12px' }}>Choose your Google account to confirm it is you.</p>
          <GoogleButton onCredential={credential => { if (ready()) onConfirm({ credential }) }} />
        </div>
      )}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
        {hasPassword && (
          <Button filled danger={danger} disabled={busy || !password} onClick={() => { if (ready()) onConfirm({ currentPassword: password }) }}>
            {busy ? 'Please wait...' : action}
          </Button>
        )}
        <Button onClick={onCancel}>Cancel</Button>
      </div>
    </>
  )
}

export default ConfirmIdentity
