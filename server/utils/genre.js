// Picks one of Shelf's genres for a Gutenberg book from Gutenberg's own categories,
// using the book's subject headings when the categories are missing or too broad.

const FICTION = ['Novels', 'Historical Novels', 'Short Stories', 'Plays/Films/Dramas', 'Romance', 'Adventure', 'Science-Fiction & Fantasy', 'Crime, Thrillers and Mystery']

// checked in order, for books that are not fiction
const NON_FICTION = [
  ['Politics', /^Politics$|^Law /, /\bpolitic|\bgovernment\b/],
  ['Philosophy', /^Philosophy/, /\bphilosoph|\bethics\b/],
  ['Biography', /^Biographies$/, /\b(auto)?biograph|\bmemoirs?\b|\bdiaries\b/],
  ['Psychology', /^Psychiatry/, /\bpsycholog/],
  ['Religion', /^Religion/, /\breligio|\bchristian|\bbible\b|\bislam|\bbuddhis|\bhindu/],
  ['Business', /^Business|^Economics$/, /\beconomics\b|\bbusiness\b/],
  ['Self-Help', /^$/, /\bself-help\b|\bconduct of life\b|\bsuccess\b/],
  ['Technology', /^Engineering/, /\btechnology\b|\bengineering\b/],
  ['Science', /^Science - |^Mathematics$|^Nature|^Health/, /\bscience\b|\bmathematics\b|\bbiology\b|\bphysics\b|\bnatural history\b/],
  ['Art', /^Art$|^Architecture$|^Music$/, /\barts?\b|\bpainting\b|\barchitecture\b|\bmusic\b/],
  ['Travel', /^Travel/, /\btravel\b|\bvoyages?\b/],
  ['History', /^History - |^Archaeology/, /\bhistory\b/],
]

const pickGenre = (categories = [], subjects = []) => {
  const has = (name) => categories.includes(name)
  const topics = subjects.map(s => s.toLowerCase()).filter(s => !s.includes('history and criticism')).join(' | ')
  const fiction = FICTION.some(has) || /\bfiction\b|\bdrama\b|\btales\b|\bstories\b/.test(topics)

  if (fiction && /\bhorror\b/.test(topics)) return 'Thriller'
  if (has('Crime, Thrillers and Mystery') || /\bdetective and mystery\b/.test(topics)) return 'Mystery'
  if (!has('Novels') && !has('Plays/Films/Dramas') && (has('Poetry') || /\bpoetry\b|\bpoems\b/.test(topics))) return 'Poetry'
  if (has('Science-Fiction & Fantasy') || has('Mythology, Legends & Folklore') || /\bfantasy\b|\bfairy tales\b/.test(topics)) return 'Fantasy'
  if (has('Romance') || /\blove stories\b|\bcourtship -- fiction\b/.test(topics)) return 'Romance'
  if (fiction) return has('Classics of Literature') ? 'Classic' : 'Fiction'

  const byCategory = NON_FICTION.find(([, category]) => categories.some(c => category.test(c)))
  if (byCategory) return byCategory[0]
  const bySubject = NON_FICTION.find(([, , subject]) => subject.test(topics))
  if (bySubject) return bySubject[0]
  if (has('Classics of Literature')) return 'Classic'
  return categories.length || topics ? 'Non-Fiction' : 'Fiction'
}

module.exports = { pickGenre }
