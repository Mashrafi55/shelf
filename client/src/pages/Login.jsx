import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { Eye, EyeOff } from 'lucide-react'
import axios from 'axios'
import toast from 'react-hot-toast'
import { useTheme } from '../context/ThemeContext'
import GoogleButton from '../components/GoogleButton'
import useAuthStore from '../store/authStore'
import { API, ACCENT, ACCENT_DARK, COLORS } from '../constants'

function Login() {
  const { darkMode } = useTheme()
  const { setUser } = useAuthStore()
  const navigate = useNavigate()
  const location = useLocation()
  const [tab, setTab] = useState(location.pathname === '/register' ? 'register' : 'login')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({ name: '', email: '', password: '' })

  const colors = COLORS[darkMode ? 'dark' : 'light']
  const accent = darkMode ? ACCENT_DARK : ACCENT

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const finish = (data, isNew) => {
    const { emailSent, emailMessage, ...account } = data
    setUser(account)
    toast.success(isNew ? 'Account created!' : 'Welcome back!')
    if (isNew && emailMessage) toast(emailMessage, { duration: 8000, icon: emailSent ? '✉️' : '⚠️' })

    if (isNew && !account.onboardingComplete) {
      navigate('/onboarding')
    } else {
      // go back to the page they were trying to reach; admins land on the admin panel
      navigate(location.state?.from || (account.role === 'admin' ? '/admin' : '/'), { replace: true })
    }
  }

  const send = async (url, payload, isNew) => {
    setLoading(true)
    try {
      const { data, status } = await axios.post(`${API}${url}`, payload, { withCredentials: true })
      finish(data, isNew ?? status === 201)
    } catch (error) {
      toast.error(error.response?.data?.message || 'Something went wrong', { duration: 5000 })
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const { name, email, password } = form
    if (tab === 'login') send('/auth/login', { email, password }, false)
    else send('/auth/register', { name, email, password }, true)
  }

  return (
    <div style={{
      minHeight: '100vh', backgroundColor: colors.bg,
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px',
    }}>
      <div style={{
        backgroundColor: colors.card, borderRadius: '16px', padding: 'clamp(24px, 6vw, 48px)',
        width: '100%', maxWidth: '440px', boxShadow: '0 40px 80px rgba(0,0,0,0.08)',
      }}>
        <div style={{ textAlign: 'center', marginBottom: '40px' }}>
          <Link to="/" style={{
            fontFamily: 'Newsreader, serif', fontSize: '42px', fontStyle: 'italic',
            color: accent, textDecoration: 'none', letterSpacing: '-0.02em',
          }}>Shelf</Link>
          <p style={{
            fontFamily: 'Manrope, sans-serif', fontSize: '11px', textTransform: 'uppercase',
            letterSpacing: '0.1em', color: colors.muted, marginTop: '6px',
          }}>The Digital Library</p>
        </div>

        <div style={{ display: 'flex', gap: '32px', borderBottom: `1px solid ${colors.border}`, marginBottom: '36px' }}>
          {['login', 'register'].map(t => (
            <button key={t} onClick={() => setTab(t)} style={{
              fontFamily: 'Newsreader, serif', fontSize: '22px', background: 'none',
              border: 'none', cursor: 'pointer',
              color: tab === t ? accent : colors.muted,
              paddingBottom: '12px',
              borderBottom: tab === t ? `2px solid ${accent}` : '2px solid transparent',
              marginBottom: '-1px', textTransform: 'capitalize',
              fontWeight: tab === t ? '600' : '400',
            }}>{t === 'login' ? 'Login' : 'Register'}</button>
          ))}
        </div>

        <GoogleButton onCredential={credential => send('/auth/google', { credential })}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', margin: '24px 0', fontFamily: 'Manrope, sans-serif', fontSize: '12px', color: colors.muted }}>
            <span style={{ flex: 1, height: '1px', backgroundColor: colors.border }} />or use your email
            <span style={{ flex: 1, height: '1px', backgroundColor: colors.border }} />
          </div>
        </GoogleButton>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {tab === 'register' && (
            <div>
              <label htmlFor="name" style={{
                fontFamily: 'Manrope, sans-serif', fontSize: '12px', textTransform: 'uppercase',
                letterSpacing: '0.05em', color: colors.muted, display: 'block', marginBottom: '8px',
              }}>Name</label>
              <input id="name" name="name" required maxLength={60} autoComplete="name" value={form.name} onChange={handleChange} placeholder="Your name"
                style={{
                  width: '100%', background: 'none', border: 'none',
                  borderBottom: `1px solid ${colors.border}`, padding: '8px 0',
                  fontFamily: 'Manrope, sans-serif', fontSize: '16px', color: colors.text, outline: 'none',
                }} />
            </div>
          )}

          <div>
            <label htmlFor="email" style={{
              fontFamily: 'Manrope, sans-serif', fontSize: '12px', textTransform: 'uppercase',
              letterSpacing: '0.05em', color: colors.muted, display: 'block', marginBottom: '8px',
            }}>Email</label>
            <input id="email" name="email" type="email" required autoComplete="email" value={form.email} onChange={handleChange}
              placeholder="your@email.com" style={{
                width: '100%', background: 'none', border: 'none',
                borderBottom: `1px solid ${colors.border}`, padding: '8px 0',
                fontFamily: 'Manrope, sans-serif', fontSize: '16px', color: colors.text, outline: 'none',
              }} />
          </div>

          <div style={{ position: 'relative' }}>
            <label htmlFor="password" style={{
              fontFamily: 'Manrope, sans-serif', fontSize: '12px', textTransform: 'uppercase',
              letterSpacing: '0.05em', color: colors.muted, display: 'block', marginBottom: '8px',
            }}>Password</label>
            <input id="password" name="password" required minLength={tab === 'register' ? 8 : 1}
              autoComplete={tab === 'register' ? 'new-password' : 'current-password'} type={showPassword ? 'text' : 'password'}
              value={form.password} onChange={handleChange} placeholder={tab === 'register' ? 'At least 8 characters' : '••••••••'}
              style={{
                width: '100%', background: 'none', border: 'none',
                borderBottom: `1px solid ${colors.border}`, padding: '8px 0',
                fontFamily: 'Manrope, sans-serif', fontSize: '16px', color: colors.text,
                outline: 'none', paddingRight: '32px',
              }} />
            <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)} style={{
              position: 'absolute', right: 0, bottom: '8px', background: 'none',
              border: 'none', cursor: 'pointer', color: colors.muted,
            }}>
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>

          {tab === 'login' && (
            <Link to="/forgot-password" style={{
              fontFamily: 'Manrope, sans-serif', fontSize: '13px', color: colors.muted,
              textAlign: 'right', marginTop: '-8px', textDecoration: 'underline',
            }}>Forgot password?</Link>
          )}

          <button type="submit" disabled={loading} style={{
            width: '100%', backgroundColor: accent, color: colors.bg, border: 'none',
            borderRadius: '999px', padding: '14px', fontFamily: 'Manrope, sans-serif',
            fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.08em',
            fontWeight: '700', cursor: loading ? 'not-allowed' : 'pointer',
            opacity: loading ? 0.7 : 1, marginTop: '8px',
          }}>
            {loading ? 'Please wait...' : tab === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  )
}

export default Login