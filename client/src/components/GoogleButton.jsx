import { useEffect, useRef } from 'react'
import { useTheme } from '../context/ThemeContext'
import useConfig from '../hooks/useConfig'

let script = null
const loadGoogle = () => {
  script ??= new Promise((resolve, reject) => {
    const tag = document.createElement('script')
    tag.src = 'https://accounts.google.com/gsi/client'
    tag.async = true
    tag.onload = () => resolve(window.google)
    tag.onerror = () => { script = null; tag.remove(); reject(new Error('Could not load Google login')) }
    document.head.appendChild(tag)
  })
  return script
}

// Google's own button. Calls onCredential(token) after the user picks an account.
// Shows nothing (including `children`) until the server has a Google client ID.
function GoogleButton({ onCredential, text = 'continue_with', children }) {
  const { darkMode } = useTheme()
  const clientId = useConfig()?.googleClientId
  const box = useRef(null)
  const handler = useRef(onCredential)
  useEffect(() => { handler.current = onCredential })

  useEffect(() => {
    if (!clientId) return
    let cancelled = false
    loadGoogle().then(google => {
      if (cancelled || !box.current) return
      google.accounts.id.initialize({ client_id: clientId, callback: ({ credential }) => handler.current(credential) })
      box.current.replaceChildren()
      google.accounts.id.renderButton(box.current, {
        theme: darkMode ? 'filled_black' : 'outline', size: 'large', shape: 'pill', text,
        width: Math.min(box.current.offsetWidth || 320, 400),
      })
    }).catch(() => {})
    return () => { cancelled = true }
  }, [clientId, darkMode, text])

  if (!clientId) return null
  return (
    <>
      <div ref={box} data-testid="google-button" style={{ minHeight: '44px', display: 'flex', justifyContent: 'center', colorScheme: 'light' }} />
      {children}
    </>
  )
}

export default GoogleButton
