import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import useAuthStore from '../store/authStore'
import useAuthStyles from '../hooks/useAuthStyles'
import AccountSection from '../components/settings/AccountSection'
import { AppearanceSection, ReadingSection } from '../components/settings/ReadingSections'
import InterestsSection from '../components/settings/InterestsSection'
import AppSection from '../components/settings/AppSection'
import PrivacySection from '../components/settings/PrivacySection'
import { Button, Row, Section } from '../components/settings/ui'

// Appearance and reading options work for everyone; the other sections need an account
function Settings() {
  const { colors, accent, text } = useAuthStyles()
  const user = useAuthStore(s => s.user)
  const refresh = useAuthStore(s => s.refresh)
  const onProfile = useAuthStore(s => s.onProfile)
  const [account, setAccount] = useState(null)
  const [failed, setFailed] = useState(false)

  const userId = user?._id
  const reload = useCallback(async () => setFailed(!await refresh()), [refresh])
  useEffect(() => onProfile(setAccount), [onProfile])
  useEffect(() => {
    if (!userId) return
    let cancelled = false
    refresh().then(ok => { if (!cancelled) setFailed(!ok) })
    return () => { cancelled = true }
  }, [userId, refresh])

  const ready = user && account?._id === userId

  return (
    <div style={{ backgroundColor: colors.bg, minHeight: '100vh', padding: '48px 16px' }}>
      <div style={{ maxWidth: '680px', margin: '0 auto' }}>
        <h1 style={{ fontSize: '36px', fontWeight: 400, color: colors.text, marginBottom: '32px' }}>Settings</h1>

        {!user && (
          <Section title="Account">
            <p style={text}>
              <Link to="/login" state={{ from: '/settings' }} style={{ color: accent, fontWeight: 700 }}>Log in</Link> to manage your account and keep these settings on every device.
            </p>
          </Section>
        )}
        {user && !ready && (
          <Section title="Account">
            {failed
              ? <Row label="Could not load your account" note="Check your internet connection."><Button onClick={reload}>Try again</Button></Row>
              : <p style={text}>Loading your account...</p>}
          </Section>
        )}
        {ready && <AccountSection account={account} reload={reload} />}
        <AppearanceSection />
        <ReadingSection />
        {ready && <InterestsSection account={account} reload={reload} />}
        <AppSection />
        {ready && <PrivacySection account={account} />}
      </div>
    </div>
  )
}

export default Settings
