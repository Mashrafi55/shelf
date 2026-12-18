import { useState } from 'react'
import { GENRES } from '../../constants'
import useAuthStyles from '../../hooks/useAuthStyles'
import useAccountAction from './useAccountAction'
import { Button, Section } from './ui'

function InterestsSection({ account, reload }) {
  const { colors, accent } = useAuthStyles()
  const { run, busy } = useAccountAction(reload)
  const [genres, setGenres] = useState(account.genres)
  const toggle = (genre) => setGenres(list => list.includes(genre) ? list.filter(g => g !== genre) : [...list, genre])
  const changed = [...genres].sort().join() !== [...account.genres].sort().join()

  return (
    <Section title="Interests" note="Used for the books recommended on your home page.">
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        {GENRES.map(genre => {
          const active = genres.includes(genre)
          return (
            <button key={genre} type="button" aria-pressed={active} onClick={() => toggle(genre)} style={{
              padding: '8px 14px', borderRadius: '999px', cursor: 'pointer', fontFamily: 'Manrope, sans-serif', fontSize: '13px', fontWeight: active ? 700 : 500,
              backgroundColor: active ? accent : 'transparent', color: active ? colors.bg : colors.text, border: `1px solid ${active ? accent : colors.border}`,
            }}>{genre}</button>
          )
        })}
      </div>
      <div><Button disabled={busy || !changed} onClick={() => run('put', 'genres', { genres }, 'Interests updated')}>Save interests</Button></div>
    </Section>
  )
}

export default InterestsSection
