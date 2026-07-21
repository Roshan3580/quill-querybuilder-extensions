import { describe, expect, it, vi } from 'vitest'
import { formatQuery, type Field, type RuleGroupType, type RuleGroupTypeIC } from 'react-querybuilder'
import { createDateTimeSupport, createFilterExtensions, presetToValue, FilterExportError } from '..'

const fields: Field[] = [
  { name: 'createdAt', label: 'Created At' },
  { name: 'status', label: 'Status' },
  { name: 'firstName', label: 'First Name' },
]
const ext = createFilterExtensions({
  fields,
  datePresets: [{ name: 'createdAt' }],
  multiselect: [{ name: 'status', values: [{ name: 'active', label: 'Active' }, { name: 'pending', label: 'Pending' }] }],
})
const g = (...rules: RuleGroupType['rules']): RuleGroupType => ({ combinator: 'and', rules })
const dateRule = (value: unknown, operator = 'between') => ({ field: 'createdAt', operator, value })

describe('export works WITHOUT passing fields', () => {
  it('symbolic SQL', () => {
    expect(formatQuery(g(dateRule(presetToValue('lastNDays', 7))), ext.withDateTimeSupport({ format: 'sql', preset: 'postgresql' }))).toBe(
      `("createdAt" between cast(current_date - interval '6 days' as date) and current_date)`,
    )
  })
  it('parameterized stays date-only (no timestamps) even without fields', () => {
    const out = formatQuery(
      g(dateRule(presetToValue('lastNDays', 7))),
      ext.withDateTimeSupport({ format: 'parameterized', context: { relativeDateTimeBase: new Date('2026-07-21T12:00:00Z') } }),
    ) as unknown as { params: string[] }
    expect(out.params).toEqual(['2026-07-15', '2026-07-21'])
  })
  it('never emits [object Object]', () => {
    const sql = formatQuery(g(dateRule(presetToValue('currentMonth', 0))), ext.withDateTimeSupport({ format: 'sql', preset: 'mysql' }))
    expect(sql).not.toContain('[object Object]')
  })
})

describe('dialects', () => {
  const cases: Array<[string, string]> = [
    ['postgresql', `("createdAt" between cast(current_date - interval '6 days' as date) and current_date)`],
    ['mysql', '(createdAt between date_sub(curdate(), interval 6 day) and curdate())'],
    ['ansi', `(createdAt between cast(current_date - interval '6 days' as date) and current_date)`],
  ]
  for (const [preset, expected] of cases) {
    it(preset, () => {
      expect(
        formatQuery(g(dateRule(presetToValue('lastNDays', 7))), ext.withDateTimeSupport({ format: 'sql', preset: preset as 'ansi' })),
      ).toBe(expected)
    })
  }
})

describe('caller retains control of options', () => {
  it('honors quoteFieldNamesWith on date and ordinary rules', () => {
    const sql = formatQuery(
      g(dateRule(presetToValue('lastNDays', 7)), { field: 'firstName', operator: '=', value: 'Ann' }),
      ext.withDateTimeSupport({ format: 'sql', quoteFieldNamesWith: ['`', '`'] }),
    )
    expect(sql).toContain('`createdAt` between')
    expect(sql).toContain("`firstName` = 'Ann'")
  })

  it('composes a caller context.isDateField (OR) and preserves other context props', () => {
    const seen: string[] = []
    const opts = ext.withDateTimeSupport({
      format: 'sql',
      context: { relativeOperatorMap: { x: '=' }, isDateField: (r: { field: string }) => (seen.push(r.field), false) },
    })
    expect((opts.context as { relativeOperatorMap?: unknown }).relativeOperatorMap).toEqual({ x: '=' })
    // date rule still recognized (by name) even though caller's predicate returns false
    expect(formatQuery(g(dateRule(presetToValue('currentMonth', 0))), opts)).toContain('between')
  })

  it('composes a caller ruleProcessor: date rules → datetime, others → caller', () => {
    const callerProcessor = vi.fn(() => 'CALLER')
    const sql = formatQuery(
      g(dateRule(presetToValue('lastNDays', 7)), { field: 'firstName', operator: '=', value: 'Ann' }),
      ext.withDateTimeSupport({ format: 'sql', preset: 'postgresql', ruleProcessor: callerProcessor }),
    )
    expect(sql).toContain('"createdAt" between') // datetime handled the date rule
    expect(sql).toContain('CALLER') // caller handled firstName
    expect(callerProcessor).toHaveBeenCalledTimes(1)
  })
})

