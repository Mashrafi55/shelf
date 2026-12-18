import { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { Star, ArrowLeft, Lock, Heart, BookOpen } from 'lucide-react'
import axios from 'axios'
import toast from 'react-hot-toast'
import { useTheme } from '../context/ThemeContext'
import useAuthStore from '../store/authStore'
import { API, ACCENT, ACCENT_DARK, COLORS, coverSrc } from '../constants'
import useWindowSize from '../hooks/useWindowSize'
import CommentSection from '../components/CommentSection'
import ReviewSection from '../components/ReviewSection'
import SaveOfflineButton from '../components/SaveOfflineButton'
import { isNetworkError } from '../utils/offlineBooks'
import ChapterList from '../components/ChapterList'
import LibraryStatusMenu from '../components/LibraryStatusMenu'
import useFavouritesStore from '../store/favouritesStore'

function BookDetail() {
  
  const { darkMode } = useTheme()
  const { user } = useAuthStore()
  const { isMobile } = useWindowSize()
  const { id } = useParams()
  const navigate = useNavigate()
  const [book, setBook] = useState(null)
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)
  const [purchasing, setPurchasing] = useState(false)
  const [previewPage, setPreviewPage] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [chapters, setChapters] = useState([])
  const [bookmarks, setBookmarks] = useState([]) // this user's bookmarks in this book
  const [lastPage, setLastPage] = useState(0) // 1-based page the reader stopped on, 0 = never opened

  const colors = COLORS[darkMode ? 'dark' : 'light']
  const accent = darkMode ? ACCENT_DARK : ACCENT

  useEffect(() => {
    const fetchBook = async () => {
      try {
        const headers = user ? { Authorization: `Bearer ${user.token}` } : {}
        const [bookRes, reviewsRes, pageRes, chaptersRes, profileRes, bookmarksRes] = await Promise.all([
          axios.get(`${API}/books/${id}`, { headers }),
          axios.get(`${API}/books/${id}/reviews`),
          // preview page — works for both custom and gutenberg books
          axios.get(`${API}/books/${id}/pages/1`).catch(() => ({ data: null })),
          axios.get(`${API}/books/${id}/chapters`, { headers }).catch(() => ({ data: { chapters: [] } })),
          user ? axios.get(`${API}/user/profile`, { headers }).catch(() => null) : null,
          user ? axios.get(`${API}/user/bookmarks`, { headers }).catch(() => null) : null,
        ])
        setBookmarks((bookmarksRes?.data || []).filter(b => (b.book?._id || b.book) === id))
        const progress = profileRes?.data?.readingProgress?.find(p => (p.book?._id || p.book) === id)
        setLastPage(progress?.lastPage || 0)
        setChapters(chaptersRes.data.chapters || [])
        setBook(bookRes.data)
        setReviews(reviewsRes.data)
        setPreviewPage(pageRes.data)
      } catch (error) {
        const offline = isNetworkError(error)
        toast.error(offline ? 'No internet connection' : 'Book not found')
        navigate(offline ? '/downloads' : '/')
      } finally {
        setLoading(false)
      }
    }
    fetchBook()
  }, [id, user, navigate, reloadKey])

  const handleBuy = async () => {
    if (!user) return navigate('/login')
    setPurchasing(true)
    try {
      await axios.post(`${API}/books/${id}/purchase`, {}, {
        headers: { Authorization: `Bearer ${user.token}` }
      })
      toast.success('Purchase successful! Enjoy reading.')
      window.location.reload()
    } catch (error) {
      toast.error(error.response?.data?.message || 'Purchase failed')
    } finally {
      setPurchasing(false)
    }
  }

  // add/remove a free book from "My Library", and the heart (favourites)
  const authHeaders = { Authorization: `Bearer ${user?.token}` }
  // move the book to a folder (Reading, Completed, ...) or unfollow it (status = null)
  const changeLibraryStatus = async (status) => {
    if (!user) return navigate('/login')
    try {
      if (status === null) {
        await axios.delete(`${API}/user/library/${id}`, { headers: authHeaders })
        setBook(b => ({ ...b, libraryStatus: null, inLibrary: false }))
        toast.success('Removed from your library')
      } else {
        const { data } = await axios.post(`${API}/user/library/${id}`, { status }, { headers: authHeaders })
        setBook(b => ({ ...b, libraryStatus: data.libraryStatus, inLibrary: true }))
        toast.success('Library updated')
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Something went wrong')
    }
  }
  const favourited = useFavouritesStore(st => st.ids.includes(id))
  const toggleFav = useFavouritesStore(st => st.toggle)
  const toggleFavourite = async () => {
    if (!user) return navigate('/login')
    const result = await toggleFav(id, user.token)
    if (result === null) toast.error('Could not update favourites')
    else toast.success(result ? 'Added to favourites' : 'Removed from favourites')
  }

  if (loading) return (
    <div style={{ backgroundColor: colors.bg, minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <p style={{ fontFamily: 'Newsreader, serif', fontSize: '24px', color: colors.muted, fontStyle: 'italic' }}>Loading...</p>
    </div>
  )

  if (!book) return null

  const bookmarkedPages = new Set(bookmarks.map(b => b.pageNumber))
  const toggleChapterBookmark = async (chapter) => {
    if (!user) return navigate('/login')
    try {
      const existing = bookmarks.find(b => b.pageNumber === chapter.page)
      if (existing) {
        await axios.delete(`${API}/user/bookmarks/${existing._id}`, { headers: { Authorization: `Bearer ${user.token}` } })
        setBookmarks(list => list.filter(b => b._id !== existing._id))
        toast.success('Bookmark removed')
      } else {
        const { data } = await axios.post(`${API}/user/bookmarks`, { bookId: id, pageNumber: chapter.page }, { headers: { Authorization: `Bearer ${user.token}` } })
        setBookmarks(list => [...list, data])
        toast.success(`${chapter.label || chapter.title} bookmarked`)
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not update bookmark')
    }
  }

  // "Resume Chapter 3" when the reader has already started the book
  const resumeChapter = lastPage
    ? chapters.reduce((found, c) => (c.page <= lastPage && !c.locked ? c : found), null)
    : null
  const resumeLabel = resumeChapter ? `Resume ${resumeChapter.label || resumeChapter.title}` : lastPage ? `Resume page ${lastPage}` : 'Read Now'

  const chaptersSection = chapters.length > 0 ? (
    <ChapterList bookId={book._id} chapters={chapters} lastPage={lastPage}
      bookmarkedPages={bookmarkedPages} onToggleBookmark={toggleChapterBookmark} />
  ) : null

  return (
    <div style={{ backgroundColor: colors.bg, minHeight: '100vh' }}>
      <div style={{ maxWidth: '1280px', margin: '0 auto', padding: isMobile ? '20px 16px' : '32px 24px' }}>

        <Link to="/" style={{
          display: 'inline-flex', alignItems: 'center', gap: '8px',
          fontFamily: 'Manrope, sans-serif', fontSize: '13px',
          color: colors.muted, textDecoration: 'none', marginBottom: isMobile ? '20px' : '40px',
          textTransform: 'uppercase', letterSpacing: '0.05em',
        }}>
          <ArrowLeft size={16} /> Back
        </Link>

        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'minmax(0, 1fr)' : '300px minmax(0, 1fr)', gap: isMobile ? '32px' : '64px', marginBottom: isMobile ? '40px' : '64px' }}>

          {/* Left — Cover + CTA */}
          <div>
            <div style={{
              aspectRatio: '2/3', borderRadius: '12px', overflow: 'hidden',
              backgroundColor: colors.border, marginBottom: '24px',
              maxWidth: isMobile ? '240px' : 'none', marginLeft: isMobile ? 'auto' : 0, marginRight: isMobile ? 'auto' : 0,
              boxShadow: '0 24px 48px rgba(0,0,0,0.15)',
            }}>
              <img src={coverSrc(book.coverImage)} alt={book.title}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </div>

            {book.owned ? (
              <Link to={`/read/${book._id}`} style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                boxSizing: 'border-box', width: '100%', backgroundColor: accent,
                color: colors.bg, textDecoration: 'none', padding: '14px',
                borderRadius: '999px', fontFamily: 'Manrope, sans-serif',
                fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.08em',
                fontWeight: '700', textAlign: 'center',
              }}><BookOpen size={16} style={{ flexShrink: 0 }} />{resumeLabel}</Link>
            ) : book.isFree ? (
              <Link to={`/read/${book._id}`} style={{
                display: 'block', width: '100%', backgroundColor: accent,
                color: colors.bg, textDecoration: 'none', padding: '14px',
                borderRadius: '999px', fontFamily: 'Manrope, sans-serif',
                fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.08em',
                fontWeight: '700', textAlign: 'center',
              }}>Read Free</Link>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{
                  textAlign: 'center', marginBottom: '4px',
                  fontFamily: 'Newsreader, serif', fontSize: '28px', color: colors.text,
                }}>${book.price}</div>
                <button onClick={handleBuy} disabled={purchasing} style={{
                  width: '100%', backgroundColor: accent, color: colors.bg,
                  border: 'none', padding: '14px', borderRadius: '999px',
                  fontFamily: 'Manrope, sans-serif', fontSize: '13px',
                  textTransform: 'uppercase', letterSpacing: '0.08em',
                  fontWeight: '700', cursor: 'pointer', opacity: purchasing ? 0.7 : 1,
                }}>
                  {purchasing ? 'Processing...' : 'Buy & Read'}
                </button>
                <Link to={`/read/${book._id}`} style={{
                  display: 'block', width: '100%', backgroundColor: 'transparent',
                  color: accent, textDecoration: 'none', padding: '14px',
                  borderRadius: '999px', fontFamily: 'Manrope, sans-serif',
                  fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.08em',
                  fontWeight: '700', textAlign: 'center', border: `1px solid ${accent}`,
                }}>Read Preview</Link>
              </div>
            )}

            <div style={{ display: 'flex', gap: '12px', marginTop: '12px' }}>
              <LibraryStatusMenu status={book.libraryStatus} onChange={changeLibraryStatus} />
              <button onClick={toggleFavourite} aria-label={favourited ? 'Remove from favourites' : 'Add to favourites'} style={{
                width: '48px', height: '48px', flexShrink: 0, borderRadius: '50%', cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                backgroundColor: 'transparent', border: `1px solid ${accent}`, color: accent,
              }}>
                <Heart size={18} fill={favourited ? accent : 'none'} />
              </button>
            </div>

            {(book.owned || book.isFree) && <SaveOfflineButton bookId={id} />}

            {/* quick facts, so the left column is not just a cover and buttons */}
            <dl style={{ marginTop: '24px', display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', gap: '8px 16px', fontFamily: 'Manrope, sans-serif', fontSize: '13px' }}>
              <dt style={{ color: colors.muted }}>Genre</dt><dd style={{ color: colors.text, textAlign: 'right' }}>{book.genre}</dd>
              <dt style={{ color: colors.muted }}>Pages</dt><dd style={{ color: colors.text, textAlign: 'right' }}>{Math.max(0, (book.totalPages || book.pages?.length || 0) - (book.owned ? 0 : book.frontPages || 0))}</dd>
              {chapters.length > 0 && (<><dt style={{ color: colors.muted }}>Chapters</dt><dd style={{ color: colors.text, textAlign: 'right' }}>{chapters.length}</dd></>)}
              <dt style={{ color: colors.muted }}>Price</dt><dd style={{ color: book.isFree ? '#4a7a4a' : colors.text, textAlign: 'right', fontWeight: 700 }}>{book.isFree ? 'Free' : `$${book.price}`}</dd>
            </dl>
          </div>

          {/* Right — Info */}
          <div>
            <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', flexWrap: 'wrap' }}>
              <span style={{
                fontFamily: 'Manrope, sans-serif', fontSize: '10px',
                textTransform: 'uppercase', letterSpacing: '0.08em',
                color: accent, fontWeight: '600',
                border: `1px solid ${accent}`, padding: '4px 10px', borderRadius: '999px',
              }}>{book.genre}</span>
              {book.isFree && (
                <span style={{
                  fontFamily: 'Manrope, sans-serif', fontSize: '10px',
                  textTransform: 'uppercase', letterSpacing: '0.08em',
                  color: '#4a7a4a', fontWeight: '600',
                  border: '1px solid #4a7a4a', padding: '4px 10px', borderRadius: '999px',
                }}>Free</span>
              )}
            </div>

            <h1 style={{
              fontFamily: 'Newsreader, serif', fontSize: isMobile ? '36px' : '48px',
              color: colors.text, lineHeight: '1.1', letterSpacing: '-0.02em',
              marginBottom: '8px', fontWeight: '400',
            }}>{book.title}</h1>

            <p style={{
              fontFamily: 'Manrope, sans-serif', fontSize: '18px',
              color: colors.muted, marginBottom: '24px', fontStyle: 'italic',
            }}>{book.author}</p>

            {book.averageRating > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '24px' }}>
                {[1, 2, 3, 4, 5].map(s => (
                  <Star key={s} size={16}
                    fill={s <= book.averageRating ? accent : 'none'}
                    color={accent} />
                ))}
                <span style={{ fontFamily: 'Manrope, sans-serif', fontSize: '14px', color: colors.muted }}>
                  {book.averageRating.toFixed(1)} ({book.totalRatings} reviews)
                </span>
              </div>
            )}

            <p style={{
              fontFamily: 'Manrope, sans-serif', fontSize: '16px',
              color: colors.text, lineHeight: '1.8', marginBottom: '40px',
            }}>{book.description}</p>

            {/* Preview Section */}

            {(book.pages?.length > 0 || book.totalPages > 0) && (
              <div>
                <span style={{
                  fontFamily: 'Manrope, sans-serif', fontSize: '11px',
                  textTransform: 'uppercase', letterSpacing: '0.1em',
                  color: accent, fontWeight: '600', display: 'block', marginBottom: '16px',
                }}>Preview</span>

                <div style={{ position: 'relative' }}>
                  <div style={{
                    borderRadius: '12px', padding: isMobile ? '24px 20px' : '40px 56px',
                    border: `1px solid ${colors.border}`,
                    maxHeight: '420px', overflow: 'hidden',
                    backgroundColor: darkMode ? colors.card : '#fffdf9',
                  }}>
                    {(previewPage?.chapterNumber || previewPage?.chapterTitle) && (
                      <div style={{ textAlign: 'center', marginBottom: '28px' }}>
                        {previewPage.chapterNumber && (
                          <div style={{
                            fontFamily: 'Manrope, sans-serif', fontSize: '11px', fontWeight: '600',
                            textTransform: 'uppercase', letterSpacing: '0.2em', color: accent, marginBottom: '8px',
                          }}>{/^[ivxlcdm\d]+$/i.test(previewPage.chapterNumber) ? `Chapter ${previewPage.chapterNumber}` : previewPage.chapterNumber}</div>
                        )}
                        {previewPage.chapterTitle && (
                          <h3 style={{
                            fontFamily: 'Newsreader, serif', fontSize: '28px', fontWeight: '400',
                            color: colors.text, lineHeight: '1.3',
                          }}>{previewPage.chapterTitle}</h3>
                        )}
                      </div>
                    )}
                    {(previewPage?.content || '').split(/\n\n+/).filter(Boolean).slice(0, 8).map((para, i) => (
                      <p key={i} style={{
                        fontFamily: 'Newsreader, serif', fontSize: '18px',
                        color: colors.text, lineHeight: '1.85',
                        textIndent: i === 0 ? '0' : '1.5em', marginBottom: '14px',
                      }}>{para.replace(/_/g, '')}</p>
                    ))}
                  </div>

                  <div style={{
                    position: 'absolute', bottom: 0, left: 0, right: 0, height: '140px',
                    background: `linear-gradient(to top, ${darkMode ? colors.card : '#fffdf9'} 20%, transparent)`,
                    borderRadius: '0 0 12px 12px', pointerEvents: 'none',
                  }} />

                  {!book.owned && !book.isFree && (
                    <div style={{
                      position: 'absolute', bottom: 0, left: 0, right: 0, height: '160px',
                      background: `linear-gradient(to top, ${darkMode ? colors.card : '#fffdf9'} 30%, transparent)`,
                      borderRadius: '0 0 12px 12px',
                      display: 'flex', alignItems: 'flex-end',
                      justifyContent: 'center', paddingBottom: '20px',
                    }}>
                      <div style={{
                        display: 'flex', alignItems: 'center', gap: '8px',
                        backgroundColor: colors.card, padding: '8px 16px',
                        borderRadius: '999px', border: `1px solid ${colors.border}`,
                      }}>
                        <Lock size={14} color={accent} />
                        <span style={{
                          fontFamily: 'Manrope, sans-serif', fontSize: '12px',
                          color: colors.text, fontWeight: '600',
                          textTransform: 'uppercase', letterSpacing: '0.05em',
                        }}>
                          Buy to read full book
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {chaptersSection}
          </div>
        </div>

        <ReviewSection bookId={id} reviews={reviews} onChange={() => setReloadKey(k => k + 1)} />
        <CommentSection key={id} bookId={id} />
      </div>
    </div>
  )
}
export default BookDetail

