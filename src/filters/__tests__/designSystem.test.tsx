import { describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import type { Field, RuleGroupType, ValueEditorProps } from 'react-querybuilder'
import { presetToValue } from '..'
import { Harness, ruleValueEl } from '../../test/harness'

// A fake "design-system" ValueEditor built from NON-native markup (div/button),
// standing in for a compat-package editor (AntD/MUI/…). Proves every control is
// routed through the injected base editor.
function ThemedEditor(props: ValueEditorProps) {
  return (
    <div data-testid="themed-editor" data-type={String(props.type)} data-inputtype={String(props.inputType)} data-field={props.field}>
      {props.type === 'select' && Array.isArray(props.values)
        ? (props.values as { name: string; label: string }[]).map((o) => (
            <button key={o.name} type="button" data-testid={`themed-opt-${o.name}`} onClick={() => props.handleOnChange(o.name)}>
              {o.label}
            </button>
          ))
        : null}
    </div>
  )
}

const baseFields: Field[] = [
  { name: 'firstName', label: 'First Name' },
  { name: 'createdAt', label: 'Created At' },
]
const config = { datePresets: [{ name: 'createdAt', defaultPreset: 'lastNDays' as const, defaultDays: 7 }] }
const q = (field: string, operator: string, value: unknown): RuleGroupType => ({ combinator: 'and', rules: [{ field, operator, value }] })

describe('every control routes through the injected base editor', () => {
  it('ordinary-field fallback uses the themed editor', () => {
    render(<Harness baseFields={baseFields} config={config} baseValueEditor={ThemedEditor} initialQuery={q('firstName', '=', 'x')} />)
    expect(screen.getByTestId('themed-editor')).toHaveAttribute('data-field', 'firstName')
  })

  it('preset selector and numeric input use the themed editor', () => {
    render(
      <Harness baseFields={baseFields} config={config} baseValueEditor={ThemedEditor} initialQuery={q('createdAt', 'between', presetToValue('lastNDays', 7))} />,
    )
    const themed = within(ruleValueEl()).getAllByTestId('themed-editor')
    expect(themed.map((t) => t.getAttribute('data-type'))).toContain('select')
    expect(themed.map((t) => t.getAttribute('data-inputtype'))).toContain('number')
  })

  it('named-preset path renders no native select/input controls', () => {
    render(
      <Harness baseFields={baseFields} config={config} baseValueEditor={ThemedEditor} initialQuery={q('createdAt', 'between', presetToValue('lastNDays', 7))} />,
    )
    expect(ruleValueEl().querySelector('select')).toBeNull()
    expect(ruleValueEl().querySelector('input')).toBeNull()
  })

  it('custom relative-range editor inherits the themed editor via the datetime provider', () => {
    const custom = [
      { mode: 'relative', anchor: 'now', offset: -3, unit: 'week' },
      { mode: 'relative', anchor: 'now', offset: 0, unit: 'day' },
    ]
    render(<Harness baseFields={baseFields} config={config} baseValueEditor={ThemedEditor} initialQuery={q('createdAt', 'between', custom)} />)
    // The preset selector plus the relative editor's numeric offset(s) all render
    // via the inherited themed editor (proving the provider inheritance path).
    const themed = within(ruleValueEl()).getAllByTestId('themed-editor')
    expect(themed.length).toBeGreaterThan(1)
    expect(themed.some((t) => t.getAttribute('data-inputtype') === 'number')).toBe(true)
  })
})

describe('reusable extension source contains no native select/input/option', () => {
  it('scans src/filters source', () => {
    const sources = import.meta.glob('../*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
    const offenders = Object.entries(sources)
      .filter(([, src]) => /<\s*(select|input|option)\b/i.test(src))
      .map(([path]) => path)
    expect(offenders).toEqual([])
    expect(Object.keys(sources).length).toBeGreaterThan(0)
  })
})