describe('multiselect (standard processor)', () => {
  it('in / notIn', () => {
    expect(formatQuery(g({ field: 'status', operator: 'in', value: ['active', 'pending'] }), ext.withDateTimeSupport({ format: 'sql' }))).toBe(
      "(status in ('active', 'pending'))",
    )
    expect(formatQuery(g({ field: 'status', operator: 'notIn', value: ['active'] }), ext.withDateTimeSupport({ format: 'sql' }))).toBe(
      "(status not in ('active'))",
    )
  })
})

describe('structure: nested groups and independent combinators', () => {
  it('nested', () => {
    const nested: RuleGroupType = {
      combinator: 'or',
      rules: [dateRule(presetToValue('currentMonth', 0)), { combinator: 'and', rules: [{ field: 'status', operator: 'in', value: ['active'] }] }],
    }
    const sql = formatQuery(nested, ext.withDateTimeSupport({ format: 'sql', preset: 'postgresql' }))
    expect(sql).toContain('"createdAt" between')
    expect(sql).toContain(`("status" in ('active'))`)
    expect(sql).toContain(' or ')
  })
  it('independent combinators', () => {
    const ic: RuleGroupTypeIC = {
      rules: [dateRule(presetToValue('lastNDays', 3)), 'or', { field: 'status', operator: 'in', value: ['active'] }],
    }
    const sql = formatQuery(ic, ext.withDateTimeSupport({ format: 'sql', preset: 'postgresql' }))
    expect(sql).toContain('or')
    expect(sql).toContain('"createdAt" between')
  })
})

describe('parameterized and parameterized_named', () => {
  const ctx = { context: { relativeDateTimeBase: new Date('2026-07-21T12:00:00Z') } }
  it('parameterized', () => {
    const out = formatQuery(g(dateRule(presetToValue('lastNDays', 7))), ext.withDateTimeSupport({ format: 'parameterized', ...ctx })) as unknown as { sql: string; params: string[] }
    expect(out.sql).toBe('(createdAt between ? and ?)')
    expect(out.params).toEqual(['2026-07-15', '2026-07-21'])
  })
  it('parameterized_named', () => {
    const out = formatQuery(g(dateRule(presetToValue('currentMonth', 0))), ext.withDateTimeSupport({ format: 'parameterized_named', ...ctx })) as unknown as {
      sql: string
      params: Record<string, string>
    }
    expect(out.sql).toBe('(createdAt between :createdAt_1 and :createdAt_2)')
    expect(out.params).toEqual({ createdAt_1: '2026-07-01', createdAt_2: '2026-07-31' })
  })
})

describe('failure modes', () => {
  it('unsupported format throws', () => {
    expect(() => ext.withDateTimeSupport({ format: 'json' })).toThrow(FilterExportError)
  })
  it('malformed date value: low-level support throws descriptively', () => {
    const w = createDateTimeSupport({ dateFieldNames: ['createdAt'] })
    expect(() =>
      formatQuery(g(dateRule(['x', 'y'])), w({ format: 'sql', preset: 'postgresql' })),
    ).toThrow(/malformed date range value/)
  })
  it('malformed date value via factory: flagged invalid → fallback (no crash, no [object Object])', () => {
    const sql = formatQuery(g(dateRule(['x', 'y'])), ext.withDateTimeSupport({ format: 'sql', preset: 'postgresql' }))
    expect(sql).not.toContain('[object Object]')
    expect(sql).toBe('(1 = 1)')
  })
})
