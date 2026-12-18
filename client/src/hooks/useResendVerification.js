import { useState } from 'react'
import axios from 'axios'
import toast from 'react-hot-toast'
import useAuthStore from '../store/authStore'
import { API } from '../constants'

// Asks the server for another confirmation email
export default function useResendVerification() {
  const { user, refresh } = useAuthStore()
  const [sending, setSending] = useState(false)
  const resend = async () => {
    setSending(true)
    try {
      const { data } = await axios.post(`${API}/auth/resend-verification`, {},
        { headers: { Authorization: `Bearer ${user.token}` } })
      toast.success(data.message)
      refresh()
    } catch (error) {
      toast.error(error.response?.data?.message || 'Something went wrong')
    } finally {
      setSending(false)
    }
  }
  return { resend, sending }
}
