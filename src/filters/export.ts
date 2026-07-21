import type { ExportFormat, Field, FormatQueryOptions, RuleProcessor, RuleType } from 'react-querybuilder'
import type { RelativeDateTimeValue } from '@react-querybuilder/datetime'
import type { DateTimeSupportOptions } from './types'
import { DATETIME_RULE_PROCESSORS, dateTimeAPI } from './adapter'
import { FilterExportError } from './errors'
import { isValidBetweenValue } from './presets'

/** Formats for which a datetime rule processor is available. */
export const SUPPORTED_DATETIME_FORMATS = Object.keys(DATETIME_RULE_PROCESSORS) as ExportFormat[]

type IsDateFieldOpt = FormatQueryOptions['context'] extends infer C
  ? C extends { isDateField?: infer T }
    ? T
    : unknown
  : unknown

/** Apply a caller-provided `context.isDateField` in all of its accepted forms. */
function applyCallerIsDateField(v: unknown, rule: RuleType, opts: unknown): boolean {
  if (v == null) return false
  if (typeof v === 'boolean') return v
  if (typeof v === 'function') return !!(v as (r: RuleType, o: unknown) => unknown)(rule, opts)
  const fieldData = (opts as { fieldData?: Record<string, unknown> } | undefined)?.fieldData
  if (Array.isArray(v)) {
    return v.some((cond) => Object.entries(cond as Record<string, unknown>).every(([k, val]) => fieldData?.[k] === val))
  }
  if (typeof v === 'object') {
    return Object.entries(v as Record<string, unknown>).every(([k, val]) => fieldData?.[k] === val)
  }
  return false
}

const BETWEEN_OPS = new Set(['between', 'notbetween'])
const NO_VALUE_OPS = new Set(['null', 'notnull'])
const ANCHOR_RE = /^(start|end)Of(Day|Week|Month|Year)$/

/** Resolve a single date bound to a concrete `Date` using the Day.js adapter. */
function resolveBound(bound: RelativeDateTimeValue | string, base: Date): Date {
  if (typeof bound === 'string') return dateTimeAPI.toDate(bound)
  let d: Date | string = base
  if (bound.anchor !== 'now') {
    const m = ANCHOR_RE.exec(bound.anchor)
    if (m) {
      const unit = m[2].toLowerCase() as 'day' | 'week' | 'month' | 'year'
      d = m[1] === 'start' ? dateTimeAPI.startOf(d, unit) : dateTimeAPI.endOf(d, unit)
    }
  }
  if (bound.offset) d = dateTimeAPI.add(d, bound.offset, bound.unit)
  return dateTimeAPI.toDate(d)
}

/**
 * Fail closed: throw a descriptive {@link FilterExportError} for any configured
 * date rule whose value cannot be safely exported. Structural checks (valid
 * two-bound array; known anchors/units; finite offsets; ISO absolute strings)
 * come from {@link isValidBetweenValue}; reversed bounds are detected by
 * resolving both ends with the Day.js adapter.
 */
function assertExportableDateRule(rule: RuleType, base: Date): void {
  const op = String(rule.operator).toLowerCase()
  if (NO_VALUE_OPS.has(op)) return
  if (!BETWEEN_OPS.has(op)) return // out-of-scope operators: leave to the processor
  const value = rule.value
  if (!isValidBetweenValue(value)) {
    throw new FilterExportError(
      `field "${rule.field}" (${rule.operator}): malformed date range value ${JSON.stringify(value)} — ` +
        `expected two valid bounds (relative with known anchor/unit and finite offset, or ISO 'YYYY-MM-DD').`,
    )
  }
  const lo = resolveBound(value[0], base)
  const hi = resolveBound(value[1], base)
  if (!dateTimeAPI.isValid(lo) || !dateTimeAPI.isValid(hi)) {
    throw new FilterExportError(`field "${rule.field}" (${rule.operator}): date range bound did not resolve to a valid date.`)
  }
  if (dateTimeAPI.isAfter(lo, hi)) {
    throw new FilterExportError(`field "${rule.field}" (${rule.operator}): reversed date range (lower bound is after upper bound).`)
  }
}

