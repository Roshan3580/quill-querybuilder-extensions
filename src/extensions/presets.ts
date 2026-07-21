import type { DateFieldConfig, DatePresetName, DateRangeValue } from './types'

/**
 * The custom operator used for date-range rules. Date fields expose exactly one
 * operator so the UI reads naturally ("Created At within ...") and the preset
 * dropdown carries the real semantics.
 */
export const DATE_RANGE_OPERATOR = 'dateWithin'

/**
 * The operator used for multiselect rules. We reuse react-querybuilder's built-in
 * `in` operator so ordinary SQL semantics and tooling continue to apply.
 */
export const MULTISELECT_OPERATOR = 'in'

/** Human-readable labels for each preset (used in the preset dropdown). */
export const PRESET_LABELS: Record<DatePresetName, string> = {
  lastNDays: 'In the last N days',
  currentMonth: 'In the current month',
  previousYear: 'In the previous year',
}

/** Whether a preset requires an additional numeric input. */
export function presetNeedsNumber(preset: DatePresetName): boolean {
  return preset === 'lastNDays'
}

const DEFAULT_DAYS = 7

/** Resolve the default `days` value for a date field. */
export function resolveDefaultDays(config: Pick<DateFieldConfig, 'defaultDays'>): number {
  return typeof config.defaultDays === 'number' && Number.isFinite(config.defaultDays)
    ? config.defaultDays
    : DEFAULT_DAYS
}

/** Build the value stored for a given preset. */
export function makeDateRangeValue(preset: DatePresetName, days: number): DateRangeValue {
  return preset === 'lastNDays' ? { preset, days } : { preset }
}

/**
 * Coerce whatever is currently in a rule's `value` into a well-formed
 * {@link DateRangeValue}, given the field's enabled presets. Handles the
 * empty-string placeholder react-querybuilder assigns to new rules.
 */
export function normalizeDateRangeValue(
  value: unknown,
  presets: DatePresetName[],
  defaultPreset: DatePresetName,
  defaultDays: number,
): DateRangeValue {
  if (
    value &&
    typeof value === 'object' &&
    'preset' in value &&
    presets.includes((value as { preset: DatePresetName }).preset)
  ) {
    const preset = (value as { preset: DatePresetName }).preset
    if (preset === 'lastNDays') {
      const rawDays = (value as { days?: unknown }).days
      const days = typeof rawDays === 'number' && Number.isFinite(rawDays) ? rawDays : defaultDays
      return { preset, days }
    }
    return { preset }
  }
  const fallback = presets.includes(defaultPreset) ? defaultPreset : presets[0]
  return makeDateRangeValue(fallback, defaultDays)
}
