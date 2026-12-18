import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Sun, Moon, BookOpen, Bookmark, List } from 'lucide-react'
import axios from 'axios'
import toast from 'react-hot-toast'
import { useTheme } from '../context/ThemeContext'
import useAuthStore from '../store/authStore'
import usePreferences, { FONTS, FONT_SIZE, PAGE_WIDTHS } from '../store/preferencesStore'
import { getLocalProgress, getOfflineBook, isNetworkError, saveProgress, syncProgress } from '../utils/offlineBooks'
import { API, ACCENT, ACCENT_DARK, COLORS } from '../constants'
import useWindowSize from '../hooks/useWindowSize'
import ChapterPanel from '../components/ChapterPanel'

function Reader() {
  const { darkMode, toggleDarkMode } = useTheme()
  const { user } = useAuthStore()
  const { id } = useParams()
  const navigate = useNavigate()
  const [book, setBook] = useState(null)
  const [currentPage, setCurrentPage] = useState(0)
  const touchStartX = useRef(null)
  const [searchParams] = useSearchParams()
  const [chapters, setChapters] = useState([])
  const [showContents, setShowContents] = useState(false)
  const { isMobile } = useWindowSize()
  const { preferences: { fontSize, font, lineHeight, pageWidth }, update } = usePreferences()
  const changeFontSize = (by) => update({ fontSize: Math.min(FONT_SIZE.max, Math.max(FONT_SIZE.min, fontSize + by)) })
  const [loading, setLoading] = useState(true)
  const [pageData, setPageData] = useState(null)
  const [totalPages, setTotalPages] = useState(0)
  const [saved, setSaved] = useState(null) // this book's copy on the device, when there is one

  const colors = COLORS[darkMode ? 'dark' : 'light']
  const accent = darkMode ? ACCENT_DARK : ACCENT

  useEffect(() => {
    // ?page=N (from a chapter link) wins over the saved position
    const wanted = parseInt(searchParams.get('page'), 10)
    const openSaved = async (copy) => {
      const progress = await getLocalProgress(id, user)
      const page = wanted >= 1 ? wanted : progress?.lastPage || 1
      setSaved(copy)
      setBook(copy.book)
      setTotalPages(copy.pages.length)
      setChapters(copy.chapters)
      setCurrentPage(Math.min(page, copy.pages.length) - 1)
    }
    const fetchBook = async () => {
      const copy = await getOfflineBook(id, user)
      try {
        if (copy && !navigator.onLine) return await openSaved(copy)
        // with a copy at hand there is no need to wait long for a bad connection
        const options = { headers: user ? { Authorization: `Bearer ${user.token}` } : {}, timeout: copy ? 5000 : 0 }
        const { headers } = options
        if (user) await syncProgress(user)
        const { data } = await axios.get(`${API}/books/${id}`, options)
        setSaved(copy?.pages.length === data.totalPages ? copy : null)
        setBook(data)
        setTotalPages(data.totalPages || data.pages?.length || 0)
        if (user && data.owned) {
          const progressRes = await axios.get(`${API}/user/profile`, options)
          const progress = progressRes.data.readingProgress?.find(
            p => p.book === id || p.book?._id === id
          )
          if (progress) setCurrentPage(progress.lastPage - 1)
        }
        if (wanted >= 1) setCurrentPage(wanted - 1)
        axios.get(`${API}/books/${id}/chapters`, { headers })
          .then(res => setChapters(res.data.chapters))
          .catch(() => {})
      } catch (error) {
        if (copy && isNetworkError(error)) return await openSaved(copy)
        toast.error(isNetworkError(error) ? 'No internet. Save books offline to read them anywhere.' : 'Could not load book')
        navigate('/')
      } finally {
        setLoading(false)
      }
    }
    fetchBook()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, user, navigate])

  // the page on screen is "loading" until the fetched page matches the one asked for
  const savedPage = saved?.pages[currentPage]
  const shownPage = savedPage || pageData
  const pageLoading = shownPage?.pageNumber !== currentPage + 1

  useEffect(() => {
    if (!book || !totalPages || savedPage) return
    const isLocked = !book.owned && !book.isFree && currentPage >= book.freePreviewPages
    if (isLocked) return

    let cancelled = false // ignore answers for pages we've already flipped past
    const pageNumber = currentPage + 1
    const headers = user ? { Authorization: `Bearer ${user.token}` } : {}

    axios.get(`${API}/books/${id}/pages/${pageNumber}`, { headers })
      .then(({ data }) => {
        if (cancelled) return
        setPageData(data)
        if (data.totalPages && pageNumber < data.totalPages) {
          // pre-fetch next page silently — no loading state
          axios.get(`${API}/books/${id}/pages/${pageNumber + 1}`, { headers }).catch(() => {})
        }
      })
      .catch(error => {
        if (cancelled) return
        toast.error(error.response?.data?.message || 'Could not load page')
        navigate(`/book/${id}`)
      })

    return () => { cancelled = true }
  }, [book, totalPages, currentPage, id, user, navigate, savedPage])

  useEffect(() => {
    if (!book || !user) return
    const timeout = setTimeout(async () => {
      try {
        await saveProgress(id, currentPage + 1, user)
      } catch (error) {
        if (!isNetworkError(error)) console.error(error) // offline: sent later
      }
    }, 2000)
    return () => clearTimeout(timeout)
  }, [currentPage, book, id, user])

  const handleBookmark = async () => {
    if (!user) return toast.error('Login to bookmark pages')
    try {
      await axios.post(`${API}/user/bookmarks`, {
        bookId: id, pageNumber: currentPage + 1,
      }, { headers: { Authorization: `Bearer ${user.token}` } })
      toast.success(`Page ${currentPage + 1} bookmarked!`)
    } catch (error) {
      toast.error(error.response?.data?.message || 'Already bookmarked')
    }
  }

  const nextPage = () => { if (currentPage < totalPages - 1) setCurrentPage(p => p + 1) }
  const prevPage = () => { if (currentPage > 0) setCurrentPage(p => p - 1) }

  // arrow keys turn pages (ignored while typing in a field)
  useEffect(() => {
    const onKey = (e) => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return
      if (e.key === 'ArrowRight') setCurrentPage(p => (p < totalPages - 1 ? p + 1 : p))
      if (e.key === 'ArrowLeft') setCurrentPage(p => (p > 0 ? p - 1 : p))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [totalPages])

  // swipe left = next page, swipe right = previous (needs a clear horizontal move)
  const onTouchStart = (e) => { touchStartX.current = e.touches[0].clientX }
  const onTouchEnd = (e) => {
    if (touchStartX.current === null) return
    const dx = e.changedTouches[0].clientX - touchStartX.current
    touchStartX.current = null
    if (dx < -60) nextPage()
    else if (dx > 60) prevPage()
  }

  if (loading) return (
    <div style={{ backgroundColor: colors.bg, minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <p style={{ fontFamily: 'Newsreader, serif', fontSize: '24px', color: colors.muted, fontStyle: 'italic' }}>Opening book...</p>
    </div>
  )

  if (!book || totalPages === 0) return (
    <div style={{ backgroundColor: colors.bg, minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '16px' }}>
      <p style={{ fontFamily: 'Newsreader, serif', fontSize: '24px', color: colors.muted, fontStyle: 'italic' }}>No pages available yet.</p>
      <Link to="/" style={{ color: accent, fontFamily: 'Manrope, sans-serif', fontSize: '13px' }}>Go back home</Link>
    </div>
  )

  const isLocked = !book.owned && !book.isFree && currentPage >= book.freePreviewPages
  const progress = ((currentPage + 1) / totalPages) * 100

  return (
    <div style={{ backgroundColor: colors.bg, minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>

      <header style={{
        position: 'fixed', top: 0, width: '100%', zIndex: 50,
        backgroundColor: darkMode ? 'rgba(18,10,2,0.9)' : 'rgba(247,240,230,0.9)',
        backdropFilter: 'blur(12px)', borderBottom: `1px solid ${colors.border}`,
      }}>
        <div style={{
          maxWidth: '800px', margin: '0 auto', padding: isMobile ? '10px 16px' : '12px 24px', gap: '12px',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          <Link to={`/book/${id}`} style={{
            color: colors.muted, display: 'flex', alignItems: 'center', gap: '6px',
            textDecoration: 'none', fontFamily: 'Manrope, sans-serif', fontSize: '13px',
          }}>
            <ArrowLeft size={16} /> Back
          </Link>
          <div style={{ textAlign: 'center', minWidth: 0, flex: 1 }}>
            <p style={{ fontFamily: 'Newsreader, serif', fontSize: '14px', color: colors.text, fontStyle: 'italic', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{book.title}</p>
            <p style={{ fontFamily: 'Manrope, sans-serif', fontSize: '11px', color: colors.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{book.author}</p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <button onClick={() => setShowContents(true)} aria-label="Contents" style={{
              background: 'none', border: 'none', cursor: 'pointer', color: colors.muted,
              display: 'flex', alignItems: 'center', justifyContent: 'center', minWidth: '44px', height: '44px',
            }}>
              <List size={20} />
            </button>
            <button onClick={handleBookmark} aria-label="Bookmark this page" style={{
              background: 'none', border: 'none', cursor: 'pointer', color: colors.muted,
              display: 'flex', alignItems: 'center', justifyContent: 'center', minWidth: '44px', height: '44px',
            }}>
              <Bookmark size={18} />
            </button>
          </div>
        </div>
        <div style={{ height: '2px', backgroundColor: colors.border }}>
          <div style={{ height: '100%', backgroundColor: accent, width: `${progress}%`, transition: 'width 0.3s ease' }} />
        </div>
      </header>

      {showContents && (
        <ChapterPanel
          chapters={chapters} currentPage={currentPage + 1} totalPages={totalPages} isMobile={isMobile}
          onClose={() => setShowContents(false)}
          onGo={(page) => { setCurrentPage(page - 1); setShowContents(false); window.scrollTo(0, 0) }}
        />
      )}

      <main onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} style={{ flex: 1, maxWidth: `${PAGE_WIDTHS[pageWidth].pixels}px`, margin: '0 auto', padding: isMobile ? '84px 20px calc(110px + env(safe-area-inset-bottom))' : '100px 24px calc(120px + env(safe-area-inset-bottom))', width: '100%' }}>
        {isLocked ? (
          <div style={{ textAlign: 'center', padding: '80px 24px' }}>
            <BookOpen size={48} color={colors.muted} style={{ marginBottom: '24px' }} />
            <h2 style={{ fontFamily: 'Newsreader, serif', fontSize: '32px', color: colors.text, marginBottom: '16px' }}>
              Enjoying the book?
            </h2>
            <p style={{ fontFamily: 'Manrope, sans-serif', fontSize: '16px', color: colors.muted, marginBottom: '32px' }}>
              You've reached the end of the free preview.
            </p>
            <Link to={`/book/${id}`} style={{
              backgroundColor: accent, color: colors.bg, textDecoration: 'none',
              padding: '14px 32px', borderRadius: '999px', fontFamily: 'Manrope, sans-serif',
              fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: '700',
            }}>Buy Full Book — ${book.price}</Link>
          </div>
        ) : pageLoading ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '120px 24px', gap: '16px' }}>
            <p style={{ fontFamily: 'Newsreader, serif', fontSize: '22px', color: accent, fontStyle: 'italic' }}>Turning the page...</p>
          </div>
        ) : (
          <>
            <p style={{
              fontFamily: 'Manrope, sans-serif', fontSize: '11px', textTransform: 'uppercase',
              letterSpacing: '0.1em', color: accent, marginBottom: '32px', fontWeight: '600',
            }}>Page {currentPage + 1} of {totalPages}</p>
            {(shownPage?.chapterNumber || shownPage?.chapterTitle) && (
              <div style={{ textAlign: 'center', margin: '48px 0' }}>
                {shownPage.chapterNumber && (
                  <p style={{
                    fontFamily: 'Manrope, sans-serif', fontSize: '12px', textTransform: 'uppercase',
                    letterSpacing: '0.15em', color: accent, fontWeight: '600', marginBottom: '12px',
                  }}>{/^[ivxlcdm\d]+$/i.test(shownPage.chapterNumber) ? `Chapter ${shownPage.chapterNumber}` : shownPage.chapterNumber}</p>
                )}
                {shownPage.chapterTitle && (
                  <h2 style={{
                    fontFamily: FONTS[font].family, fontSize: `${fontSize + 8}px`,
                    color: colors.text, fontWeight: '400', margin: 0,
                  }}>{shownPage.chapterTitle}</h2>
                )}
              </div>
            )}
            <div data-testid="page-text" style={{ fontFamily: FONTS[font].family, fontSize: `${fontSize}px`, color: colors.text, lineHeight, textAlign: isMobile ? 'left' : 'justify' }}>
              {(shownPage?.content || '').split(/\n\n+/).filter(Boolean).map((para, i) => (
                <p key={i} style={{ margin: '0 0 1.1em', textIndent: i === 0 && !shownPage?.chapterTitle ? 0 : '1.5em' }}>
                  {para.replace(/_/g, '')}
                </p>
              ))}
            </div>
          </>
        )}
      </main>

      {!isLocked && !isMobile && (
        <>
          <button onClick={prevPage} disabled={currentPage === 0} style={{
            position: 'fixed', left: '24px', top: '50%', transform: 'translateY(-50%)',
            background: colors.card, border: `1px solid ${colors.border}`, borderRadius: '50%',
            width: '44px', height: '44px', display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: currentPage === 0 ? 'not-allowed' : 'pointer',
            opacity: currentPage === 0 ? 0.3 : 1, color: colors.text,
          }}>
            <ArrowLeft size={18} />
          </button>
          <button onClick={nextPage} disabled={currentPage === totalPages - 1} style={{
            position: 'fixed', right: '24px', top: '50%', transform: 'translateY(-50%)',
            background: colors.card, border: `1px solid ${colors.border}`, borderRadius: '50%',
            width: '44px', height: '44px', display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: currentPage === totalPages - 1 ? 'not-allowed' : 'pointer',
            opacity: currentPage === totalPages - 1 ? 0.3 : 1, color: colors.text,
          }}>
            <ArrowRight size={18} />
          </button>
        </>
      )}

      <div style={{
        position: 'fixed', bottom: 'calc(32px + env(safe-area-inset-bottom))', left: '50%', transform: 'translateX(-50%)',
        backgroundColor: colors.card, border: `1px solid ${colors.border}`,
        borderRadius: '999px', padding: isMobile ? '6px 12px' : '10px 24px',
        display: 'flex', alignItems: 'center', gap: isMobile ? '6px' : '24px',
        maxWidth: 'calc(100vw - 24px)',
        boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
      }}>
        {isMobile && !isLocked && (
          <button onClick={prevPage} disabled={currentPage === 0} aria-label="Previous page" style={{
            background: 'none', border: 'none', color: colors.text, minWidth: '44px', height: '44px',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            opacity: currentPage === 0 ? 0.3 : 1,
          }}><ArrowLeft size={18} /></button>
        )}
        <button onClick={() => changeFontSize(-FONT_SIZE.step)} style={{
          background: 'none', border: 'none', cursor: 'pointer', color: colors.muted,
          fontFamily: 'Newsreader, serif', fontSize: '16px', minWidth: isMobile ? '40px' : 'auto', height: isMobile ? '44px' : 'auto',
        }}>A-</button>
        <button onClick={() => changeFontSize(FONT_SIZE.step)} style={{
          background: 'none', border: 'none', cursor: 'pointer', color: colors.muted,
          fontFamily: 'Newsreader, serif', fontSize: '22px', minWidth: isMobile ? '40px' : 'auto', height: isMobile ? '44px' : 'auto',
        }}>A+</button>
        <div style={{ width: '1px', height: '20px', backgroundColor: colors.border }} />
        <button onClick={toggleDarkMode} aria-label="Toggle dark mode" style={{
          background: 'none', border: 'none', cursor: 'pointer', color: colors.muted,
          display: 'flex', alignItems: 'center', justifyContent: 'center', minWidth: isMobile ? '40px' : 'auto', height: isMobile ? '44px' : 'auto',
        }}>
          {darkMode ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        {isMobile && !isLocked && (
          <button onClick={nextPage} disabled={currentPage === totalPages - 1} aria-label="Next page" style={{
            background: 'none', border: 'none', color: colors.text, minWidth: '44px', height: '44px',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            opacity: currentPage === totalPages - 1 ? 0.3 : 1,
          }}><ArrowRight size={18} /></button>
        )}
      </div>
    </div>
  )
}

export default Reader