import type { RelativeDateTimeValue } from '@react-querybuilder/datetime'
import type { DatePresetName, DateRangeValue, DetectedPreset } from './types'

/** Operators used for date-preset rules. */
export const DATE_OPERATOR = 'between'
export const DATE_OPERATOR_NEGATED = 'notBetween'

/** Default and bounds for the `lastNDays` numeric input. */
export const DEFAULT_DAYS = 7
export const MIN_DAYS = 1
export const DEFAULT_MAX_DAYS = 3650 // ~10 years

export const ALL_PRESETS: DatePresetName[] = ['lastNDays', 'currentMonth', 'previousYear']

export const PRESET_LABELS: Record<DatePresetName, string> = {
  lastNDays: 'Last N days',
  currentMonth: 'Current month',
  previousYear: 'Previous year',
}

/** Only `lastNDays` needs a secondary numeric control. */
export function presetNeedsNumber(preset: DatePresetName): boolean {
  return preset === 'lastNDays'
}

function rel(anchor: RelativeDateTimeValue['anchor'], offset: number, unit: RelativeDateTimeValue['unit']): RelativeDateTimeValue {
  return { mode: 'relative', anchor, offset, unit }
}

/**
 * Clamp/normalize a raw day count to an integer within [MIN_DAYS, maxDays].
 * Non-numeric input falls back to `fallback`. This is the single source of
 * truth for what N can become — the editor always writes a clamped value, so
 * query state never holds an invalid N.
 */
export function normalizeDays(raw: unknown, fallback: number, maxDays: number): number {
  // An empty/whitespace string is treated as "no input" → fallback.
  if (typeof raw === 'string' && raw.trim() === '') return fallback
  const n = Math.floor(Number(raw))
  if (!Number.isFinite(n)) return fallback
  return Math.min(Math.max(n, MIN_DAYS), maxDays)
}

export function isValidDays(n: unknown, maxDays: number): boolean {
  return typeof n === 'number' && Number.isInteger(n) && n >= MIN_DAYS && n <= maxDays
}

/**
 * Build the canonical two-element `between` value for a preset.
 *
 * - `lastNDays`     → [now − N days, now]
 * - `currentMonth`  → [start of current month, end of current month]
 * - `previousYear`  → [start of previous year, end of previous year]
 */
export function presetToValue(preset: DatePresetName, days: number): DateRangeValue {
  switch (preset) {
    case 'lastNDays':
      return [rel('now', -days, 'day'), rel('now', 0, 'day')]
    case 'currentMonth':
      return [rel('startOfMonth', 0, 'month'), rel('endOfMonth', 0, 'month')]
    case 'previousYear':
      return [rel('startOfYear', -1, 'year'), rel('endOfYear', -1, 'year')]
  }
}

function isRelative(v: unknown): v is RelativeDateTimeValue {
  return !!v && typeof v === 'object' && (v as { mode?: unknown }).mode === 'relative'
}

function matches(v: RelativeDateTimeValue, anchor: string, offset: number, unit: string): boolean {
  return v.anchor === anchor && v.offset === offset && v.unit === unit
}

/**
 * Classify a stored rule value as one of the named presets, or `custom` if it is
 * an unrecognized (e.g. externally supplied or hand-edited) `between` value.
 */
export function detectPreset(value: unknown): DetectedPreset {
  if (!Array.isArray(value) || value.length !== 2 || !isRelative(value[0]) || !isRelative(value[1])) {
    return { preset: 'custom' }
  }
  const [lo, hi] = value as [RelativeDateTimeValue, RelativeDateTimeValue]

  if (lo.anchor === 'now' && lo.unit === 'day' && lo.offset < 0 && matches(hi, 'now', 0, 'day')) {
    return { preset: 'lastNDays', days: -lo.offset }
  }
  if (matches(lo, 'startOfMonth', 0, 'month') && matches(hi, 'endOfMonth', 0, 'month')) {
    return { preset: 'currentMonth' }
  }
  if (matches(lo, 'startOfYear', -1, 'year') && matches(hi, 'endOfYear', -1, 'year')) {
    return { preset: 'previousYear' }
  }
  return { preset: 'custom' }
}
