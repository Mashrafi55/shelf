import { useEffect, useState } from 'react'
import axios from 'axios'
import { API } from '../constants'

let request = null // shared, so the settings are fetched once per visit

// Public server settings, e.g. { googleClientId, emailReady }. Null until loaded.
export default function useConfig() {
  const [config, setConfig] = useState(null)
  useEffect(() => {
    let cancelled = false
    request ??= axios.get(`${API}/config`).then(res => res.data).catch(() => { request = null; return {} })
    request.then(data => { if (!cancelled) setConfig(data) })
    return () => { cancelled = true }
  }, [])
  return config
}
