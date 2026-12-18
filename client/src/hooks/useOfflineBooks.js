import { useEffect, useState } from 'react'
import useAuthStore from '../store/authStore'
import { listOfflineBooks } from '../utils/offlineBooks'

// Books saved on this device, or null while loading. Updates when one is saved or removed.
export default function useOfflineBooks() {
  const user = useAuthStore(s => s.user)
  const [books, setBooks] = useState(null)
  useEffect(() => {
    let cancelled = false
    const load = () => listOfflineBooks(user).then(list => { if (!cancelled) setBooks(list) })
    load()
    window.addEventListener('offline-books', load)
    return () => { cancelled = true; window.removeEventListener('offline-books', load) }
  }, [user])
  return books
}
