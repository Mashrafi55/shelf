import OfflineBooks from '../components/OfflineBooks'
import { Section } from '../components/settings/ui'
import useAuthStyles from '../hooks/useAuthStyles'

function Downloads() {
  const { colors } = useAuthStyles()
  return (
    <div style={{ backgroundColor: colors.bg, minHeight: '100vh', padding: '48px 16px' }}>
      <div style={{ maxWidth: '680px', margin: '0 auto' }}>
        <Section title="Saved books" note="These open without internet on this device."><OfflineBooks /></Section>
      </div>
    </div>
  )
}

export default Downloads
