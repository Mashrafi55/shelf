import useAuthStyles from '../../hooks/useAuthStyles'

const font = 'Manrope, sans-serif'

export function Section({ title, note, children }) {
  const { colors } = useAuthStyles()
  return (
    <section style={{ backgroundColor: colors.card, borderRadius: '16px', padding: 'clamp(20px, 5vw, 32px)', border: `1px solid ${colors.border}`, marginBottom: '24px' }}>
      <h2 style={{ fontSize: '24px', fontWeight: 400, color: colors.text, marginBottom: note ? '4px' : '20px' }}>{title}</h2>
      {note && <p style={{ fontFamily: font, fontSize: '13px', color: colors.muted, marginBottom: '20px', lineHeight: 1.6 }}>{note}</p>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>{children}</div>
    </section>
  )
}

// a label with a short explanation on the left and its control on the right (below it on phones)
export function Row({ label, note, children }) {
  const { colors } = useAuthStyles()
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px 24px' }}>
      <div style={{ flex: '1 1 200px', minWidth: 0 }}>
        <p style={{ fontFamily: font, fontSize: '15px', fontWeight: 600, color: colors.text, overflowWrap: 'anywhere' }}>{label}</p>
        {note && <p style={{ fontFamily: font, fontSize: '13px', color: colors.muted, lineHeight: 1.5, marginTop: '2px' }}>{note}</p>}
      </div>
      {children}
    </div>
  )
}

export function Button({ danger, filled, style, ...props }) {
  const { colors, accent } = useAuthStyles()
  const color = danger ? '#b05a5a' : accent
  return (
    <button type="button" {...props} style={{
      backgroundColor: filled ? color : 'transparent', color: filled ? colors.bg : color, border: `1px solid ${color}`,
      borderRadius: '999px', padding: '10px 20px', fontFamily: font, fontSize: '13px', fontWeight: 700,
      cursor: props.disabled ? 'not-allowed' : 'pointer', opacity: props.disabled ? 0.5 : 1, ...style,
    }} />
  )
}

// options: [{ value, label }]
export function Choice({ label, value, options, onChange }) {
  const { colors, accent } = useAuthStyles()
  return (
    <div role="radiogroup" aria-label={label} style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
      {options.map(option => {
        const active = option.value === value
        return (
          <button key={option.value} type="button" role="radio" aria-checked={active} onClick={() => onChange(option.value)} style={{
            padding: '10px 16px', borderRadius: '999px', cursor: 'pointer', fontFamily: option.family || font, fontSize: '13px', fontWeight: active ? 700 : 500,
            backgroundColor: active ? accent : 'transparent', color: active ? colors.bg : colors.text, border: `1px solid ${active ? accent : colors.border}`,
          }}>{option.label}</button>
        )
      })}
    </div>
  )
}

export function Field({ id, label, ...props }) {
  const { label: labelStyle, input } = useAuthStyles()
  return (
    <div>
      <label htmlFor={id} style={labelStyle}>{label}</label>
      <input id={id} {...props} style={input} />
    </div>
  )
}
