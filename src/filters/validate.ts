import type { RuleType, RuleValidator, ValidationResult } from 'react-querybuilder'
import { detectPreset, isValidBetweenValue, isValidDays } from './presets'

type ValidatorReturn = boolean | ValidationResult

function toResult(r: ValidatorReturn | undefined): { valid: boolean; reasons: unknown[] } {
  if (r === undefined) return { valid: true, reasons: [] }
  if (typeof r === 'boolean') return { valid: r, reasons: [] }
  return { valid: r.valid, reasons: Array.isArray(r.reasons) ? r.reasons : [] }
}

/**
 * Compose a caller's validator (if any) with the extension validator. Each is
 * invoked exactly once. The rule is invalid if either says so, and reason
 * messages from both are preserved. Returns a shape react-querybuilder accepts.
 */
export function composeValidators(
  callerValidator: RuleValidator | undefined,
  extensionValidator: RuleValidator,
): RuleValidator {
  return (rule: RuleType): ValidatorReturn => {
    const a = toResult(callerValidator?.(rule))
    const b = toResult(extensionValidator(rule))
    const valid = a.valid && b.valid
    const reasons = [...a.reasons, ...b.reasons]
    if (valid && reasons.length === 0) return true
    return { valid, reasons }
  }
}

/**
 * Extension validator for a date-preset field. Requires a structurally valid
 * two-bound relative value; for the `lastNDays` shape, N must be an integer in
 * `[1, maxDays]`. Recognized presets and other structurally valid custom ranges
 * are valid (so they remain editable); malformed values are invalid.
 */
export function makeDateValidator(maxDays: number): RuleValidator {
  return (rule: RuleType): ValidatorReturn => {
    if (!isValidBetweenValue(rule.value)) {
      return { valid: false, reasons: ['Date range must be a valid two-bound relative value'] }
    }
    const detected = detectPreset(rule.value)
    if (detected.preset === 'lastNDays' && !isValidDays(detected.days, maxDays)) {
      return { valid: false, reasons: [`"Last N days" must be an integer between 1 and ${maxDays}`] }
    }
    return true
  }
}

/**
 * Extension validator for a multiselect field. An empty selection is invalid in
 * both storage modes: `[]` (listsAsArrays=true) and `''` (comma-separated,
 * listsAsArrays=false). A comma string with only separators/whitespace is empty.
 */
export function multiselectValidator(rule: RuleType): ValidatorReturn {
  const v = rule.value
  const empty = Array.isArray(v)
    ? v.length === 0
    : typeof v === 'string'
      ? v.split(',').every((s) => s.trim() === '')
      : v == null || v === ''
  return empty ? { valid: false, reasons: ['Select at least one value'] } : true
}
