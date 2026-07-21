import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Field, RuleGroupType } from 'react-querybuilder'
import { presetToValue } from '..'
import { Harness, ruleValueEl } from '../../test/harness'

const baseFields: Field[] = [{ name: 'createdAt', label: 'Created At' }]
const config = { datePresets: [{ name: 'createdAt', defaultPreset: 'lastNDays' as const, defaultDays: 7 }] }

function query(value: unknown): RuleGroupType {
  return { combinator: 'and', rules: [{ field: 'createdAt', operator: 'between', value }] }
}

function presetSelect(): HTMLSelectElement {
  // The preset selector is the first <select> in the value editor.
  return within(ruleValueEl()).getAllByRole('combobox')[0] as HTMLSelectElement
}
function daysInput(): HTMLInputElement | null {
  return ruleValueEl().querySelector('input[type="number"]')
}

describe('dynamic rendering', () => {
  it('shows the numeric input only for lastNDays', async () => {
    const user = userEvent.setup()
    render(<Harness baseFields={baseFields} config={config} initialQuery={query(presetToValue('lastNDays', 7))} />)
    expect(presetSelect().value).toBe('lastNDays')
    expect(daysInput()).toBeInTheDocument()
    expect(daysInput()).toHaveValue(7)

    await user.selectOptions(presetSelect(), 'currentMonth')
    expect(daysInput()).not.toBeInTheDocument()

    await user.selectOptions(presetSelect(), 'previousYear')
    expect(daysInput()).not.toBeInTheDocument()

    await user.selectOptions(presetSelect(), 'lastNDays')
    expect(daysInput()).toBeInTheDocument()
  })
})

describe('canonical state writes', () => {
  it('writes the canonical two-bound value when switching presets', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness baseFields={baseFields} config={config} initialQuery={query(presetToValue('lastNDays', 7))} onChange={onChange} />)

    await user.selectOptions(presetSelect(), 'currentMonth')
    let rule = (onChange.mock.calls.at(-1)![0] as RuleGroupType).rules[0]
    expect((rule as { value: unknown }).value).toEqual(presetToValue('currentMonth', 0))

    await user.selectOptions(presetSelect(), 'previousYear')
    rule = (onChange.mock.calls.at(-1)![0] as RuleGroupType).rules[0]
    expect((rule as { value: unknown }).value).toEqual(presetToValue('previousYear', 0))
  })

  it('resets N to the default when returning to lastNDays (deliberate, documented)', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness baseFields={baseFields} config={config} initialQuery={query(presetToValue('lastNDays', 30))} onChange={onChange} />)
    // 30 -> currentMonth -> back to lastNDays should reset to default (7)
    await user.selectOptions(presetSelect(), 'currentMonth')
    await user.selectOptions(presetSelect(), 'lastNDays')
    const rule = (onChange.mock.calls.at(-1)![0] as RuleGroupType).rules[0]
    expect((rule as { value: unknown }).value).toEqual(presetToValue('lastNDays', 7))
  })
})

describe('numeric validation and focus', () => {
  it('clamps invalid N so query state can never hold it', () => {
    const onChange = vi.fn()
    render(<Harness baseFields={baseFields} config={config} initialQuery={query(presetToValue('lastNDays', 7))} onChange={onChange} />)

    // Below-min input is clamped to 1 before it can reach state.
    fireEvent.change(daysInput()!, { target: { value: '0' } })
    let rule = (onChange.mock.calls.at(-1)![0] as RuleGroupType).rules[0]
    expect((rule as { value: [{ offset: number }] }).value[0].offset).toBe(-1)

    fireEvent.change(daysInput()!, { target: { value: '-5' } })
    rule = (onChange.mock.calls.at(-1)![0] as RuleGroupType).rules[0]
    expect((rule as { value: [{ offset: number }] }).value[0].offset).toBe(-1)

    // A valid value writes the canonical two-bound array.
    fireEvent.change(daysInput()!, { target: { value: '45' } })
    rule = (onChange.mock.calls.at(-1)![0] as RuleGroupType).rules[0]
    expect((rule as { value: unknown }).value).toEqual(presetToValue('lastNDays', 45))
  })

  it('does not lose focus while typing multiple digits', async () => {
    const user = userEvent.setup()
    render(<Harness baseFields={baseFields} config={config} initialQuery={query(presetToValue('lastNDays', 1))} />)
    const input = daysInput()!
    input.focus()
    // Type additional digits after the existing "1" (no clear) -> "1" + "23" = 123.
    await user.type(input, '23')
    expect(document.activeElement).toBe(daysInput())
    expect(daysInput()).toHaveValue(123)
  })
})

describe('unknown between values are preserved (delegated)', () => {
  it('renders an editable relative editor for a non-preset between value', () => {
    const custom = [
      { mode: 'relative', anchor: 'now', offset: -3, unit: 'week' },
      { mode: 'relative', anchor: 'now', offset: 0, unit: 'day' },
    ]
    render(<Harness baseFields={baseFields} config={config} initialQuery={query(custom)} />)
    // The preset selector shows a "custom" option selected...
    expect(presetSelect().value).toBe('custom')
    // ...and additional editable controls (the delegated relative editor) are present,
    // so the externally-supplied value is not destroyed.
    const combos = within(ruleValueEl()).getAllByRole('combobox')
    expect(combos.length).toBeGreaterThan(1)
  })
})
