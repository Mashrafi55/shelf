import useAuthStore from '../store/authStore'
import useAuthStyles from '../hooks/useAuthStyles'
import useConfig from '../hooks/useConfig'
import useResendVerification from '../hooks/useResendVerification'

// Shown only when the server explicitly says the email is unverified (older sessions have no flag)
function VerifyBanner() {
  const { user } = useAuthStore()
  const { colors, accent } = useAuthStyles()
  const config = useConfig()
  const { resend, sending } = useResendVerification()

  if (!user || user.emailVerified !== false || !config || config.emailReady === false) return null

  return (
    <div style={{
      textAlign: 'center', padding: '8px 16px', backgroundColor: colors.card, borderBottom: `1px solid ${colors.border}`,
      fontFamily: 'Manrope, sans-serif', fontSize: '13px', color: colors.text,
    }}>
      Please confirm your email. Check your inbox and spam folder.{' '}
      <button onClick={resend} disabled={sending} style={{
        background: 'none', border: 'none', cursor: 'pointer', color: accent,
        fontFamily: 'inherit', fontSize: 'inherit', fontWeight: 700, textDecoration: 'underline',
      }}>{sending ? 'Sending...' : 'Resend link'}</button>
    </div>
  )
}

export default VerifyBanner
