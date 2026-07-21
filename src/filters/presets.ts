import type { RelativeDateTimeValue } from '@react-querybuilder/datetime'
import type { DatePresetName, DateRangeValue, DetectedPreset } from './types'

/** Operators used for date-preset rules. */
export const DATE_OPERATOR = 'between'
export const DATE_OPERATOR_NEGATED = 'notBetween'

/** Default and bounds for the `lastNDays` numeric input. */
export const DEFAULT_DAYS = 7
export const MIN_DAYS = 1
export const DEFAULT_MAX_DAYS = 3650 // ~10 years

export const ALL_PRESETS: readonly DatePresetName[] = ['lastNDays', 'currentMonth', 'previousYear']

export const PRESET_LABELS: Record<DatePresetName, string> = {
  lastNDays: 'Last N days',
  currentMonth: 'Current month',
  previousYear: 'Previous year',
}

/** Anchors/units the datetime processor understands (guards against internal crashes). */
const KNOWN_ANCHORS = new Set([
  'now',
  'startOfDay',
  'endOfDay',
  'startOfWeek',
  'endOfWeek',
  'startOfMonth',
  'endOfMonth',
  'startOfYear',
  'endOfYear',
])
const KNOWN_UNITS = new Set(['minute', 'hour', 'day', 'week', 'month', 'year'])
const ISO_DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

/** Only `lastNDays` needs a secondary numeric control. */
export function presetNeedsNumber(preset: DatePresetName): boolean {
  return preset === 'lastNDays'
}

function rel(
  anchor: RelativeDateTimeValue['anchor'],
  offset: number,
  unit: RelativeDateTimeValue['unit'],
): RelativeDateTimeValue {
  return { mode: 'relative', anchor, offset, unit }
}

/**
 * Build the canonical two-element `between` value for a preset.
 *
 * - `lastNDays`     → [now − (N−1) days, now]  (exactly N calendar dates incl. today)
 * - `currentMonth`  → [start of current month, end of current month]
 * - `previousYear`  → [start of previous year, end of previous year]
 */
export function presetToValue(preset: DatePresetName, days: number): DateRangeValue {
  switch (preset) {
    case 'lastNDays':
      // `1 - days` (not `-(days - 1)`) to avoid producing negative zero for N=1.
      return [rel('now', 1 - days, 'day'), rel('now', 0, 'day')]
    case 'currentMonth':
      return [rel('startOfMonth', 0, 'month'), rel('endOfMonth', 0, 'month')]
    case 'previousYear':
      return [rel('startOfYear', -1, 'year'), rel('endOfYear', -1, 'year')]
  }
}

function isRelative(v: unknown): v is RelativeDateTimeValue {
  return !!v && typeof v === 'object' && (v as { mode?: unknown }).mode === 'relative'
}

/** Whether a single bound is a structurally valid relative value or ISO date-only string. */
export function isValidBound(v: unknown): boolean {
  if (typeof v === 'string') return ISO_DATE_ONLY.test(v)
  if (!isRelative(v)) return false
  const r = v as RelativeDateTimeValue
  return (
    KNOWN_ANCHORS.has(r.anchor) &&
    KNOWN_UNITS.has(r.unit) &&
    typeof r.offset === 'number' &&
    Number.isFinite(r.offset)
  )
}

/**
 * Whether a stored value is a structurally valid two-bound `between` array the
 * datetime processor can export without crashing. Does not require preset identity.
 */
export function isValidBetweenValue(value: unknown): value is DateRangeValue {
  return Array.isArray(value) && value.length === 2 && isValidBound(value[0]) && isValidBound(value[1])
}

function matches(v: RelativeDateTimeValue, anchor: string, offset: number, unit: string): boolean {
  return v.anchor === anchor && v.offset === offset && v.unit === unit
}

/**
 * Classify a stored rule value as one of the named presets, or `custom`. When
 * `enabledPresets` is provided, a canonical preset not in that list is reported
 * as `custom` (so persisted-but-disabled presets stay editable rather than
 * selecting an option that isn't offered).
 */
export function detectPreset(value: unknown, enabledPresets?: readonly DatePresetName[]): DetectedPreset {
  const enabled = (p: DatePresetName) => !enabledPresets || enabledPresets.includes(p)
  if (!isValidBetweenValue(value)) return { preset: 'custom' }
  const [lo, hi] = value
  if (!isRelative(lo) || !isRelative(hi)) return { preset: 'custom' }

  if (lo.anchor === 'now' && lo.unit === 'day' && lo.offset <= 0 && matches(hi, 'now', 0, 'day') && enabled('lastNDays')) {
    return { preset: 'lastNDays', days: -lo.offset + 1 }
  }
  if (matches(lo, 'startOfMonth', 0, 'month') && matches(hi, 'endOfMonth', 0, 'month') && enabled('currentMonth')) {
    return { preset: 'currentMonth' }
  }
  if (matches(lo, 'startOfYear', -1, 'year') && matches(hi, 'endOfYear', -1, 'year') && enabled('previousYear')) {
    return { preset: 'previousYear' }
  }
  return { preset: 'custom' }
}

/**
 * Strictly parse a raw day count. Returns a valid integer in `[MIN_DAYS, maxDays]`
 * or `null` for anything else (decimals, negatives, exponent, NaN, zero, > max,
 * empty). Rejection — not clamping — is the single source of truth for what N may
 * become at commit time.
 */
export function parseDays(raw: unknown, maxDays: number): number | null {
  const s = String(raw).trim()
  if (!/^\d+$/.test(s)) return null
  const n = Number(s)
  return Number.isInteger(n) && n >= MIN_DAYS && n <= maxDays ? n : null
}

export function isValidDays(n: unknown, maxDays: number): boolean {
  return typeof n === 'number' && Number.isInteger(n) && n >= MIN_DAYS && n <= maxDays
}
