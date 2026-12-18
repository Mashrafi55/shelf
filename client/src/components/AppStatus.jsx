import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useRegisterSW } from 'virtual:pwa-register/react'
import useAuthStore from '../store/authStore'
import useAuthStyles from '../hooks/useAuthStyles'
import useOnline from '../hooks/useOnline'
import { syncProgress } from '../utils/offlineBooks'
import { Button } from './settings/ui'

const HOUR = 60 * 60 * 1000

// "You are offline" bar, "Update available" message, and sending reading progress saved while offline
function AppStatus() {
  const { colors, accent } = useAuthStyles()
  const user = useAuthStore(s => s.user)
  const online = useOnline()
  const reading = useLocation().pathname.startsWith('/read/')
  const { needRefresh: [updateReady, setUpdateReady], updateServiceWorker } = useRegisterSW({
    onRegisteredSW: (url, registration) => {
      if (registration) setInterval(() => { if (navigator.onLine) registration.update().catch(() => {}) }, HOUR)
    },
  })

  useEffect(() => { if (user && online) syncProgress(user) }, [user, online])

  return (
    <>
      {!online && !reading && (
        <div role="status" style={{ textAlign: 'center', padding: '8px 16px', backgroundColor: colors.card, borderBottom: `1px solid ${colors.border}`, fontFamily: 'Manrope, sans-serif', fontSize: '13px', color: colors.text }}>
          You are offline. <Link to="/downloads" style={{ color: accent, fontWeight: 700 }}>Open your saved books</Link>
        </div>
      )}
      {updateReady && !reading && (
        <div role="status" style={{
          position: 'fixed', left: '16px', right: '16px', bottom: 'calc(16px + env(safe-area-inset-bottom))', zIndex: 90, maxWidth: '420px', margin: '0 auto',
          display: 'flex', alignItems: 'center', gap: '12px', padding: '14px 18px', borderRadius: '16px',
          backgroundColor: colors.card, border: `1px solid ${colors.border}`, boxShadow: '0 8px 32px rgba(0,0,0,0.2)',
          fontFamily: 'Manrope, sans-serif', fontSize: '14px', color: colors.text,
        }}>
          <span style={{ flex: 1 }}>A new version of Shelf is ready.</span>
          <Button onClick={() => setUpdateReady(false)}>Later</Button>
          <Button filled onClick={() => updateServiceWorker(true)}>Update</Button>
        </div>
      )}
    </>
  )
}

export default AppStatus
