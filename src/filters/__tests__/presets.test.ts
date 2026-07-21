import { describe, expect, it } from 'vitest'
import { presetToValue, detectPreset, normalizeDays, isValidDays } from '..'
import { DEFAULT_MAX_DAYS } from '../presets'

describe('presetToValue writes the canonical two-bound RelativeDateTimeValue array', () => {
  it('lastNDays', () => {
    expect(presetToValue('lastNDays', 30)).toEqual([
      { mode: 'relative', anchor: 'now', offset: -30, unit: 'day' },
      { mode: 'relative', anchor: 'now', offset: 0, unit: 'day' },
    ])
  })
  it('currentMonth', () => {
    expect(presetToValue('currentMonth', 0)).toEqual([
      { mode: 'relative', anchor: 'startOfMonth', offset: 0, unit: 'month' },
      { mode: 'relative', anchor: 'endOfMonth', offset: 0, unit: 'month' },
    ])
  })
  it('previousYear', () => {
    expect(presetToValue('previousYear', 0)).toEqual([
      { mode: 'relative', anchor: 'startOfYear', offset: -1, unit: 'year' },
      { mode: 'relative', anchor: 'endOfYear', offset: -1, unit: 'year' },
    ])
  })
})

describe('detectPreset round-trips and classifies unknown values', () => {
  it('round-trips each preset', () => {
    expect(detectPreset(presetToValue('lastNDays', 14))).toEqual({ preset: 'lastNDays', days: 14 })
    expect(detectPreset(presetToValue('currentMonth', 0))).toEqual({ preset: 'currentMonth' })
    expect(detectPreset(presetToValue('previousYear', 0))).toEqual({ preset: 'previousYear' })
  })
  it('classifies non-preset between values as custom (never destroyed)', () => {
    expect(detectPreset([{ mode: 'relative', anchor: 'now', offset: -3, unit: 'week' }, { mode: 'relative', anchor: 'now', offset: 0, unit: 'day' }])).toEqual({
      preset: 'custom',
    })
    expect(detectPreset(['2020-01-01', '2020-12-31'])).toEqual({ preset: 'custom' })
    expect(detectPreset('')).toEqual({ preset: 'custom' })
    expect(detectPreset(undefined)).toEqual({ preset: 'custom' })
  })
})

describe('normalizeDays / isValidDays', () => {
  it('clamps to an integer within [1, max]', () => {
    expect(normalizeDays('30', 7, DEFAULT_MAX_DAYS)).toBe(30)
    expect(normalizeDays('0', 7, DEFAULT_MAX_DAYS)).toBe(1) // below min -> min
    expect(normalizeDays('-5', 7, DEFAULT_MAX_DAYS)).toBe(1)
    expect(normalizeDays('2.9', 7, DEFAULT_MAX_DAYS)).toBe(2) // floored
    expect(normalizeDays('999999', 7, 3650)).toBe(3650) // above max -> max
    expect(normalizeDays('', 7, DEFAULT_MAX_DAYS)).toBe(7) // non-numeric -> fallback
    expect(normalizeDays('abc', 7, DEFAULT_MAX_DAYS)).toBe(7)
  })
  it('validates integers in range', () => {
    expect(isValidDays(30, 3650)).toBe(true)
    expect(isValidDays(0, 3650)).toBe(false)
    expect(isValidDays(2.5, 3650)).toBe(false)
    expect(isValidDays(4000, 3650)).toBe(false)
  })
})
