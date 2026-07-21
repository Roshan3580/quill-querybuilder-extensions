import { describe, expect, it } from 'vitest'
import type { Field, RuleType, ValidationResult } from 'react-querybuilder'
import { composeValidators, configureFilterFields, presetToValue } from '..'

const asResult = (r: boolean | ValidationResult): { valid: boolean; reasons: unknown[] } =>
  typeof r === 'boolean' ? { valid: r, reasons: [] } : { valid: r.valid, reasons: r.reasons ?? [] }

describe('composeValidators', () => {
  it('runs both validators exactly once and combines invalidity + reasons', () => {
    let callerCalls = 0
    let extCalls = 0
    const caller = (): ValidationResult => {
      callerCalls++
      return { valid: false, reasons: ['caller reason'] }
    }
    const ext = (): ValidationResult => {
      extCalls++
      return { valid: false, reasons: ['ext reason'] }
    }
    const composed = composeValidators(caller, ext)
    const r = asResult(composed({ field: 'x', operator: '=', value: '' } as RuleType))
    expect(callerCalls).toBe(1)
    expect(extCalls).toBe(1)
    expect(r.valid).toBe(false)
    expect(r.reasons).toEqual(['caller reason', 'ext reason'])
  })

  it('either validator can invalidate; valid when both pass', () => {
    const pass = () => true
    const fail = () => false
    expect(asResult(composeValidators(pass, fail)({} as RuleType)).valid).toBe(false)
    expect(asResult(composeValidators(fail, pass)({} as RuleType)).valid).toBe(false)
    expect(composeValidators(pass, pass)({} as RuleType)).toBe(true)
  })

  it('no caller validator: only extension runs', () => {
    let n = 0
    const ext = () => {
      n++
      return true
    }
    composeValidators(undefined, ext)({} as RuleType)
    expect(n).toBe(1)
  })
})

describe('date field validation (composed with caller)', () => {
  const callerValidator = (r: RuleType) => (r as { _flag?: boolean })._flag !== false
  const fields: Field[] = [{ name: 'createdAt', label: 'C', validator: callerValidator } as Field]
  const [f] = configureFilterFields(fields, { datePresets: [{ name: 'createdAt', maxDays: 3650 }] })

  it('valid canonical preset passes; caller still consulted', () => {
    expect(f.validator!({ field: 'createdAt', operator: 'between', value: presetToValue('lastNDays', 7) } as RuleType)).toBe(true)
    const bad = asResult(f.validator!({ field: 'createdAt', operator: 'between', value: presetToValue('lastNDays', 7), _flag: false } as RuleType))
    expect(bad.valid).toBe(false)
  })

  it('malformed relative value is invalid with a reason', () => {
    const r = asResult(f.validator!({ field: 'createdAt', operator: 'between', value: 'garbage' } as RuleType))
    expect(r.valid).toBe(false)
    expect(r.reasons.join(' ')).toMatch(/two-bound relative/)
  })

  it('N over maxDays is invalid', () => {
    const [f2] = configureFilterFields([{ name: 'createdAt', label: 'C' }], { datePresets: [{ name: 'createdAt', maxDays: 30 }] })
    const r = asResult(f2.validator!({ field: 'createdAt', operator: 'between', value: presetToValue('lastNDays', 90) } as RuleType))
    expect(r.valid).toBe(false)
  })
})

describe('multiselect validation (both storage modes)', () => {
  const [f] = configureFilterFields([{ name: 'status', label: 'S' }], { multiselect: [{ name: 'status', values: [{ name: 'a' }] }] })
  const check = (value: unknown) => asResult(f.validator!({ field: 'status', operator: 'in', value } as RuleType))

  it('array mode: [] invalid, non-empty valid', () => {
    expect(check([]).valid).toBe(false)
    expect(check(['a'])).toEqual(expect.anything())
    expect(f.validator!({ field: 'status', operator: 'in', value: ['a'] } as RuleType)).toBe(true)
  })
  it('CSV mode: "" invalid, "a,b" valid', () => {
    expect(check('').valid).toBe(false)
    expect(check(' , ').valid).toBe(false)
    expect(f.validator!({ field: 'status', operator: 'in', value: 'a,b' } as RuleType)).toBe(true)
  })
})
