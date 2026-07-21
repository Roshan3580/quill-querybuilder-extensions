import { describe, expect, it } from 'vitest'
import type { Field, RuleType } from 'react-querybuilder'
import { configureFilterFields, FilterConfigurationError, DATE_PRESET_META_KEY } from '..'

function baseFields(): Field[] {
  return [
    {
      name: 'email',
      label: 'Email',
      inputType: 'email',
      validator: (r: RuleType) => typeof r.value === 'string' && r.value.includes('@'),
      valueSources: ['value', 'field'],
      operators: [{ name: '=', label: 'is' }],
      myMeta: { pii: true },
    } as Field,
    { name: 'createdAt', label: 'Created At' },
    { name: 'status', label: 'Status' },
  ]
}
const bothCfg = {
  datePresets: [{ name: 'createdAt' }],
  multiselect: [{ name: 'status', values: [{ name: 'active' }] }],
}

describe('configuration validation throws descriptively', () => {
  it('missing configured field', () => {
    expect(() => configureFilterFields(baseFields(), { datePresets: [{ name: 'nope' }] })).toThrow(
      /does not exist/,
    )
    expect(() => configureFilterFields(baseFields(), { multiselect: [{ name: 'nope', values: [{ name: 'a' }] }] })).toThrow(FilterConfigurationError)
  })
  it('duplicate date / multiselect config', () => {
    expect(() => configureFilterFields(baseFields(), { datePresets: [{ name: 'createdAt' }, { name: 'createdAt' }] })).toThrow(/duplicate date/)
    expect(() =>
      configureFilterFields(baseFields(), {
        multiselect: [{ name: 'status', values: [{ name: 'a' }] }, { name: 'status', values: [{ name: 'b' }] }],
      }),
    ).toThrow(/duplicate multiselect/)
  })
  it('field configured as both date and multiselect', () => {
    expect(() =>
      configureFilterFields(baseFields(), {
        datePresets: [{ name: 'createdAt' }],
        multiselect: [{ name: 'createdAt', values: [{ name: 'a' }] }],
      }),
    ).toThrow(/both a date-preset and a multiselect/)
  })
  it('empty preset list / unknown preset / bad defaultPreset', () => {
    expect(() => configureFilterFields(baseFields(), { datePresets: [{ name: 'createdAt', presets: [] }] })).toThrow(/empty preset/)
    // @ts-expect-error unknown preset name
    expect(() => configureFilterFields(baseFields(), { datePresets: [{ name: 'createdAt', presets: ['nope'] }] })).toThrow(/unknown preset/)
    expect(() =>
      configureFilterFields(baseFields(), { datePresets: [{ name: 'createdAt', presets: ['currentMonth'], defaultPreset: 'lastNDays' }] }),
    ).toThrow(/defaultPreset/)
  })
  it('defaultDays / maxDays bounds', () => {
    expect(() => configureFilterFields(baseFields(), { datePresets: [{ name: 'createdAt', defaultDays: 0 }] })).toThrow(/defaultDays/)
    expect(() => configureFilterFields(baseFields(), { datePresets: [{ name: 'createdAt', defaultDays: 2.5 }] })).toThrow(/defaultDays/)
    expect(() => configureFilterFields(baseFields(), { datePresets: [{ name: 'createdAt', maxDays: 0 }] })).toThrow(/maxDays/)
    expect(() => configureFilterFields(baseFields(), { datePresets: [{ name: 'createdAt', defaultDays: 100, maxDays: 50 }] })).toThrow(/defaultDays/)
  })
  it('duplicate multiselect option names', () => {
    expect(() =>
      configureFilterFields(baseFields(), { multiselect: [{ name: 'status', values: [{ name: 'a' }, { name: 'a' }] }] }),
    ).toThrow(/duplicate option/)
  })
  it('incompatible date datatype', () => {
    for (const datatype of ['string', 'datetime', 'datetime-local', 'timestamp']) {
      const fields: Field[] = [{ name: 'createdAt', label: 'C', datatype } as Field]
      expect(() => configureFilterFields(fields, { datePresets: [{ name: 'createdAt' }] })).toThrow(/incompatible with date-only/)
    }
  })
})

describe('immutability', () => {
  it('does not mutate the original array, field objects, or operator arrays', () => {
    const original = baseFields()
    const snapshot = JSON.stringify(original)
    const emailOps = original[0].operators
    const result = configureFilterFields(original, bothCfg)
    expect(JSON.stringify(original)).toEqual(snapshot)
    expect(original[0].operators).toBe(emailOps) // caller operator array not swapped
    expect((original[1] as Record<string, unknown>)[DATE_PRESET_META_KEY]).toBeUndefined()
    expect(result[1]).not.toBe(original[1]) // configured => new object
    expect(result[0]).toBe(original[0]) // unconfigured => same reference
  })
})

describe('idempotency', () => {
  it('running twice yields the same operator sets (no duplication)', () => {
    const once = configureFilterFields(baseFields(), bothCfg)
    const twice = configureFilterFields(once, bothCfg)
    const names = (f: Field) => (f.operators as { name: string }[]).map((o) => o.name)
    expect(names(twice[1])).toEqual(names(once[1]))
    expect(names(twice[2])).toEqual(names(once[2]))
  })
})
