import type { ExportFormat, FormatQueryOptions, RuleProcessor, RuleType } from 'react-querybuilder'
import type { DateTimeSupportOptions } from './types'
import { DATETIME_RULE_PROCESSORS } from './adapter'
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

/**
 * Create an options-augmenter bound to the configured dynamic-date field names.
 * Export correctness no longer depends on the caller passing `fields`: date
 * detection is driven by the configured names via a composed `context.isDateField`.
 *
 * Behavior:
 * - Composes `context.isDateField` = (configured date field) OR (caller's isDateField).
 * - Routes configured date rules through the official datetime processor, and all
 *   other rules through the caller's `ruleProcessor` (or normal defaults if none).
 * - Preserves every other option and context property untouched.
 * - Validates configured date `between`/`notBetween` values before export and
 *   throws a descriptive {@link FilterExportError} for malformed values (so the
 *   datetime processor can never crash internally or emit `[object Object]`).
 * - Throws for a `format` with no datetime processor.
 */
export function createDateTimeSupport({ dateFieldNames, defaultFields }: DateTimeSupportOptions) {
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

    const callerRuleProcessor = options.ruleProcessor
    const composedRuleProcessor: RuleProcessor = (rule, opts, meta) => {
      if (dateFields.has(rule.field)) {
        const op = String(rule.operator).toLowerCase()
        if (BETWEEN_OPS.has(op) && !isValidBetweenValue(rule.value)) {
          throw new FilterExportError(
            `field "${rule.field}" has a malformed date range value: ${JSON.stringify(rule.value)}. ` +
              `Expected a two-element array of relative bounds with known anchors/units.`,
          )
        }
        return datetimeProcessor(rule, opts, meta)
      }
      if (callerRuleProcessor) return callerRuleProcessor(rule, opts, meta)
      // No caller processor: the datetime processor delegates non-date rules to
      // the standard default processor, preserving normal behavior.
      return datetimeProcessor(rule, opts, meta)
    }

    return {
      ...options,
      // Default to the configured (decorated) fields so date-only materialization
      // is preserved for parameterized formats even when the caller omits `fields`.
      fields: options.fields ?? defaultFields,
      ruleProcessor: composedRuleProcessor,
      context: { ...options.context, isDateField: composedIsDateField },
    }
  }
}
