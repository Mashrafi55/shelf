import { useState, useEffect, useRef } from 'react'
import { X, Search, Loader2, BookOpen, Check } from 'lucide-react'
import axios from 'axios'
import toast from 'react-hot-toast'
import { API } from '../constants'

const font = 'Manrope, sans-serif'
const MAX_AT_ONCE = 50
const PARALLEL = 3

// Import window: scroll or search the Gutenberg catalogue, tick books and add them together.
// onReview(id) loads one book into the edit form; onImported() refreshes the admin list.
function GutenbergImport({ token, colors, accent, isMobile, libraryIds, onReview, onImported, onClose }) {
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [page, setPage] = useState(1)
  const [attempt, setAttempt] = useState(0)
  const [list, setList] = useState({ books: [], categories: [], total: 0, page: 0, pages: 1 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(() => new Set())
  const [reviewing, setReviewing] = useState(null)
  const [showPaste, setShowPaste] = useState(false)
  const [pasted, setPasted] = useState('')
  const [progress, setProgress] = useState(null) // { done, total, running, failed: [] }
  const listRef = useRef(null)
  const endRef = useRef(null)

  const running = !!progress?.running

  // wait for a pause in typing before searching
  useEffect(() => {
    const next = query.trim()
    if (next === search) return
    const timer = setTimeout(() => {
      setSearch(next)
      setPage(1)
      setError('')
      setLoading(true)
      listRef.current?.scrollTo(0, 0)
    }, 300)
    return () => clearTimeout(timer)
  }, [query, search])

  useEffect(() => {
    let cancelled = false
    axios.get(`${API}/admin/gutenberg/catalog`, {
      params: { q: search, category, page }, headers: { Authorization: `Bearer ${token}` },
    })
      .then(({ data }) => {
        if (!cancelled) setList(prev => page === 1 ? data : { ...data, books: [...prev.books, ...data.books] })
      })
      .catch(err => { if (!cancelled) setError(err.response?.data?.message || 'Could not load the book list') })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [search, category, page, attempt, token])

  // load the next page shortly before the end of the list is reached
  useEffect(() => {
    if (loading || error || list.page >= list.pages) return
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      setLoading(true)
      setPage(list.page + 1)
    }, { root: listRef.current, rootMargin: '600px' })
    observer.observe(endRef.current)
    return () => observer.disconnect()
  }, [loading, error, list.page, list.pages])

  const changeCategory = (e) => {
    setCategory(e.target.value)
    setPage(1)
    setError('')
    setLoading(true)
    listRef.current?.scrollTo(0, 0)
  }

  // ticks the books loaded so far, up to the limit
  const selectShown = () => {
    const next = new Set(selected)
    for (const { id } of list.books) {
      if (next.size >= MAX_AT_ONCE) break
      if (!libraryIds.has(String(id))) next.add(id)
    }
    setSelected(next)
  }

  const toggle = (id) => {
    if (running || libraryIds.has(String(id))) return
    if (!selected.has(id) && selected.size >= MAX_AT_ONCE) return toast.error(`You can pick up to ${MAX_AT_ONCE} at a time`)
    const next = new Set(selected)
    if (!next.delete(id)) next.add(id)
    setSelected(next)
  }

  const importBooks = async (ids) => {
    const queue = [...ids]
    const failed = []
    let added = 0
    let done = 0
    setProgress({ done, total: ids.length, running: true, failed })
    const worker = async () => {
      while (queue.length) {
        const id = queue.shift()
        try {
          await axios.post(`${API}/admin/gutenberg/add/${id}`, {}, { headers: { Authorization: `Bearer ${token}` } })
          added++
        } catch (err) {
          // 409 means it is already in the library, which is what we wanted
          if (err.response?.status !== 409) failed.push({ id, message: err.response?.data?.message || 'Failed' })
        }
        done++
        setProgress({ done, total: ids.length, running: true, failed: [...failed] })
      }
    }
    await Promise.all(Array.from({ length: PARALLEL }, worker))
    await onImported()
    setSelected(new Set(failed.map(f => Number(f.id)))) // keep failed ones ticked so they can be retried
    setProgress({ done, total: ids.length, running: false, failed })
    if (added) toast.success(`Added ${added} ${added === 1 ? 'book' : 'books'}`)
    else if (!failed.length) toast.success('Already in your library')
    if (failed.length) toast.error(`${failed.length} could not be added`)
  }

  const importPasted = () => {
    const ids = [...new Set((pasted.match(/\d+/g) || []).filter(n => n.length <= 8))].slice(0, MAX_AT_ONCE)
    if (!ids.length) return toast.error('Paste at least one Gutenberg id or link')
    setPasted('')
    importBooks(ids)
  }

  const review = async (id) => {
    setReviewing(id)
    await onReview(id)
    setReviewing(null)
  }

  const pill = {
    border: 'none', borderRadius: '999px', fontFamily: font, fontSize: '12px', fontWeight: 700,
    textTransform: 'uppercase', letterSpacing: '0.05em', padding: '12px 20px',
  }
  const note = { textAlign: 'center', padding: '24px', fontFamily: 'Newsreader, serif', fontSize: '17px', color: colors.muted, fontStyle: 'italic' }
  const linkButton = { background: 'none', border: 'none', cursor: 'pointer', color: accent, fontFamily: font, fontSize: '12px', fontWeight: 700, padding: 0 }

  return (
    <div style={{
      position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.7)', zIndex: 100,
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: isMobile ? '12px' : '24px',
    }}>
      <div role="dialog" aria-label="Import from Gutenberg" style={{
        backgroundColor: colors.bg, borderRadius: '16px', border: `1px solid ${colors.border}`,
        width: '100%', maxWidth: '680px', height: '100%', maxHeight: '860px',
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
      }}>
        <div style={{ padding: isMobile ? '20px 18px 14px' : '28px 32px 16px', borderBottom: `1px solid ${colors.border}` }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
            <h2 style={{ fontFamily: 'Newsreader, serif', fontSize: '28px', color: colors.text, fontWeight: '400' }}>Import from Gutenberg</h2>
            <button onClick={onClose} aria-label="Close" style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.muted }}><X size={20} /></button>
          </div>
          <div style={{
            display: 'flex', alignItems: 'center', gap: '10px', backgroundColor: colors.card,
            border: `1px solid ${colors.border}`, borderRadius: '999px', padding: '0 18px',
          }}>
            <Search size={16} color={colors.muted} style={{ flexShrink: 0 }} />
            <input value={query} onChange={e => setQuery(e.target.value)} aria-label="Search Gutenberg"
              placeholder="Search by title, author or topic"
              style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'none', padding: '12px 0', fontFamily: font, fontSize: '14px', color: colors.text }} />
          </div>
          <select value={category} onChange={changeCategory} aria-label="Category" style={{
            width: '100%', marginTop: '10px', border: `1px solid ${colors.border}`, borderRadius: '999px', padding: '12px 18px',
            backgroundColor: colors.card, color: colors.text, fontFamily: font, fontSize: '14px', outline: 'none', cursor: 'pointer',
          }}>
            <option value="">All categories</option>
            {list.categories.map(c => <option key={c.name} value={c.name}>{c.name} ({c.count.toLocaleString()})</option>)}
          </select>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '12px', marginTop: '12px' }}>
            <span style={{ fontFamily: font, fontSize: '12px', color: colors.muted }}>
              {list.page > 0 && (search ? `${list.total.toLocaleString()} found` : `${list.total.toLocaleString()} books, popular first`)}
            </span>
            <span style={{ display: 'flex', gap: '18px' }}>
              <button onClick={selectShown} disabled={running || loading || !list.books.length} style={linkButton}>Select all shown</button>
              <button onClick={() => setShowPaste(v => !v)} aria-expanded={showPaste} style={linkButton}>Paste book numbers</button>
            </span>
          </div>
          {showPaste && (
            <div style={{ marginTop: '12px' }}>
              <textarea value={pasted} onChange={e => setPasted(e.target.value)} rows={3} disabled={running}
                aria-label="Gutenberg book numbers or links"
                placeholder={'84\n1342\nhttps://www.gutenberg.org/ebooks/11'}
                style={{
                  width: '100%', border: `1px solid ${colors.border}`, borderRadius: '8px', padding: '10px 12px',
                  backgroundColor: colors.card, color: colors.text, fontFamily: font, fontSize: '14px', outline: 'none', resize: 'vertical',
                }} />
              <button onClick={importPasted} disabled={running} style={{
                ...pill, marginTop: '8px', backgroundColor: accent, color: colors.bg, cursor: running ? 'wait' : 'pointer', opacity: running ? 0.6 : 1,
              }}>Add these books</button>
            </div>
          )}
        </div>

        <div ref={listRef} data-testid="gutenberg-list" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: isMobile ? '14px 18px' : '16px 32px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', opacity: loading && page === 1 && list.page > 0 ? 0.5 : 1 }}>
            {list.books.map(book => {
              const owned = libraryIds.has(String(book.id))
              const ticked = selected.has(book.id)
              return (
                <div key={book.id} style={{
                  display: 'flex', alignItems: 'center', backgroundColor: colors.card,
                  border: `1px solid ${ticked ? accent : colors.border}`, borderRadius: '12px', opacity: owned ? 0.6 : 1,
                }}>
                  <button role="checkbox" aria-checked={ticked || owned} aria-label={`${book.title} by ${book.author}`}
                    disabled={owned || running} onClick={() => toggle(book.id)} style={{
                      display: 'flex', alignItems: 'center', gap: '14px', flex: 1, minWidth: 0, textAlign: 'left',
                      background: 'none', border: 'none', padding: '10px 14px', cursor: owned || running ? 'default' : 'pointer',
                    }}>
                    <span style={{
                      width: '22px', height: '22px', flexShrink: 0, borderRadius: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      border: `1px solid ${ticked ? accent : colors.muted}`, backgroundColor: ticked ? accent : 'transparent', color: ticked ? colors.bg : colors.muted,
                    }}>{(ticked || owned) && <Check size={14} />}</span>
                    <span style={{
                      width: '44px', height: '66px', borderRadius: '4px', overflow: 'hidden', position: 'relative', flexShrink: 0,
                      backgroundColor: colors.border, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      <BookOpen size={16} color={colors.muted} />
                      <img src={book.cover} alt="" loading="lazy" onError={e => { e.currentTarget.style.display = 'none' }}
                        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
                    </span>
                    <span style={{ minWidth: 0 }}>
                      <span style={{
                        display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
                        fontFamily: 'Newsreader, serif', fontSize: '16px', lineHeight: 1.3, color: colors.text,
                      }}>{book.title}</span>
                      <span style={{ display: 'block', fontFamily: font, fontSize: '12px', color: colors.muted, marginTop: '2px' }}>
                        {book.author}{book.language !== 'en' && ` · ${book.language.toUpperCase()}`}
                      </span>
                    </span>
                  </button>
                  {owned
                    ? <span style={{ fontFamily: font, fontSize: '12px', color: colors.muted, padding: '0 14px', flexShrink: 0 }}>In library</span>
                    : <button onClick={() => review(book.id)} disabled={running || reviewing !== null} title="Check the details and price before adding"
                        style={{ ...linkButton, padding: '12px 14px', flexShrink: 0 }}>
                        {reviewing === book.id ? <Loader2 size={14} className="spin" /> : 'Edit first'}
                      </button>}
                </div>
              )
            })}
          </div>
          <div ref={endRef} style={{ height: '1px' }} />
          {loading && (list.page === 0 || page > 1) && (
            <p style={note}>{list.page === 0 ? 'Loading the Gutenberg catalogue...' : 'Loading more...'}</p>
          )}
          {!loading && !error && list.books.length === 0 && <p style={note}>No books match your search.</p>}
          {error && (
            <p style={note}>
              {error}{' '}
              <button onClick={() => { setError(''); setLoading(true); setAttempt(a => a + 1) }} style={linkButton}>Try again</button>
            </p>
          )}
        </div>

        <div style={{ borderTop: `1px solid ${colors.border}`, padding: isMobile ? '14px 18px' : '16px 32px' }}>
          {progress?.failed.length > 0 && (
            <div style={{ maxHeight: '90px', overflowY: 'auto', marginBottom: '10px' }}>
              {progress.failed.map(f => (
                <p key={f.id} style={{ fontFamily: font, fontSize: '12px', color: '#b05a5a' }}>Book {f.id}: {f.message}</p>
              ))}
            </div>
          )}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
            <div style={{ fontFamily: font, fontSize: '12px', color: colors.muted, lineHeight: 1.5 }}>
              {running ? `Done: ${progress.done} of ${progress.total}` : 'Added as free, published books.'}
              {!running && selected.size > 0 && <><br /><button onClick={() => setSelected(new Set())} style={linkButton}>Clear selection</button></>}
            </div>
            <button onClick={() => importBooks([...selected])} disabled={running || !selected.size} style={{
              ...pill, backgroundColor: accent, color: colors.bg, flexShrink: 0, display: 'flex', alignItems: 'center', gap: '8px',
              cursor: running ? 'wait' : selected.size ? 'pointer' : 'default', opacity: running || !selected.size ? 0.5 : 1,
            }}>
              {running && <Loader2 size={14} className="spin" />}
              {running ? 'Importing' : selected.size ? `Import ${selected.size}` : 'Import'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default GutenbergImport
