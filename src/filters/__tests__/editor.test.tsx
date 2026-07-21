import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Field, RuleGroupType } from 'react-querybuilder'
import { presetToValue } from '..'
import { Harness, ruleValueEl } from '../../test/harness'

const baseFields: Field[] = [{ name: 'createdAt', label: 'Created At' }]
const config = { datePresets: [{ name: 'createdAt', defaultPreset: 'lastNDays' as const, defaultDays: 7 }] }
const q = (value: unknown): RuleGroupType => ({ combinator: 'and', rules: [{ field: 'createdAt', operator: 'between', value }] })

const presetSelect = () => within(ruleValueEl()).getAllByRole('combobox')[0] as HTMLSelectElement
const daysInput = () => ruleValueEl().querySelector('input[type="number"]') as HTMLInputElement | null
const lastValue = (m: ReturnType<typeof vi.fn>) => ((m.mock.calls.at(-1)![0] as RuleGroupType).rules[0] as { value: unknown }).value

describe('dynamic rendering', () => {
  it('shows the numeric input only for lastNDays', async () => {
    const user = userEvent.setup()
    render(<Harness baseFields={baseFields} config={config} initialQuery={q(presetToValue('lastNDays', 7))} />)
    expect(presetSelect().value).toBe('lastNDays')
    expect(daysInput()).toBeInTheDocument()
    await user.selectOptions(presetSelect(), 'currentMonth')
    expect(daysInput()).not.toBeInTheDocument()
    await user.selectOptions(presetSelect(), 'lastNDays')
    expect(daysInput()).toBeInTheDocument()
  })
})

describe('numeric draft editing', () => {
  it('allows clearing "30" and typing "7"; commits canonical on blur', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness baseFields={baseFields} config={config} initialQuery={q(presetToValue('lastNDays', 30))} onChange={onChange} />)
    const input = daysInput()!
    await user.clear(input)
    expect(input).toHaveValue(null) // temporary empty draft is allowed
    await user.type(input, '7')
    expect(input).toHaveValue(7)
    fireEvent.blur(input)
    expect(lastValue(onChange)).toEqual(presetToValue('lastNDays', 7))
  })

  it('rejects invalid input on commit and keeps the last canonical value', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness baseFields={baseFields} config={config} initialQuery={q(presetToValue('lastNDays', 30))} onChange={onChange} />)
    const input = daysInput()!
    await user.clear(input)
    await user.type(input, '0') // below min
    fireEvent.blur(input)
    // Never corrupted to the invalid value: display reverts and every committed
    // value (if any) remains the valid canonical 30-day range.
    expect(daysInput()).toHaveValue(30)
    for (const [qq] of onChange.mock.calls) {
      expect(((qq as RuleGroupType).rules[0] as { value: unknown }).value).toEqual(presetToValue('lastNDays', 30))
    }
  })

  it('does not lose focus while typing multiple digits', async () => {
    const user = userEvent.setup()
    render(<Harness baseFields={baseFields} config={config} initialQuery={q(presetToValue('lastNDays', 1))} />)
    const input = daysInput()!
    input.focus()
    await user.clear(input)
    await user.type(input, '123')
    expect(document.activeElement).toBe(daysInput())
    expect(daysInput()).toHaveValue(123)
  })
})

describe('preset switching writes canonical bounds', () => {
  it('switching presets immediately writes canonical value', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness baseFields={baseFields} config={config} initialQuery={q(presetToValue('lastNDays', 7))} onChange={onChange} />)
    await user.selectOptions(presetSelect(), 'currentMonth')
    expect(lastValue(onChange)).toEqual(presetToValue('currentMonth', 0))
    await user.selectOptions(presetSelect(), 'previousYear')
    expect(lastValue(onChange)).toEqual(presetToValue('previousYear', 0))
  })

  it('returning to lastNDays resets N to defaultDays', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness baseFields={baseFields} config={config} initialQuery={q(presetToValue('lastNDays', 30))} onChange={onChange} />)
    await user.selectOptions(presetSelect(), 'currentMonth')
    await user.selectOptions(presetSelect(), 'lastNDays')
    expect(lastValue(onChange)).toEqual(presetToValue('lastNDays', 7))
  })
})

describe('persisted and custom values are preserved', () => {
  // The relative editor may idempotently re-emit its value on mount; the
  // guarantee is that the value is PRESERVED (never rewritten to a different one).
  const assertPreserved = (onChange: ReturnType<typeof vi.fn>, original: unknown) => {
    for (const [qq] of onChange.mock.calls) {
      expect(((qq as RuleGroupType).rules[0] as { value: unknown }).value).toEqual(original)
    }
  }

  it('a persisted preset no longer enabled is shown as custom, value preserved', () => {
    const onChange = vi.fn()
    const original = presetToValue('previousYear', 0)
    const enabledConfig = { datePresets: [{ name: 'createdAt', presets: ['lastNDays', 'currentMonth'] as const }] }
    render(<Harness baseFields={baseFields} config={enabledConfig} initialQuery={q(original)} onChange={onChange} />)
    expect(presetSelect().value).toBe('custom')
    expect(within(ruleValueEl()).getAllByRole('combobox').length).toBeGreaterThan(1) // relative editor present
    assertPreserved(onChange, original)
  })

  it('an unknown but valid relative range is delegated and preserved', () => {
    const onChange = vi.fn()
    const custom = [
      { mode: 'relative', anchor: 'now', offset: -3, unit: 'week' },
      { mode: 'relative', anchor: 'now', offset: 0, unit: 'day' },
    ]
    render(<Harness baseFields={baseFields} config={config} initialQuery={q(custom)} onChange={onChange} />)
    expect(presetSelect().value).toBe('custom')
    assertPreserved(onChange, custom)
  })

  it('a malformed range does not crash rendering', () => {
    expect(() =>
      render(<Harness baseFields={baseFields} config={config} initialQuery={q(['x', 'y'])} />),
    ).not.toThrow()
    expect(presetSelect().value).toBe('custom')
  })
})
