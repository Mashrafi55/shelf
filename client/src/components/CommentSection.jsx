import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import axios from 'axios'
import toast from 'react-hot-toast'
import useAuthStore from '../store/authStore'
import useAuthStyles from '../hooks/useAuthStyles'
import useConfig from '../hooks/useConfig'
import { API } from '../constants'

const font = 'Manrope, sans-serif'
const MAX = 1000

const linkButton = (accent) => ({
  background: 'none', border: 'none', cursor: 'pointer', padding: '4px 0',
  fontFamily: font, fontSize: '12px', color: accent, textDecoration: 'underline',
})

// onSave(text) resolves to true when it was saved
function CommentForm({ label, button, initial = '', autoFocus, onSave, onCancel }) {
  const { colors, accent } = useAuthStyles()
  const [text, setText] = useState(initial)
  const [busy, setBusy] = useState(false)
  const blocked = busy || !text.trim()

  const submit = async (e) => {
    e.preventDefault()
    if (blocked) return
    setBusy(true)
    if (await onSave(text)) setText('')
    setBusy(false)
  }

  return (
    <form onSubmit={submit}>
      <textarea aria-label={label} placeholder={label} value={text} onChange={e => setText(e.target.value)} maxLength={MAX} rows={3} autoFocus={autoFocus}
        style={{
          width: '100%', backgroundColor: colors.card, resize: 'vertical', border: `1px solid ${colors.border}`, borderRadius: '12px',
          padding: '14px', fontFamily: font, fontSize: '16px', lineHeight: 1.5, color: colors.text,
        }} />
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginTop: '8px' }}>
        <button type="submit" disabled={blocked} style={{
          backgroundColor: accent, color: colors.bg, border: 'none', borderRadius: '999px', padding: '10px 24px',
          fontFamily: font, fontSize: '13px', fontWeight: 700, cursor: blocked ? 'not-allowed' : 'pointer', opacity: blocked ? 0.5 : 1,
        }}>{button}</button>
        {onCancel && <button type="button" onClick={onCancel} style={linkButton(accent)}>Cancel</button>}
        {text.length > MAX - 200 && <span style={{ marginLeft: 'auto', fontFamily: font, fontSize: '12px', color: colors.muted }}>{MAX - text.length} left</span>}
      </div>
    </form>
  )
}

