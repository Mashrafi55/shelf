import { createContext, useContext, useEffect, useSyncExternalStore } from 'react'
import usePreferences from '../store/preferencesStore'
import { COLORS } from '../constants'

const ThemeContext = createContext()

const deviceDark = window.matchMedia('(prefers-color-scheme: dark)')
const watchDevice = (onChange) => {
  deviceDark.addEventListener('change', onChange)
  return () => deviceDark.removeEventListener('change', onChange)
}

export function ThemeProvider({ children }) {
  const theme = usePreferences(s => s.preferences.theme)
  const update = usePreferences(s => s.update)
  const deviceIsDark = useSyncExternalStore(watchDevice, () => deviceDark.matches)
  const darkMode = theme === 'auto' ? deviceIsDark : theme === 'dark'

  useEffect(() => {
    document.body.classList.toggle('dark', darkMode)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COLORS[darkMode ? 'dark' : 'light'].bg)
  }, [darkMode])

  const toggleDarkMode = () => update({ theme: darkMode ? 'light' : 'dark' })

  return (
    <ThemeContext.Provider value={{ darkMode, toggleDarkMode }}>
      {children}
    </ThemeContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useTheme = () => useContext(ThemeContext)
