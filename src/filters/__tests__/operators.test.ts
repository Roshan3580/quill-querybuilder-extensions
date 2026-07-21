import { describe, expect, it } from 'vitest'
import type { Field } from 'react-querybuilder'
import { configureFilterFields } from '..'

const opNames = (f: Field) => (f.operators as { name: string }[]).map((o) => o.name)

describe('operator composition (merge, not replace)', () => {
  it('date field: appends missing between/notBetween, preserves existing + order', () => {
    const fields: Field[] = [
      { name: 'createdAt', label: 'C', operators: [{ name: 'custom', label: 'Custom' }, { name: 'between', label: 'caller between' }] },
    ]
    const [f] = configureFilterFields(fields, { datePresets: [{ name: 'createdAt' }] })
    expect(opNames(f)).toEqual(['custom', 'between', 'notBetween'])
    // caller's existing 'between' label preserved (not overwritten)
    expect((f.operators as { name: string; label: string }[])[1].label).toBe('caller between')
  })

  it('date field with no operators gets both required', () => {
    const [f] = configureFilterFields([{ name: 'createdAt', label: 'C' }], { datePresets: [{ name: 'createdAt' }] })
    expect(opNames(f)).toEqual(['between', 'notBetween'])
  })

  it('multiselect field: appends missing in/notIn, preserves order/no duplicates', () => {
    const fields: Field[] = [{ name: 'status', label: 'S', operators: [{ name: 'in', label: 'caller in' }, { name: 'null', label: 'is null' }] }]
    const [f] = configureFilterFields(fields, { multiselect: [{ name: 'status', values: [{ name: 'a' }] }] })
    expect(opNames(f)).toEqual(['in', 'null', 'notIn'])
    expect(opNames(f).filter((n) => n === 'in')).toHaveLength(1)
  })
})
