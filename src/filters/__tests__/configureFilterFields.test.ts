import { describe, expect, it } from 'vitest'
import type { Field, RuleType } from 'react-querybuilder'
import { configureFilterFields } from '..'
import { DATE_PRESET_META_KEY } from '../types'
import { detectPreset } from '../presets'

function baseFields(): Field[] {
  return [
    {
      name: 'email',
      label: 'Email',
      inputType: 'email',
      datatype: 'string',
      validator: (r: RuleType) => typeof r.value === 'string' && r.value.includes('@'),
      valueSources: ['value', 'field'],
      operators: [{ name: '=', label: 'is' }],
      myMeta: { pii: true },
    } as Field,
    { name: 'createdAt', label: 'Created At' },
    { name: 'status', label: 'Status' },
  ]
}

const config = {
  datePresets: [{ name: 'createdAt', presets: ['lastNDays', 'currentMonth'] as const }],
  multiselect: [{ name: 'status', values: [{ name: 'active', label: 'Active' }] }],
}

describe('immutability', () => {
  it('does not mutate the original array or field objects', () => {
    const original = baseFields()
    // JSON.stringify drops function props (e.g. validator), leaving a stable snapshot.
    const snapshot = JSON.stringify(original)
    const result = configureFilterFields(original, config)

    // original array identity/content unchanged
    expect(original).toHaveLength(3)
    expect(JSON.stringify(original)).toEqual(snapshot)
    // decorated fields are NEW objects
    expect(result[1]).not.toBe(original[1])
    expect(result[2]).not.toBe(original[2])
    // original date/status fields were not given extension props
    expect((original[1] as Record<string, unknown>)[DATE_PRESET_META_KEY]).toBeUndefined()
    expect((original[2] as Record<string, unknown>).valueEditorType).toBeUndefined()
  })

  it('passes unconfigured fields through by reference, untouched', () => {
    const original = baseFields()
    const result = configureFilterFields(original, config)
    expect(result[0]).toBe(original[0]) // email untouched
  })
})

describe('property preservation on configured fields', () => {
  it('keeps unrelated custom properties, validators, operators, valueSources', () => {
    const fields: Field[] = [
      {
        name: 'createdAt',
        label: 'Created At',
        valueSources: ['value'],
        subproperties: [{ name: 'tz', label: 'Timezone' }],
        myMeta: { keep: 'me' },
      } as Field,
    ]
    const [decorated] = configureFilterFields(fields, { datePresets: [{ name: 'createdAt' }] }) as Array<Record<string, unknown>>
    expect(decorated.valueSources).toEqual(['value'])
    expect(decorated.subproperties).toEqual([{ name: 'tz', label: 'Timezone' }])
    expect(decorated.myMeta).toEqual({ keep: 'me' })
    // and the date-preset behavior was added
    expect(decorated[DATE_PRESET_META_KEY]).toMatchObject({ defaultPreset: 'lastNDays' })
    expect(decorated.datatype).toBe('date')
  })

  it('does not discard an existing validator/operators/defaultValue', () => {
    const customValidator = (r: RuleType) => r.value != null
    const fields: Field[] = [
      {
        name: 'createdAt',
        label: 'Created At',
        validator: customValidator,
        operators: [{ name: 'between', label: 'my between' }],
        defaultValue: 'KEEP',
      } as Field,
    ]
    const [decorated] = configureFilterFields(fields, { datePresets: [{ name: 'createdAt' }] }) as Array<Record<string, unknown>>
    expect(decorated.validator).toBe(customValidator)
    expect(decorated.operators).toEqual([{ name: 'between', label: 'my between' }])
    expect(decorated.defaultValue).toBe('KEEP')
  })
})

describe('multiselect decoration uses the standard field API', () => {
  it('sets valueEditorType and values through the native field props', () => {
    const [, , status] = configureFilterFields(baseFields(), config) as Array<Record<string, unknown>>
    expect(status.valueEditorType).toBe('multiselect')
    expect(status.values).toEqual([{ name: 'active', label: 'Active' }])
    expect((status.operators as { name: string }[]).map((o) => o.name)).toEqual(['in', 'notIn'])
  })
})

describe('date field default value is canonical', () => {
  it('seeds a valid two-bound preset value', () => {
    const [, createdAt] = configureFilterFields(baseFields(), config) as Array<Record<string, unknown>>
    const detected = detectPreset(createdAt.defaultValue)
    expect(detected.preset).toBe('lastNDays')
  })
})
