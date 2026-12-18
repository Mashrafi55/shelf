const { z } = require('zod')

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id')
const text = (max) => z.string().trim().max(max)

const register = z.object({
  name: text(60).min(1, 'Name is required'),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email('Invalid email')),
  // bcrypt only uses the first 72 bytes
  password: z.string().min(8, 'Password must be at least 8 characters').max(72, 'Password is too long'),
})

// login does not enforce the length rule so older, shorter passwords still work
const login = z.object({
  email: z.string().trim().toLowerCase().max(254),
  password: z.string().min(1, 'Password is required').max(200),
})

const googleLogin = z.object({ credential: z.string().min(1).max(5000) })

const tokenOnly = z.object({ token: z.string().regex(/^[a-f\d]{64}$/i, 'Invalid or expired link') })
const forgotPassword = z.object({ email: z.string().trim().toLowerCase().max(254) })
const resetPassword = tokenOnly.extend({
  password: z.string().min(8, 'Password must be at least 8 characters').max(72, 'Password is too long'),
})

const comment = z.object({
  text: text(1000).min(1, 'Write something first'),
  parent: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid comment').optional(),
})

const review = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: text(2000).optional(),
})

const bookmark = z.object({
  bookId: objectId,
  pageNumber: z.coerce.number().int().min(1),
  note: text(500).optional(),
})

const libraryStatus = z.object({
  status: z.enum(['reading', 'completed', 'on_hold', 'plan_to_read', 'dropped']),
})

const progress = z.object({
  bookId: objectId,
  lastPage: z.coerce.number().int().min(1),
})

const profile = z.object({
  name: text(60).min(1).optional(),
  preferences: z.object({
    theme: z.enum(['auto', 'light', 'dark']),
    fontSize: z.number().int().min(14).max(28),
    font: z.enum(['newsreader', 'manrope', 'georgia']),
    lineHeight: z.number().min(1.4).max(2.4),
    pageWidth: z.enum(['narrow', 'normal', 'wide']),
  }).partial().optional(),
})

// the password, or a fresh Google login, shown again before a sensitive change
const identity = z.object({
  currentPassword: z.string().max(200).optional(),
  credential: z.string().max(5000).optional(),
})
const changeEmail = identity.extend({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email('Invalid email')),
})

const changePassword = identity.extend({
  newPassword: z.string().min(8, 'Password must be at least 8 characters').max(72, 'Password is too long'),
})

const genres = z.object({
  genres: z.array(text(40).min(1)).max(30),
})

const pageSchema = z.object({
  pageNumber: z.coerce.number().int().optional(),
  chapterTitle: text(200).optional(),
  chapterNumber: text(50).optional(),
  content: z.string().max(200000).optional(),
})

// Only these fields can be set on a book — stats like purchaseCount are not editable
const bookFields = z.object({
  title: text(200).min(1),
  author: text(200).min(1),
  description: z.string().trim().min(1).max(5000),
  coverImage: text(8000).min(1), // generated covers are inline SVG data URIs (~1.6 KB)
  genre: text(60).min(1),
  price: z.coerce.number().min(0).max(100000),
  isFree: z.boolean().optional(),
  freePreviewPages: z.coerce.number().int().min(0).max(1000).optional(),
  bookType: z.enum(['custom', 'gutenberg', 'uploaded']).optional(),
  gutenbergId: z.coerce.string().regex(/^\d*$/, 'Invalid Gutenberg id').optional(),
  totalPages: z.coerce.number().int().min(0).optional(),
  frontPages: z.coerce.number().int().min(0).optional(),
  pages: z.array(pageSchema).max(5000).optional(),
  isPublished: z.boolean().optional(),
})

const addBook = bookFields
const editBook = bookFields.partial()

module.exports = { googleLogin, identity, changeEmail, changePassword, tokenOnly, forgotPassword, resetPassword, register, login, comment, review, bookmark, libraryStatus, progress, profile, genres, addBook, editBook }