/**
 * Build the `fields` array passed to `formatQuery`. Configured date fields are
 * represented by validator-free `datatype: 'date'` descriptors, for two reasons:
 *  - date-only materialization (parameterized formats) reads `fieldData.datatype`;
 *  - keeping them validator-free means `formatQuery` does not pre-validate date
 *    rules into a fallback expression, so our rule processor is the sole authority
 *    and fails closed (throws) for malformed values instead of emitting `(1 = 1)`.
 * Non-date caller fields are preserved as-is.
 */
function buildExportFields(callerFields: FormatQueryOptions['fields'], dateFields: Set<string>): FormatQueryOptions['fields'] {
  const descriptors = [...dateFields].map((name) => ({ name, value: name, label: name, datatype: 'date' }) as unknown as Field)
  if (!Array.isArray(callerFields)) return descriptors
  const nonDate = (callerFields as Field[]).filter((f) => !dateFields.has(f.name))
  return [...nonDate, ...descriptors]
}

/**
 * Create an options-augmenter bound to the configured dynamic-date field names.
 * Export correctness does not depend on the caller passing `fields`: date
 * detection is driven by the configured names via a composed `context.isDateField`,
 * and validator-free `datatype: 'date'` descriptors are injected for the date
 * fields.
 *
 * Behavior:
 * - Composes `context.isDateField` = (configured date field) OR (caller's isDateField).
 * - Routes configured date rules through the official datetime processor; all other
 *   rules through the caller's `ruleProcessor` (or normal defaults if none).
 * - Fails closed: a malformed/reversed/unsupported configured date value throws a
 *   descriptive {@link FilterExportError} (field name, operator, reason) — never
 *   `(1 = 1)`, `[object Object]`, malformed SQL, or an internal datetime crash.
 * - Preserves every other option and context property untouched.
 * - Throws for a `format` with no datetime processor.
 */
export function createDateTimeSupport({ dateFieldNames }: DateTimeSupportOptions) {
  const dateFields = new Set(dateFieldNames)

  return function withDateTimeSupport(options: FormatQueryOptions = {}): FormatQueryOptions {
    const format = (options.format ?? 'sql') as ExportFormat
    const datetimeProcessor = DATETIME_RULE_PROCESSORS[format]
    if (!datetimeProcessor) {
      throw new FilterExportError(
        `no date/time rule processor for format "${format}". Supported: ${SUPPORTED_DATETIME_FORMATS.join(', ')}. ` +
          `Pass an explicit ruleProcessor to override.`,
      )
    }

    const callerIsDateField = (options.context as { isDateField?: IsDateFieldOpt } | undefined)?.isDateField
    const composedIsDateField = (rule: RuleType, opts: unknown): boolean =>
      dateFields.has(rule.field) || applyCallerIsDateField(callerIsDateField, rule, opts)

    const base = (options.context as { relativeDateTimeBase?: Date } | undefined)?.relativeDateTimeBase ?? new Date()

    const callerRuleProcessor = options.ruleProcessor
    const composedRuleProcessor: RuleProcessor = (rule, opts, meta) => {
      if (dateFields.has(rule.field)) {
        assertExportableDateRule(rule, base)
        return datetimeProcessor(rule, opts, meta)
      }
      if (callerRuleProcessor) return callerRuleProcessor(rule, opts, meta)
      // No caller processor: the datetime processor delegates non-date rules to
      // the standard default processor, preserving normal behavior.
      return datetimeProcessor(rule, opts, meta)
    }

    return {
      ...options,
      fields: buildExportFields(options.fields, dateFields),
      ruleProcessor: composedRuleProcessor,
      context: { ...options.context, isDateField: composedIsDateField },
    }
  }
}
