import usePreferences, { FONTS, FONT_SIZE, LINE_HEIGHTS, PAGE_WIDTHS } from '../../store/preferencesStore'
import useAuthStyles from '../../hooks/useAuthStyles'
import { Button, Choice, Row, Section } from './ui'

const toOptions = (object) => Object.entries(object).map(([value, { label, family }]) => ({ value, label, family }))

export function AppearanceSection() {
  const { preferences, update } = usePreferences()
  return (
    <Section title="Appearance">
      <Row label="Theme">
        <Choice label="Theme" value={preferences.theme} onChange={theme => update({ theme })}
          options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'auto', label: 'Same as device' }]} />
      </Row>
    </Section>
  )
}

export function ReadingSection() {
  const { colors } = useAuthStyles()
  const { preferences, update } = usePreferences()
  const { fontSize, font, lineHeight, pageWidth } = preferences
  return (
    <Section title="Reading" note="Used in every book you open.">
      <Row label="Text size">
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', color: colors.text, fontFamily: 'Manrope, sans-serif', fontSize: '14px' }}>
          <Button aria-label="Smaller text" disabled={fontSize <= FONT_SIZE.min} onClick={() => update({ fontSize: fontSize - FONT_SIZE.step })}>A-</Button>
          <span data-testid="font-size">{fontSize}</span>
          <Button aria-label="Larger text" disabled={fontSize >= FONT_SIZE.max} onClick={() => update({ fontSize: fontSize + FONT_SIZE.step })}>A+</Button>
        </div>
      </Row>
      <Row label="Font"><Choice label="Font" value={font} options={toOptions(FONTS)} onChange={font => update({ font })} /></Row>
      <Row label="Line spacing"><Choice label="Line spacing" value={lineHeight} options={LINE_HEIGHTS} onChange={lineHeight => update({ lineHeight })} /></Row>
      <Row label="Page width" note="For computers and tablets."><Choice label="Page width" value={pageWidth} options={toOptions(PAGE_WIDTHS)} onChange={pageWidth => update({ pageWidth })} /></Row>
      <div aria-label="Preview" style={{ backgroundColor: colors.bg, border: `1px solid ${colors.border}`, borderRadius: '12px', padding: '20px' }}>
        <p data-testid="preview" style={{ maxWidth: PAGE_WIDTHS[pageWidth].pixels, margin: '0 auto', fontFamily: FONTS[font].family, fontSize: `${fontSize}px`, lineHeight, color: colors.text }}>
          It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife.
        </p>
      </div>
    </Section>
  )
}
