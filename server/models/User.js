const mongoose = require('mongoose')
const bcrypt = require('bcryptjs')

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  // accounts made with Google have no password until the user adds one
  password: { type: String, required: function () { return !this.googleId } },
  googleId: { type: String, unique: true, sparse: true },
  tokenVersion: { type: Number, default: 0 }, // raise it to sign out every device
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  readingMode: { type: String, enum: ['auto', 'light', 'dark'], default: 'auto' },
  genres: [{ type: String }],
  favourites: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Book' }],
  readingProgress: [{
    book: { type: mongoose.Schema.Types.ObjectId, ref: 'Book' },
    lastPage: { type: Number, default: 1 },
    updatedAt: { type: Date, default: Date.now }
  }],
  onboardingComplete: { type: Boolean, default: false },
  emailVerified: { type: Boolean, default: false },
  pendingEmail: { type: String, lowercase: true }, // new address, waiting to be confirmed
  emailVerifySentAt: { type: Date },
  emailVerifyToken: { type: String, select: false },
  emailVerifyExpires: { type: Date, select: false },
  passwordResetToken: { type: String, select: false },
  passwordResetExpires: { type: Date, select: false },
}, { timestamps: true })

userSchema.pre('save', async function() {
  if (!this.isModified('password') || !this.password) return
  this.password = await bcrypt.hash(this.password, 12)
})

userSchema.methods.matchPassword = async function(enteredPassword) {
  return !!this.password && await bcrypt.compare(enteredPassword, this.password)
}

module.exports = mongoose.model('User', userSchema)