import { Link } from 'react-router-dom'
import { BookOpen } from 'lucide-react'
import useOfflineBooks from '../hooks/useOfflineBooks'
import useAuthStyles from '../hooks/useAuthStyles'
import { removeOfflineBook } from '../utils/offlineBooks'
import { Button } from './settings/ui'

const megabytes = (bytes) => `${Math.max(0.1, bytes / 1024 / 1024).toFixed(1)} MB`

// The books saved on this device, with their size and a remove button
function OfflineBooks() {
  const { colors, text } = useAuthStyles()
  const books = useOfflineBooks()
  if (!books) return null
  if (!books.length) return <p style={text}>No books saved yet. Open a book and choose "Save offline".</p>

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <p style={text}>{books.length} {books.length === 1 ? 'book' : 'books'}, {megabytes(books.reduce((sum, b) => sum + b.size, 0))} used</p>
      {books.map(({ id, book, cover, size }) => (
        <div key={id} style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <Link to={`/read/${id}`} style={{ display: 'flex', alignItems: 'center', gap: '14px', flex: 1, minWidth: 0, textDecoration: 'none' }}>
            <span style={{ width: '44px', height: '66px', flexShrink: 0, borderRadius: '4px', overflow: 'hidden', backgroundColor: colors.border, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {cover ? <img src={cover} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <BookOpen size={16} color={colors.muted} />}
            </span>
            <span style={{ minWidth: 0 }}>
              <span style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', fontFamily: 'Newsreader, serif', fontSize: '17px', color: colors.text }}>{book.title}</span>
              <span style={{ fontFamily: 'Manrope, sans-serif', fontSize: '12px', color: colors.muted }}>{book.author} · {megabytes(size)}</span>
            </span>
          </Link>
          <Button aria-label={`Remove ${book.title}`} onClick={() => removeOfflineBook(id)}>Remove</Button>
        </div>
      ))}
    </div>
  )
}

export default OfflineBooks
