import { create } from 'zustand'
import axios from 'axios'
import toast from 'react-hot-toast'
import { API } from '../constants'
import useAuthStore from './authStore'

export const FONTS = {
  newsreader: { label: 'Classic', family: 'Newsreader, serif' },
  manrope: { label: 'Modern', family: 'Manrope, sans-serif' },
  georgia: { label: 'Georgia', family: 'Georgia, serif' },
}
export const LINE_HEIGHTS = [{ value: 1.5, label: 'Compact' }, { value: 1.9, label: 'Normal' }, { value: 2.3, label: 'Airy' }]
export const PAGE_WIDTHS = {
  narrow: { label: 'Narrow', pixels: 560 },
  normal: { label: 'Normal', pixels: 680 },
  wide: { label: 'Wide', pixels: 860 },
}
export const FONT_SIZE = { min: 14, max: 28, step: 2 }

const DEFAULTS = { theme: 'auto', fontSize: 18, font: 'newsreader', lineHeight: 1.9, pageWidth: 'normal' }
const KEY = 'preferences'

const readSaved = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (saved) return { ...DEFAULTS, ...saved }
    // light/dark choice made before this settings page existed
    const old = JSON.parse(localStorage.getItem('darkMode') || 'null')
    if (old !== null) return { ...DEFAULTS, theme: old ? 'dark' : 'light' }
  } catch { /* unreadable: use the defaults */ }
  return DEFAULTS
}

let timer = null
let unsent = {} // changes not yet saved to the account

// Appearance and reading options. Saved on this device at once, and to the account shortly after.
const usePreferences = create((set, get) => ({
  preferences: readSaved(),

  update: (changes) => {
    const preferences = { ...get().preferences, ...changes }
    localStorage.setItem(KEY, JSON.stringify(preferences))
    set({ preferences })

    const token = useAuthStore.getState().user?.token
    if (!token) return
    unsent = { ...unsent, ...changes }
    clearTimeout(timer)
    timer = setTimeout(async () => {
      const sending = unsent
      unsent = {}
      try {
        await axios.put(`${API}/user/profile`, { preferences: sending }, { headers: { Authorization: `Bearer ${token}` } })
      } catch (error) {
        if (error.response) toast.error('Saved on this device, but not to your account')
      }
    }, 500)
  },

  // options from the account win over this device's, except changes that are still being sent
  applyFromAccount: (fromAccount) => {
    const known = Object.keys(DEFAULTS).filter(key => fromAccount?.[key] != null)
    const preferences = { ...get().preferences, ...Object.fromEntries(known.map(key => [key, fromAccount[key]])), ...unsent }
    if (JSON.stringify(preferences) === JSON.stringify(get().preferences)) return
    localStorage.setItem(KEY, JSON.stringify(preferences))
    set({ preferences })
  },
}))

useAuthStore.getState().onProfile(profile => usePreferences.getState().applyFromAccount(profile.preferences))

export default usePreferences
