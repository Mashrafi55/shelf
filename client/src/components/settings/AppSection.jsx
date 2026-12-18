import useInstall, { isApple } from '../../store/installStore'
import useAuthStore from '../../store/authStore'
import OfflineBooks from '../OfflineBooks'
import { Button, Row, Section } from './ui'

function AppSection() {
  const { installed, prompt, install } = useInstall()
  const user = useAuthStore(s => s.user)
  const note = installed ? 'You are using the installed app.'
    : prompt ? 'Opens in its own window, with an icon on your device.'
    : isApple ? 'Tap the Share button in your browser, then "Add to Home Screen".'
    : 'Open your browser menu and choose "Install" or "Add to Home screen".'
  return (
    <Section title="App and downloads">
      <Row label={installed ? 'Shelf is installed' : 'Install Shelf'} note={note}>
        {!installed && prompt && <Button filled onClick={install}>Install</Button>}
      </Row>
      <Row label="Saved books" note={user ? 'Books you can read without internet. Logging out removes them.' : 'Log in to save books for reading without internet.'} />
      {user && <OfflineBooks />}
    </Section>
  )
}

export default AppSection
