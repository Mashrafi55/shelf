import axios from 'axios'
import { API } from '../constants'

// Books saved on this device for reading without internet (IndexedDB).
//   books:    { id, userId, savedAt, size, cover, book, chapters, pages }
//   progress: { id, userId, lastPage, at, synced }
const openDatabase = () => new Promise((resolve, reject) => {
  const request = indexedDB.open('shelf-offline', 1)
  request.onupgradeneeded = () => {
    request.result.createObjectStore('books', { keyPath: 'id' })
    request.result.createObjectStore('progress', { keyPath: 'id' })
  }
  request.onsuccess = () => resolve(request.result)
  request.onerror = () => reject(request.error)
})

// runs action(store) and resolves with its result once the change is safely written
const withStore = async (name, mode, action) => {
  const db = await openDatabase()
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(name, mode)
      const request = action(transaction.objectStore(name))
      transaction.oncomplete = () => resolve(request?.result)
      transaction.onerror = transaction.onabort = () => reject(transaction.error)
    })
  } finally {
    db.close()
  }
}

const changed = () => window.dispatchEvent(new Event('offline-books'))
const auth = (user) => ({ headers: { Authorization: `Bearer ${user.token}` } })

export const isNetworkError = (error) => axios.isAxiosError(error) && !error.response

export const getOfflineBook = async (id, user) => {
  if (!user) return null
  const saved = await withStore('books', 'readonly', s => s.get(id)).catch(() => null)
  return saved?.userId === user._id ? saved : null
}

export const listOfflineBooks = async (user) => {
  if (!user) return []
  const all = await withStore('books', 'readonly', s => s.getAll()).catch(() => [])
  return all.filter(b => b.userId === user._id).sort((a, b) => b.savedAt - a.savedAt)
}

export const saveOfflineBook = async (id, user) => {
  const { data } = await axios.get(`${API}/books/${id}/offline`, auth(user))
  const size = new Blob([JSON.stringify(data)]).size
  await withStore('books', 'readwrite', s => s.put({ id, userId: user._id, savedAt: Date.now(), size, ...data }))
  // ask the browser not to clear saved books when the device runs low on space
  navigator.storage?.persist?.().catch(() => {})
  changed()
}

export const removeOfflineBook = async (id) => {
  await withStore('books', 'readwrite', s => s.delete(id))
  changed()
}

export const clearOfflineBooks = async () => {
  await withStore('books', 'readwrite', s => s.clear())
  await withStore('progress', 'readwrite', s => s.clear())
  changed()
}

export const getLocalProgress = async (id, user) => {
  const progress = await withStore('progress', 'readonly', s => s.get(id)).catch(() => null)
  return progress && progress.userId === user?._id ? progress : null
}

// a newer page turned while the request was running stays unsynced
const markSynced = async ({ id, at }) => {
  const current = await withStore('progress', 'readonly', s => s.get(id)).catch(() => null)
  if (current?.at === at) await withStore('progress', 'readwrite', s => s.put({ ...current, synced: true })).catch(() => {})
}

// Saves the page here first, then to the account. Without internet it is sent later by syncProgress.
export const saveProgress = async (id, lastPage, user) => {
  const entry = { id, userId: user._id, lastPage, at: Date.now() }
  await withStore('progress', 'readwrite', s => s.put({ ...entry, synced: false })).catch(() => {})
  await axios.put(`${API}/user/progress`, { bookId: id, lastPage }, auth(user))
  await markSynced(entry)
}

let syncing = null
export const syncProgress = (user) => {
  syncing ??= (async () => {
    const all = await withStore('progress', 'readonly', s => s.getAll()).catch(() => [])
    const waiting = all.filter(p => !p.synced && p.userId === user._id)
    if (!waiting.length) return
    const options = { ...auth(user), timeout: 5000 }
    const { data } = await axios.get(`${API}/user/profile`, options)
    for (const entry of waiting) {
      const onServer = data.readingProgress?.find(p => (p.book?._id || p.book) === entry.id)
      // read on another device since then: keep the newer one
      if (!onServer || new Date(onServer.updatedAt) < entry.at) {
        await axios.put(`${API}/user/progress`, { bookId: entry.id, lastPage: entry.lastPage }, options)
      }
      await markSynced(entry)
    }
  })().catch(() => {}).finally(() => { syncing = null }) // tried again next time
  return syncing
}
