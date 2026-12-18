import { useState } from 'react'
import axios from 'axios'
import toast from 'react-hot-toast'
import useAuthStore from '../../store/authStore'
import { API } from '../../constants'

// Sends a change to the account API. Returns the answer, or null after showing the error.
export default function useAccountAction(onDone) {
  const [busy, setBusy] = useState(false)
  const run = async (method, path, body, message) => {
    const { user, setUser } = useAuthStore.getState()
    setBusy(true)
    try {
      const { data } = await axios({
        method, url: `${API}/user/${path}`, data: body,
        headers: { Authorization: `Bearer ${user.token}` }, withCredentials: true,
      })
      // changes that sign out other devices give this one a new login
      if (data.session) setUser(data.session)
      toast.success(message || data.message)
      await onDone?.()
      return data
    } catch (error) {
      toast.error(error.response?.data?.message || 'Something went wrong', { duration: 5000 })
      return null
    } finally {
      setBusy(false)
    }
  }
  return { run, busy }
}
