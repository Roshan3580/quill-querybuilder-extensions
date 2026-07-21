import { describe, expect, it } from 'vitest'
import { formatQuery, type Field, type RuleGroupType, type RuleGroupTypeIC } from 'react-querybuilder'
import { presetToValue, withDateTimeSupport, SUPPORTED_DATETIME_FORMATS } from '..'

const fields: Field[] = [
  {
    name: 'createdAt',
    label: 'Created At',
    datatype: 'date',
    inputType: 'date',
    operators: [
      { name: 'between', label: 'between' },
      { name: 'notBetween', label: 'not between' },
    ],
  },
  {
    name: 'status',
    label: 'Status',
    valueEditorType: 'multiselect',
    values: [
      { name: 'active', label: 'Active' },
      { name: 'pending', label: 'Pending' },
    ],
  },
  { name: 'firstName', label: 'First Name' },
]

const g = (...rules: RuleGroupType['rules']): RuleGroupType => ({ combinator: 'and', rules })
const date = (rule: Partial<{ operator: string }> & { value: unknown }) => ({
  field: 'createdAt',
  operator: rule.operator ?? 'between',
  value: rule.value,
})

describe('PostgreSQL export for every preset', () => {
  it('lastNDays', () => {
    expect(
      formatQuery(g(date({ value: presetToValue('lastNDays', 30) })), withDateTimeSupport({ format: 'sql', preset: 'postgresql', fields })),
    ).toBe(`("createdAt" between cast(current_date - interval '30 days' as date) and current_date)`)
  })
  it('currentMonth', () => {
    expect(
      formatQuery(g(date({ value: presetToValue('currentMonth', 0) })), withDateTimeSupport({ format: 'sql', preset: 'postgresql', fields })),
    ).toBe(
      `("createdAt" between cast(date_trunc('month', current_date) as date) and cast(date_trunc('month', current_date) + interval '1 month' - interval '1 day' as date))`,
    )
  })
  it('previousYear', () => {
    expect(
      formatQuery(g(date({ value: presetToValue('previousYear', 0) })), withDateTimeSupport({ format: 'sql', preset: 'postgresql', fields })),
    ).toBe(
      `("createdAt" between cast(date_trunc('year', current_date) - interval '1 years' as date) and cast(date_trunc('year', current_date) + interval '1 year' - interval '1 day' - interval '1 years' as date))`,
    )
  })
})

describe('MySQL export (second dialect) for every preset', () => {
  it('lastNDays', () => {
    expect(
      formatQuery(g(date({ value: presetToValue('lastNDays', 30) })), withDateTimeSupport({ format: 'sql', preset: 'mysql', fields })),
    ).toBe('(createdAt between date_sub(curdate(), interval 30 day) and curdate())')
  })
  it('currentMonth', () => {
    expect(
      formatQuery(g(date({ value: presetToValue('currentMonth', 0) })), withDateTimeSupport({ format: 'sql', preset: 'mysql', fields })),
    ).toBe(`(createdAt between date_format(curdate(), '%Y-%m-01') and last_day(curdate()))`)
  })
  it('previousYear', () => {
    expect(
      formatQuery(g(date({ value: presetToValue('previousYear', 0) })), withDateTimeSupport({ format: 'sql', preset: 'mysql', fields })),
    ).toBe(
      `(createdAt between date_sub(date_format(curdate(), '%Y-01-01'), interval 1 year) and date_sub(date_format(curdate(), '%Y-12-31'), interval 1 year))`,
    )
  })
})

describe('standard multiselect SQL (default processor, not hand-written)', () => {
  it('in', () => {
    expect(
      formatQuery(g({ field: 'status', operator: 'in', value: ['active', 'pending'] }), withDateTimeSupport({ format: 'sql', fields })),
    ).toBe("(status in ('active', 'pending'))")
  })
  it('notIn', () => {
    expect(
      formatQuery(g({ field: 'status', operator: 'notIn', value: ['active', 'pending'] }), withDateTimeSupport({ format: 'sql', fields })),
    ).toBe("(status not in ('active', 'pending'))")
  })
})

describe('caller retains control of formatQuery options', () => {
  it('honors quoteFieldNamesWith on both date and ordinary rules', () => {
    const sql = formatQuery(
      g(date({ value: presetToValue('lastNDays', 7) }), { field: 'firstName', operator: '=', value: 'Ann' }),
      withDateTimeSupport({ format: 'sql', fields, quoteFieldNamesWith: ['`', '`'] }),
    )
    expect(sql).toContain('`createdAt` between')
    expect(sql).toContain("`firstName` = 'Ann'")
  })

  it('does not override a caller-supplied ruleProcessor', () => {
    const custom = () => 'CUSTOM'
    const opts = withDateTimeSupport({ format: 'sql', ruleProcessor: custom })
    expect(opts.ruleProcessor).toBe(custom)
  })

  it('preserves nested groups and independent combinators', () => {
    const nested: RuleGroupType = {
      combinator: 'or',
      rules: [
        date({ value: presetToValue('currentMonth', 0) }),
        { combinator: 'and', rules: [{ field: 'status', operator: 'in', value: ['active'] }] },
      ],
    }
    const sql = formatQuery(nested, withDateTimeSupport({ format: 'sql', preset: 'postgresql', fields }))
    expect(sql).toBe(
      `("createdAt" between cast(date_trunc('month', current_date) as date) and cast(date_trunc('month', current_date) + interval '1 month' - interval '1 day' as date) or ("status" in ('active')))`,
    )

    const ic: RuleGroupTypeIC = {
      rules: [date({ value: presetToValue('lastNDays', 3) }), 'or', { field: 'status', operator: 'in', value: ['active'] }],
    }
    const icSql = formatQuery(ic, withDateTimeSupport({ format: 'sql', preset: 'postgresql', fields }))
    expect(icSql).toContain('or')
    expect(icSql).toContain('"createdAt" between')
    expect(icSql).toContain(`"status" in ('active')`)
  })
})

describe('parameterized export', () => {
  it('produces placeholders and materialized ISO date params', () => {
    const out = formatQuery(g(date({ value: presetToValue('lastNDays', 7) })), withDateTimeSupport({ format: 'parameterized', fields })) as unknown as {
      sql: string
      params: unknown[]
    }
    expect(out.sql).toBe('(createdAt between ? and ?)')
    expect(out.params).toHaveLength(2)
    for (const p of out.params) {
      expect(String(p)).toMatch(/^\d{4}-\d{2}-\d{2}/)
    }
  })
})

describe('unsupported formats fail explicitly', () => {
  it('throws for a format with no datetime processor rather than degrading', () => {
    expect(() => withDateTimeSupport({ format: 'json' })).toThrow(/No date\/time rule processor/)
  })
  it('reports the supported formats', () => {
    expect(SUPPORTED_DATETIME_FORMATS).toContain('sql')
    expect(SUPPORTED_DATETIME_FORMATS).toContain('parameterized')
  })
})
