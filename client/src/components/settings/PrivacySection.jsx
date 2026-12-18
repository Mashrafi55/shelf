import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import toast from 'react-hot-toast'
import useAuthStore from '../../store/authStore'
import useAuthStyles from '../../hooks/useAuthStyles'
import { API } from '../../constants'
import ConfirmIdentity from './ConfirmIdentity'
import useAccountAction from './useAccountAction'
import { Button, Row, Section } from './ui'

function PrivacySection({ account }) {
  const navigate = useNavigate()
  const { text } = useAuthStyles()
  const { user, logout } = useAuthStore()
  const { run, busy } = useAccountAction()
  const [deleting, setDeleting] = useState(false)

  const download = async () => {
    try {
      const { data } = await axios.get(`${API}/user/export`, { headers: { Authorization: `Bearer ${user.token}` } })
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
      const link = Object.assign(document.createElement('a'), { href: url, download: 'shelf-data.json' })
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not download your data')
    }
  }

  const remove = async (proof) => {
    if (!await run('post', 'delete-account', proof)) return
    navigate('/', { replace: true })
    logout()
  }

  return (
    <Section title="Privacy">
      <Row label="Log out other devices" note="You stay logged in here.">
        <Button disabled={busy} onClick={() => run('post', 'logout-others')}>Log out others</Button>
      </Row>
      <Row label="Download my data" note="Your library, progress, bookmarks, reviews and comments in one file.">
        <Button onClick={download}>Download</Button>
      </Row>
      <Row label="Delete my account" note="Removes your account, library, bookmarks, reviews and comments. This cannot be undone.">
        {!deleting && <Button danger onClick={() => setDeleting(true)}>Delete account</Button>}
      </Row>
      {deleting && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <p style={text}>Everything will be deleted for good. Download your data first if you want to keep a copy.</p>
          <ConfirmIdentity id="delete" hasPassword={account.hasPassword} action="Delete for good" danger busy={busy} onCancel={() => setDeleting(false)} onConfirm={remove} />
        </div>
      )}
    </Section>
  )
}

export default PrivacySection