// actions = { canWrite, user, add, edit, remove }
function Comment({ comment, actions }) {
  const { colors, accent } = useAuthStyles()
  const [open, setOpen] = useState(null) // 'reply' | 'edit'
  const { user, canWrite } = actions
  const isMine = !!user && comment.user?._id === user._id
  const button = linkButton(accent)
  const close = () => setOpen(null)
  const closeIf = (saved) => { if (saved) close(); return saved }

  return (
    <article>
      {comment.deleted ? (
        <p style={{ fontFamily: font, fontSize: '14px', fontStyle: 'italic', color: colors.muted }}>Comment deleted</p>
      ) : <>
        <p style={{ fontFamily: font, fontSize: '14px', color: colors.text, overflowWrap: 'anywhere' }}>
          <strong>{comment.user?.name || 'Former reader'}</strong>{isMine && ' (you)'}
          <span style={{ color: colors.muted, fontSize: '12px' }}>
            {' · '}{new Date(comment.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}{comment.editedAt && ' · edited'}
          </span>
        </p>
        {open === 'edit' ? (
          <div style={{ marginTop: '8px' }}>
            <CommentForm label="Edit your comment" button="Save" initial={comment.text} autoFocus onCancel={close}
              onSave={async text => closeIf(await actions.edit(comment, text))} />
          </div>
        ) : (
          <p style={{ fontFamily: font, fontSize: '15px', lineHeight: 1.6, color: colors.text, marginTop: '4px', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{comment.text}</p>
        )}
        {open !== 'edit' && (
          <div style={{ display: 'flex', gap: '16px', marginTop: '4px' }}>
            {canWrite && !comment.parent && <button onClick={() => setOpen('reply')} style={button}>Reply</button>}
            {canWrite && isMine && <button onClick={() => setOpen('edit')} style={button}>Edit</button>}
            {(isMine || user?.role === 'admin') && <button onClick={() => actions.remove(comment)} style={button}>{isMine ? 'Delete' : 'Remove'}</button>}
          </div>
        )}
      </>}
      {open === 'reply' && (
        <div style={{ marginTop: '12px' }}>
          <CommentForm label={`Reply to ${comment.user?.name || 'this comment'}`} button="Reply" autoFocus onCancel={close}
            onSave={async text => closeIf(await actions.add(text, comment._id))} />
        </div>
      )}
      {comment.replies?.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', marginTop: '20px', paddingLeft: '20px', borderLeft: `2px solid ${colors.border}` }}>
          {comment.replies.map(reply => <Comment key={reply._id} comment={reply} actions={actions} />)}
        </div>
      )}
    </article>
  )
}

// Comments and replies under a book. Anyone can read them; signed-in readers can write.
function CommentSection({ bookId }) {
  const { colors, accent, text: textStyle } = useAuthStyles()
  const user = useAuthStore(s => s.user)
  const config = useConfig()
  const [data, setData] = useState(null) // { comments, total, hasMore }
  const [failed, setFailed] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)

  // same rule as the server: a confirmed email is needed once the server can send emails
  const unconfirmed = user?.emailVerified === false && config?.emailReady !== false
  const token = user?.token
  const fetchPage = useCallback(async (before) => {
    const { data: page } = await axios.get(`${API}/books/${bookId}/comments`, {
      params: before ? { before } : {}, headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
    return page
  }, [bookId, token])

  useEffect(() => {
    let cancelled = false
    fetchPage().then(
      page => { if (!cancelled) { setData(page); setFailed(false) } },
      () => { if (!cancelled) setFailed(true) }
    )
    return () => { cancelled = true }
  }, [fetchPage])

  const loadMore = async () => {
    setLoadingMore(true)
    try {
      const page = await fetchPage(data.comments.at(-1)._id)
      setData(d => ({ ...page, comments: [...d.comments, ...page.comments] }))
    } catch {
      toast.error('Could not load more comments')
    } finally {
      setLoadingMore(false)
    }
  }

  // sends one change, then updates what is on screen. Resolves to true when it worked.
  const send = async (method, path, body, update) => {
    try {
      const { data: answer } = await axios({ method, url: `${API}/books/${bookId}/comments${path}`, data: body, headers: { Authorization: `Bearer ${token}` } })
      setData(d => update(d, answer))
      return true
    } catch (error) {
      toast.error(error.response?.data?.message || 'Something went wrong')
      return false
    }
  }

  const actions = {
    user,
    canWrite: !!user && !unconfirmed,
    add: (text, parent) => send('post', '', { text, parent }, (d, added) => ({
      ...d,
      total: d.total + 1,
      comments: parent
        ? d.comments.map(c => (c._id === parent ? { ...c, replies: [...c.replies, added] } : c))
        : [{ ...added, replies: [] }, ...d.comments],
    })),
    edit: ({ _id }, text) => send('put', `/${_id}`, { text }, (d, saved) => {
      const change = c => (c._id === _id ? { ...c, text: saved.text, editedAt: saved.editedAt } : c)
      return { ...d, comments: d.comments.map(c => ({ ...change(c), replies: c.replies.map(change) })) }
    }),
    remove: ({ _id }) => confirm('Delete this comment?') && send('delete', `/${_id}`, undefined, d => ({
      ...d,
      total: d.total - 1,
      comments: d.comments
        .map(c => (c._id === _id ? { ...c, deleted: true, text: '', user: null } : { ...c, replies: c.replies.filter(r => r._id !== _id) }))
        .filter(c => !c.deleted || c.replies.length),
    })),
  }

  return (
    <section aria-label="Comments" style={{ borderTop: `1px solid ${colors.border}`, paddingTop: '48px', marginTop: '48px' }}>
      <h2 style={{ fontFamily: 'Newsreader, serif', fontSize: '32px', color: colors.text, marginBottom: '24px', fontWeight: 400 }}>
        Comments{data?.total > 0 && ` (${data.total})`}
      </h2>

      <div style={{ maxWidth: '720px', display: 'flex', flexDirection: 'column', gap: '28px' }}>
        {!user && <p style={textStyle}><Link to="/login" style={{ color: accent }}>Log in</Link> to write a comment.</p>}
        {unconfirmed && <p style={textStyle}>Confirm your email to write a comment.</p>}
        {actions.canWrite && data && <CommentForm label="Write a comment" button="Post comment" onSave={text => actions.add(text)} />}

        {failed && !data && <p style={textStyle}>Could not load comments. Please refresh in a moment.</p>}
        {data?.comments.length === 0 && <p style={textStyle}>No comments yet.</p>}
        {data?.comments.map(comment => <Comment key={comment._id} comment={comment} actions={actions} />)}
        {data?.hasMore && (
          <button onClick={loadMore} disabled={loadingMore} style={{ ...linkButton(accent), alignSelf: 'flex-start', fontSize: '14px' }}>
            {loadingMore ? 'Loading...' : 'Show older comments'}
          </button>
        )}
      </div>
    </section>
  )
}

export default CommentSection
