import { describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Field, RuleGroupType, RuleType } from 'react-querybuilder'
import { configureFilterFields } from '..'
import { Harness, ruleValueEl } from '../../test/harness'

const baseFields: Field[] = [{ name: 'status', label: 'Status' }]
const config = {
  multiselect: [
    {
      name: 'status',
      values: [
        { name: 'active', label: 'Active' },
        { name: 'inactive', label: 'Inactive' },
        { name: 'pending', label: 'Pending' },
      ],
    },
  ],
}
const query = (value: unknown): RuleGroupType => ({
  combinator: 'and',
  rules: [{ field: 'status', operator: 'in', value }],
})

describe('native multiselect', () => {
  it('renders react-querybuilder’s built-in multiselect (a native <select multiple>)', () => {
    render(<Harness baseFields={baseFields} config={config} initialQuery={query(['active'])} />)
    const select = ruleValueEl() as HTMLSelectElement // stock multiselect: .rule-value is the <select>
    expect(select.tagName).toBe('SELECT')
    expect(select.multiple).toBe(true)
  })

  it('exposes both in and notIn operators', () => {
    const [status] = configureFilterFields(baseFields, config) as Array<Record<string, unknown>>
    expect((status.operators as { name: string }[]).map((o) => o.name)).toEqual(['in', 'notIn'])
    expect(status.valueEditorType).toBe('multiselect')
  })

  it('stores selections as an array (listsAsArrays) that the standard processor exports', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness baseFields={baseFields} config={config} initialQuery={query([])} onChange={onChange} />)

    const select = ruleValueEl() as HTMLSelectElement
    await user.selectOptions(select, ['active', 'pending'])

    const rule = (onChange.mock.calls.at(-1)![0] as RuleGroupType).rules[0] as RuleType
    expect(Array.isArray(rule.value)).toBe(true)
    expect(rule.value).toEqual(['active', 'pending'])
  })
})

describe('empty selection is deliberate (validation, not custom SQL)', () => {
  it('marks an empty multiselect rule invalid via the field validator', () => {
    const [status] = configureFilterFields(baseFields, config) as Array<{ validator?: (r: RuleType) => unknown }>
    const empty = status.validator?.({ field: 'status', operator: 'in', value: [] } as RuleType)
    expect(empty).toMatchObject({ valid: false })
    const nonEmpty = status.validator?.({ field: 'status', operator: 'in', value: ['active'] } as RuleType)
    expect(nonEmpty).toBe(true)
  })
})
