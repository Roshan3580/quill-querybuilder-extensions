import type { Field, RuleType, ValidationResult } from 'react-querybuilder'
import type {
  DatePresetFieldConfig,
  DatePresetFieldMeta,
  FilterFieldsConfig,
  MultiselectFieldConfig,
} from './types'
import { DATE_PRESET_META_KEY } from './types'
import {
  ALL_PRESETS,
  DATE_OPERATOR,
  DATE_OPERATOR_NEGATED,
  DEFAULT_DAYS,
  DEFAULT_MAX_DAYS,
  detectPreset,
  isValidDays,
  presetToValue,
} from './presets'

/**
 * Validator for a date-preset rule. `lastNDays` must carry a valid integer N;
 * recognized presets and `custom` (externally supplied) values are considered
 * valid so they remain editable.
 */
function makeDateValidator(maxDays: number) {
  return (rule: RuleType): boolean | ValidationResult => {
    const detected = detectPreset(rule.value)
    if (detected.preset === 'lastNDays') {
      return isValidDays(detected.days, maxDays)
        ? true
        : { valid: false, reasons: [`"Last N days" must be an integer between 1 and ${maxDays}`] }
    }
    return true
  }
}

/** Validator for a multiselect rule: empty selection is invalid (documented). */
function multiselectValidator(rule: RuleType): boolean | ValidationResult {
  const value = rule.value
  const empty = Array.isArray(value) ? value.length === 0 : !value
  return empty ? { valid: false, reasons: ['Select at least one value'] } : true
}

function decorateDateField(field: Field, config: DatePresetFieldConfig): Field {
  const presets = config.presets ?? ALL_PRESETS
  const defaultPreset = config.defaultPreset ?? presets[0]
  const defaultDays = config.defaultDays ?? DEFAULT_DAYS
  const maxDays = config.maxDays ?? DEFAULT_MAX_DAYS

  const meta: DatePresetFieldMeta = { presets, defaultPreset, defaultDays, maxDays }

  // Spread first so every unrelated property survives; only set what the
  // date-preset behavior requires, and only when the caller has not already
  // provided it (so existing operators/validators/etc. are never discarded).
  return {
    ...field,
    datatype: field.datatype ?? 'date',
    inputType: field.inputType ?? 'date',
    operators:
      field.operators ??
      [
        { name: DATE_OPERATOR, label: 'between' },
        { name: DATE_OPERATOR_NEGATED, label: 'not between' },
      ],
    defaultOperator: field.defaultOperator ?? DATE_OPERATOR,
    defaultValue: field.defaultValue ?? presetToValue(defaultPreset, defaultDays),
    validator: field.validator ?? makeDateValidator(maxDays),
    [DATE_PRESET_META_KEY]: meta,
  }
}

function decorateMultiselectField(field: Field, config: MultiselectFieldConfig): Field {
  const ops = config.operators ?? ['in', 'notIn']
  const opLabels: Record<string, string> = { in: 'in', notIn: 'not in' }
  return {
    ...field,
    valueEditorType: 'multiselect',
    values: config.values.map((v) => ({ name: v.name, label: v.label ?? v.name })),
    operators: field.operators ?? ops.map((name) => ({ name, label: opLabels[name] })),
    defaultOperator: field.defaultOperator ?? ops[0],
    defaultValue: field.defaultValue ?? [],
    validator: field.validator ?? multiselectValidator,
  }
}

/**
 * Decorate specifically-configured fields in an existing react-querybuilder
 * `Field[]`, returning a NEW array. Unconfigured fields are passed through by
 * reference, untouched. Configured fields are shallow-cloned and augmented —
 * the caller's original array and field objects are never mutated.
 */
export function configureFilterFields(fields: Field[], config: FilterFieldsConfig): Field[] {
  const dateConfigs = new Map((config.datePresets ?? []).map((c) => [c.name, c]))
  const msConfigs = new Map((config.multiselect ?? []).map((c) => [c.name, c]))

  return fields.map((field) => {
    const dateConfig = dateConfigs.get(field.name)
    if (dateConfig) return decorateDateField(field, dateConfig)
    const msConfig = msConfigs.get(field.name)
    if (msConfig) return decorateMultiselectField(field, msConfig)
    return field
  })
}
