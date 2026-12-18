import { create } from 'zustand'
import axios from 'axios'
import { API } from '../constants'
import { clearOfflineBooks } from '../utils/offlineBooks'

const readSaved = () => {
  try { return JSON.parse(localStorage.getItem('user') || 'null') } catch { return null }
}

const listeners = new Set()

const useAuthStore = create((set, get) => ({
  user: readSaved(),

  setUser: (user) => {
    localStorage.setItem('user', JSON.stringify(user))
    set({ user })
  },

  logout: () => {
    localStorage.removeItem('user')
    set({ user: null })
    clearOfflineBooks().catch(() => {})
    // the login cookie can only be removed by the server
    axios.post(`${API}/auth/logout`, {}, { withCredentials: true }).catch(() => {})
  },

  // calls listener(profile) whenever the account is loaded from the server; returns an unsubscribe function
  onProfile: (listener) => {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  },

  // pick up changes made elsewhere: email confirmed, name changed, signed out on all devices.
  // Returns whether the account could be loaded.
  refresh: async () => {
    const before = get().user
    if (!before) return false
    try {
      const { data } = await axios.get(`${API}/user/profile`, { headers: { Authorization: `Bearer ${before.token}` } })
      const now = get().user
      if (now?.token !== before.token) return false // logged out or switched account meanwhile
      const next = { ...now }
      for (const key of ['name', 'email', 'role', 'onboardingComplete', 'emailVerified']) next[key] = data[key]
      if (JSON.stringify(next) !== JSON.stringify(now)) get().setUser(next)
      listeners.forEach(listener => listener(data))
      return true
    } catch (error) {
      if (error.response?.status === 401 && get().user?.token === before.token) get().logout()
      return false
    }
  },
}))

// keep several open tabs in step
window.addEventListener('storage', (e) => {
  if (e.key === 'user' || e.key === null) useAuthStore.setState({ user: readSaved() })
})

export default useAuthStore
