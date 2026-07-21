import { describe, expect, it } from 'vitest'
import type { RuleGroupType } from 'react-querybuilder'
import { createRqbExtensions, dateRangeToSql, multiselectToSql } from '..'
import { DATE_RANGE_OPERATOR, MULTISELECT_OPERATOR } from '../presets'

const ext = createRqbExtensions({
  textFields: [{ name: 'firstName', label: 'First Name' }],
  dateFields: [
    {
      name: 'createdAt',
      label: 'Created At',
      presets: ['lastNDays', 'currentMonth', 'previousYear'],
    },
  ],
  multiselectFields: [
    {
      name: 'status',
      label: 'Status',
      values: [
        { name: 'active', label: 'Active' },
        { name: 'inactive', label: 'Inactive' },
        { name: 'pending', label: 'Pending' },
      ],
    },
  ],
})

function group(...rules: RuleGroupType['rules']): RuleGroupType {
  return { combinator: 'and', rules }
}

// --- Clean SQL fragments (per-rule), one assertion per supported preset ------
describe('dateRangeToSql — every supported preset', () => {
  it('last N days -> interval expression using the number', () => {
    expect(dateRangeToSql('createdAt', { preset: 'lastNDays', days: 30 })).toBe(
      "createdAt >= CURRENT_DATE - INTERVAL '30' DAY",
    )
  })

  it('current month -> half-open month range, no extra input', () => {
    expect(dateRangeToSql('createdAt', { preset: 'currentMonth' })).toBe(
      "(createdAt >= DATE_TRUNC('month', CURRENT_DATE) AND createdAt < DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1' MONTH)",
    )
  })

  it('previous year -> half-open prior-year range, no extra input', () => {
    expect(dateRangeToSql('createdAt', { preset: 'previousYear' })).toBe(
      "(createdAt >= DATE_TRUNC('year', CURRENT_DATE) - INTERVAL '1' YEAR AND createdAt < DATE_TRUNC('year', CURRENT_DATE))",
    )
  })
})

describe('multiselectToSql — selected string values', () => {
  it('multiple values -> IN list', () => {
    expect(multiselectToSql('status', ['active', 'pending'])).toBe("status IN ('active', 'pending')")
  })

  it('single value -> IN list', () => {
    expect(multiselectToSql('status', ['inactive'])).toBe("status IN ('inactive')")
  })

  it('empty selection -> matches nothing', () => {
    expect(multiselectToSql('status', [])).toBe('(1 = 0)')
  })

  it('escapes single quotes', () => {
    expect(multiselectToSql('status', ["O'Brien"])).toBe("status IN ('O''Brien')")
  })
})

// --- Full formatQuery integration (top-level group is parenthesized) ---------
describe('formatSql — end-to-end via formatQuery', () => {
  it('exports the last-N-days preset', () => {
    expect(
      ext.formatSql(
        group({ field: 'createdAt', operator: DATE_RANGE_OPERATOR, value: { preset: 'lastNDays', days: 30 } }),
      ),
    ).toBe("(createdAt >= CURRENT_DATE - INTERVAL '30' DAY)")
  })

  it('exports the current-month preset', () => {
    expect(
      ext.formatSql(group({ field: 'createdAt', operator: DATE_RANGE_OPERATOR, value: { preset: 'currentMonth' } })),
    ).toBe(
      "((createdAt >= DATE_TRUNC('month', CURRENT_DATE) AND createdAt < DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1' MONTH))",
    )
  })

  it('exports the previous-year preset', () => {
    expect(
      ext.formatSql(group({ field: 'createdAt', operator: DATE_RANGE_OPERATOR, value: { preset: 'previousYear' } })),
    ).toBe(
      "((createdAt >= DATE_TRUNC('year', CURRENT_DATE) - INTERVAL '1' YEAR AND createdAt < DATE_TRUNC('year', CURRENT_DATE)))",
    )
  })

  it('exports multiple selected multiselect values', () => {
    expect(
      ext.formatSql(group({ field: 'status', operator: MULTISELECT_OPERATOR, value: ['active', 'pending'] })),
    ).toBe("(status IN ('active', 'pending'))")
  })

  it('accepts a comma-separated multiselect string value', () => {
    expect(
      ext.formatSql(group({ field: 'status', operator: MULTISELECT_OPERATOR, value: 'active,inactive' })),
    ).toBe("(status IN ('active', 'inactive'))")
  })

  it('falls back to the default processor for an ordinary text field', () => {
    expect(ext.formatSql(group({ field: 'firstName', operator: '=', value: 'Steve' }))).toBe(
      "(firstName = 'Steve')",
    )
    expect(ext.formatSql(group({ field: 'firstName', operator: 'contains', value: 'steve' }))).toBe(
      "(firstName like '%steve%')",
    )
  })

  it('combines custom and ordinary rules in one query', () => {
    expect(
      ext.formatSql(
        group(
          { field: 'firstName', operator: '=', value: 'Steve' },
          { field: 'createdAt', operator: DATE_RANGE_OPERATOR, value: { preset: 'lastNDays', days: 7 } },
          { field: 'status', operator: MULTISELECT_OPERATOR, value: ['active', 'pending'] },
        ),
      ),
    ).toBe(
      "(firstName = 'Steve' and createdAt >= CURRENT_DATE - INTERVAL '7' DAY and status IN ('active', 'pending'))",
    )
  })
})
