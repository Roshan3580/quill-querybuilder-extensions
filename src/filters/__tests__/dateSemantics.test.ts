import { describe, expect, it } from 'vitest'
import { formatQuery, type Field, type RuleGroupType } from 'react-querybuilder'
import { createFilterExtensions, detectPreset, presetToValue } from '..'

const fields: Field[] = [{ name: 'createdAt', label: 'Created At' }]
const ext = createFilterExtensions({ fields, datePresets: [{ name: 'createdAt' }] })
const g = (value: unknown): RuleGroupType => ({ combinator: 'and', rules: [{ field: 'createdAt', operator: 'between', value }] })
const BASE = new Date('2026-07-21T12:00:00Z')
const ctx = { context: { relativeDateTimeBase: BASE } }

describe('canonical values (no proprietary preset name stored)', () => {
  it('lastNDays = N calendar dates including today via offset -(N-1)', () => {
    expect(presetToValue('lastNDays', 1)).toEqual([
      { mode: 'relative', anchor: 'now', offset: 0, unit: 'day' },
      { mode: 'relative', anchor: 'now', offset: 0, unit: 'day' },
    ])
    expect(presetToValue('lastNDays', 7)).toEqual([
      { mode: 'relative', anchor: 'now', offset: -6, unit: 'day' },
      { mode: 'relative', anchor: 'now', offset: 0, unit: 'day' },
    ])
    expect(presetToValue('lastNDays', 30)[0]).toEqual({ mode: 'relative', anchor: 'now', offset: -29, unit: 'day' })
  })
  it('currentMonth / previousYear canonical bounds', () => {
    expect(presetToValue('currentMonth', 0)).toEqual([
      { mode: 'relative', anchor: 'startOfMonth', offset: 0, unit: 'month' },
      { mode: 'relative', anchor: 'endOfMonth', offset: 0, unit: 'month' },
    ])
    expect(presetToValue('previousYear', 0)).toEqual([
      { mode: 'relative', anchor: 'startOfYear', offset: -1, unit: 'year' },
      { mode: 'relative', anchor: 'endOfYear', offset: -1, unit: 'year' },
    ])
  })
  it('detectPreset infers identity from bounds (round-trip)', () => {
    expect(detectPreset(presetToValue('lastNDays', 14))).toEqual({ preset: 'lastNDays', days: 14 })
    expect(detectPreset(presetToValue('lastNDays', 1))).toEqual({ preset: 'lastNDays', days: 1 })
    expect(detectPreset(presetToValue('currentMonth', 0))).toEqual({ preset: 'currentMonth' })
    expect(detectPreset(presetToValue('previousYear', 0))).toEqual({ preset: 'previousYear' })
  })
})

describe('materialized (parameterized) semantics, base 2026-07-21', () => {
  const params = (value: unknown) =>
    (formatQuery(g(value), ext.withDateTimeSupport({ format: 'parameterized', ...ctx })) as unknown as { params: unknown[] }).params
  it('last 1 day → today only', () => expect(params(presetToValue('lastNDays', 1))).toEqual(['2026-07-21', '2026-07-21']))
  it('last 7 days → 2026-07-15 .. 2026-07-21', () => expect(params(presetToValue('lastNDays', 7))).toEqual(['2026-07-15', '2026-07-21']))
  it('last 30 days → 2026-06-22 .. 2026-07-21', () => expect(params(presetToValue('lastNDays', 30))).toEqual(['2026-06-22', '2026-07-21']))
  it('current month → July 1 .. July 31', () => expect(params(presetToValue('currentMonth', 0))).toEqual(['2026-07-01', '2026-07-31']))
  it('previous year → Jan 1 .. Dec 31, 2025', () => expect(params(presetToValue('previousYear', 0))).toEqual(['2025-01-01', '2025-12-31']))
})

describe('month-end and leap-year base dates', () => {
  const params = (value: unknown, base: Date) =>
    (formatQuery(g(value), ext.withDateTimeSupport({ format: 'parameterized', context: { relativeDateTimeBase: base } })) as unknown as { params: unknown[] })
      .params
  it('month-end base still yields full month', () =>
    expect(params(presetToValue('currentMonth', 0), new Date('2026-07-31T12:00:00Z'))).toEqual(['2026-07-01', '2026-07-31']))
  it('leap-year February end (base 2024-02-15) → Feb 1 .. Feb 29', () =>
    expect(params(presetToValue('currentMonth', 0), new Date('2024-02-15T12:00:00Z'))).toEqual(['2024-02-01', '2024-02-29']))
  it('previous year from a leap year (base 2025-06-01 → 2024) → Jan 1 .. Dec 31, 2024', () =>
    expect(params(presetToValue('previousYear', 0), new Date('2025-06-01T12:00:00Z'))).toEqual(['2024-01-01', '2024-12-31']))
})

describe('symbolic SQL stays dynamic (evaluated by the database)', () => {
  it('PostgreSQL', () => {
    expect(formatQuery(g(presetToValue('lastNDays', 7)), ext.withDateTimeSupport({ format: 'sql', preset: 'postgresql' }))).toBe(
      `("createdAt" between cast(current_date - interval '6 days' as date) and current_date)`,
    )
    expect(formatQuery(g(presetToValue('currentMonth', 0)), ext.withDateTimeSupport({ format: 'sql', preset: 'postgresql' }))).toBe(
      `("createdAt" between cast(date_trunc('month', current_date) as date) and cast(date_trunc('month', current_date) + interval '1 month' - interval '1 day' as date))`,
    )
  })
})
