import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, Download, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'
import useAuthStore from '../store/authStore'
import useAuthStyles from '../hooks/useAuthStyles'
import useOfflineBooks from '../hooks/useOfflineBooks'
import { removeOfflineBook, saveOfflineBook } from '../utils/offlineBooks'

function SaveOfflineButton({ bookId }) {
  const navigate = useNavigate()
  const { accent } = useAuthStyles()
  const user = useAuthStore(s => s.user)
  const saved = useOfflineBooks()?.some(b => b.id === bookId)
  const [busy, setBusy] = useState(false)

  const toggle = async () => {
    if (!user) return navigate('/login')
    setBusy(true)
    try {
      if (saved) await removeOfflineBook(bookId)
      else await saveOfflineBook(bookId, user)
      toast.success(saved ? 'Removed from this device' : 'Saved. You can read it without internet.')
    } catch (error) {
      toast.error(error.name === 'QuotaExceededError' ? 'This device is out of space' : error.response?.data?.message || 'Could not save this book')
    } finally {
      setBusy(false)
    }
  }

  const Icon = busy ? Loader2 : saved ? Check : Download
  return (
    <button onClick={toggle} disabled={busy} style={{
      width: '100%', marginTop: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
      backgroundColor: 'transparent', color: accent, border: 'none', padding: '10px', cursor: busy ? 'wait' : 'pointer',
      fontFamily: 'Manrope, sans-serif', fontSize: '13px', fontWeight: 700,
    }}>
      <Icon size={16} className={busy ? 'spin' : undefined} />
      {busy ? (saved ? 'Removing...' : 'Saving...') : saved ? 'Saved offline (remove)' : 'Save offline'}
    </button>
  )
}

export default SaveOfflineButton
