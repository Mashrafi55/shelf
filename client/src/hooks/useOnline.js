import { useSyncExternalStore } from 'react'

const watch = (onChange) => {
  window.addEventListener('online', onChange)
  window.addEventListener('offline', onChange)
  return () => {
    window.removeEventListener('online', onChange)
    window.removeEventListener('offline', onChange)
  }
}

export default function useOnline() {
  return useSyncExternalStore(watch, () => navigator.onLine)
}
