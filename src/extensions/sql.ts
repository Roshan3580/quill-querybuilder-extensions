import { defaultRuleProcessorSQL, type FullField, type RuleProcessor, type RuleType } from 'react-querybuilder'
import type { DatePresetName, DateRangeValue, MultiselectValue } from './types'
import { normalizeMultiselectValue } from './multiselect'
import { getFieldMeta } from './meta'

/**
 * SQL export targets PostgreSQL-style date functions (`CURRENT_DATE`,
 * `DATE_TRUNC`, `INTERVAL`). These are widely understood and easy to port.
 */

/** Escape a string literal for single-quoted SQL. */
function quote(value: string): string {
  return `'${value.replace(/'/g, "''")}'`
}

/** Build the SQL fragment for a single date-range preset value. */
export function dateRangeToSql(fieldName: string, value: DateRangeValue): string {
  switch (value.preset) {
    case 'lastNDays': {
      const n = Number.isFinite(value.days) ? value.days : 0
      return `${fieldName} >= CURRENT_DATE - INTERVAL '${n}' DAY`
    }
    case 'currentMonth':
      return (
        `(${fieldName} >= DATE_TRUNC('month', CURRENT_DATE) ` +
        `AND ${fieldName} < DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1' MONTH)`
      )
    case 'previousYear':
      return (
        `(${fieldName} >= DATE_TRUNC('year', CURRENT_DATE) - INTERVAL '1' YEAR ` +
        `AND ${fieldName} < DATE_TRUNC('year', CURRENT_DATE))`
      )
    default:
      return ''
  }
}

/** Build the SQL fragment for a multiselect value. */
export function multiselectToSql(fieldName: string, value: MultiselectValue): string {
  const selected = normalizeMultiselectValue(value)
  if (selected.length === 0) {
    // No values selected: match nothing rather than emitting invalid `IN ()`.
    return '(1 = 0)'
  }
  return `${fieldName} IN (${selected.map(quote).join(', ')})`
}

function isDateRangeValue(value: unknown): value is DateRangeValue {
  return (
    !!value &&
    typeof value === 'object' &&
    'preset' in value &&
    ['lastNDays', 'currentMonth', 'previousYear'].includes((value as { preset: DatePresetName }).preset)
  )
}

/**
 * A {@link RuleProcessor} for `formatQuery(..., { format: 'sql' })` that knows how
 * to export the custom filter types and delegates everything else to
 * react-querybuilder's default SQL rule processor. This preserves normal query
 * building and SQL conversion for unrelated fields and operators.
 */
export const extensionsRuleProcessorSQL: RuleProcessor = (rule, options, meta) => {
  const fieldMeta = getFieldMeta(options?.fieldData as FullField | undefined)
  const fieldName = rule.field

  if (fieldMeta?.kind === 'dateRange' && isDateRangeValue(rule.value)) {
    return dateRangeToSql(fieldName, rule.value)
  }

  if (fieldMeta?.kind === 'multiselect') {
    return multiselectToSql(fieldName, rule.value as MultiselectValue)
  }

  // Fallback: ordinary field/operator — use the stock processor unchanged.
  return defaultRuleProcessorSQL(rule as RuleType, options, meta)
}
