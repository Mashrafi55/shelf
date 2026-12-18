import { create } from 'zustand'

const standalone = window.matchMedia('(display-mode: standalone)')

// The browser offers installation through an event that can fire before any page is shown,
// so this file is imported by main.jsx.
const useInstall = create((set, get) => ({
  installed: standalone.matches || navigator.standalone === true,
  prompt: null,
  install: async () => {
    const { prompt } = get()
    if (!prompt) return
    set({ prompt: null }) // each prompt can be used once
    prompt.prompt()
    await prompt.userChoice
  },
}))

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  useInstall.setState({ prompt: e })
})
window.addEventListener('appinstalled', () => useInstall.setState({ installed: true, prompt: null }))

// iPads report themselves as Macs, but Macs have no touch screen
export const isApple = /iphone|ipad|ipod/i.test(navigator.userAgent) || (/mac/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

export default useInstall
