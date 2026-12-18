import { useEffect } from 'react'
import { Routes, Route } from 'react-router-dom'
import useAuthStore from './store/authStore'
import useFavouritesStore from './store/favouritesStore'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import Home from './pages/Home'
import Login from './pages/Login'
import BookDetail from './pages/BookDetail'
import Reader from './pages/Reader'
import Onboarding from './pages/Onboarding'
import Dashboard from './pages/Dashboard'
import Admin from './pages/Admin'
import Browse from './pages/Browse'
import Profile from './pages/Profile'
import RequireAuth from './components/RequireAuth'
import VerifyBanner from './components/VerifyBanner'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import VerifyEmail from './pages/VerifyEmail'

function App() {
  const token = useAuthStore(s => s.user?.token)
  const refresh = useAuthStore(s => s.refresh)
  useEffect(() => {
    refresh()
    // coming back from the mailbox app or another tab
    const onVisible = () => { if (document.visibilityState === 'visible') refresh() }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [refresh])
  const loadFavourites = useFavouritesStore(s => s.load)
  const clearFavourites = useFavouritesStore(s => s.clear)
  useEffect(() => { if (token) loadFavourites(token); else clearFavourites() }, [token, loadFavourites, clearFavourites])

  return (
    <>
      <Navbar />
      <main style={{ paddingTop: '64px' }}>
        <VerifyBanner />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/browse" element={<Browse />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Login key="register" />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/book/:id" element={<BookDetail />} />
          <Route path="/read/:id" element={<Reader />} />
          <Route path="/onboarding" element={<RequireAuth><Onboarding /></RequireAuth>} />
          <Route path="/profile" element={<RequireAuth><Profile /></RequireAuth>} />
          <Route path="/dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
          <Route path="/admin" element={<RequireAuth role="admin"><Admin /></RequireAuth>} />
        </Routes>
      </main>
      <Footer />
    </>
  )
}

export default App