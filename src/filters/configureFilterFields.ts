import type { Field } from 'react-querybuilder'
import type { DatePresetFieldConfig, DatePresetFieldMeta, MultiselectFieldConfig } from './types'
import { DATE_PRESET_META_KEY } from './types'
import { FilterConfigurationError } from './errors'
import {
  ALL_PRESETS,
  DATE_OPERATOR,
  DATE_OPERATOR_NEGATED,
  DEFAULT_DAYS,
  DEFAULT_MAX_DAYS,
  MIN_DAYS,
  presetToValue,
} from './presets'
import { composeValidators, makeDateValidator, multiselectValidator } from './validate'

/** Config accepted by {@link configureFilterFields}. */
export interface ConfigureConfig {
  datePresets?: DatePresetFieldConfig[]
  multiselect?: MultiselectFieldConfig[]
}

type OperatorEntry = string | { name: string; label?: string; [k: string]: unknown }

/** Read an operator entry's name whether it's a string or an object. */
function operatorName(op: OperatorEntry): string {
  return typeof op === 'string' ? op : op.name
}

/**
 * Merge required operators into a field's existing operators: preserve every
 * existing operator and its order, append only missing required ones, never
 * duplicate. Produces a NEW array (caller's array is not mutated). Idempotent.
 */
function mergeOperators(
  existing: readonly OperatorEntry[] | undefined,
  required: { name: string; label: string }[],
): OperatorEntry[] {
  const base: OperatorEntry[] = existing ? [...existing] : []
  const present = new Set(base.map(operatorName))
  const merged = [...base]
  for (const req of required) {
    if (!present.has(req.name)) {
      merged.push(req)
      present.add(req.name)
    }
  }
  return merged
}

function assertCompatibleDateDatatype(field: Field): void {
  const dt = (field as { datatype?: unknown }).datatype
  if (dt != null && String(dt).toLowerCase() !== 'date') {
    throw new FilterConfigurationError(
      `field "${field.name}" declares datatype "${String(dt)}", which is incompatible with date-only ` +
        `dynamic-date support. Timestamp/datetime ranges need exclusive upper bounds and are a future extension. ` +
        `Remove the datatype or set it to "date".`,
    )
  }
}

function validateDateConfig(field: Field, config: DatePresetFieldConfig): DatePresetFieldMeta {
  assertCompatibleDateDatatype(field)

  const presets = config.presets ?? ALL_PRESETS
  if (presets.length === 0) {
    throw new FilterConfigurationError(`date field "${config.name}" has an empty preset list`)
  }
  const unknown = presets.filter((p) => !ALL_PRESETS.includes(p))
  if (unknown.length > 0) {
    throw new FilterConfigurationError(`date field "${config.name}" has unknown preset(s): ${unknown.join(', ')}`)
  }
  const defaultPreset = config.defaultPreset ?? presets[0]
  if (!presets.includes(defaultPreset)) {
    throw new FilterConfigurationError(
      `date field "${config.name}" defaultPreset "${defaultPreset}" is not in its enabled presets [${presets.join(', ')}]`,
    )
  }
  const maxDays = config.maxDays ?? DEFAULT_MAX_DAYS
  if (!Number.isInteger(maxDays) || maxDays < 1) {
    throw new FilterConfigurationError(`date field "${config.name}" maxDays must be an integer >= 1 (got ${maxDays})`)
  }
  const defaultDays = config.defaultDays ?? DEFAULT_DAYS
  if (!Number.isInteger(defaultDays) || defaultDays < MIN_DAYS || defaultDays > maxDays) {
    throw new FilterConfigurationError(
      `date field "${config.name}" defaultDays must be an integer between ${MIN_DAYS} and ${maxDays} (got ${defaultDays})`,
    )
  }
  return { presets, defaultPreset, defaultDays, maxDays }
}

function validateMultiselectConfig(config: MultiselectFieldConfig): void {
  const names = config.values.map((v) => v.name)
  const dupes = names.filter((n, i) => names.indexOf(n) !== i)
  if (dupes.length > 0) {
    throw new FilterConfigurationError(
      `multiselect field "${config.name}" has duplicate option name(s): ${[...new Set(dupes)].join(', ')}`,
    )
  }
}

function decorateDateField(field: Field, meta: DatePresetFieldMeta): Field {
  return {
    ...field,
    datatype: (field as { datatype?: string }).datatype ?? 'date',
    inputType: field.inputType ?? 'date',
    operators: mergeOperators(field.operators as OperatorEntry[] | undefined, [
      { name: DATE_OPERATOR, label: 'between' },
      { name: DATE_OPERATOR_NEGATED, label: 'not between' },
    ]) as Field['operators'],
    defaultOperator: field.defaultOperator ?? DATE_OPERATOR,
    defaultValue: field.defaultValue ?? presetToValue(meta.defaultPreset, meta.defaultDays),
    validator: composeValidators(field.validator, makeDateValidator(meta.maxDays)),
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
    operators: mergeOperators(
      field.operators as OperatorEntry[] | undefined,
      ops.map((name) => ({ name, label: opLabels[name] })),
    ) as Field['operators'],
    defaultOperator: field.defaultOperator ?? ops[0],
    // No defaultValue seeded: react-querybuilder initializes the value per its
    // storage mode (array with listsAsArrays, else comma string).
    validator: composeValidators(field.validator, multiselectValidator),
  }
}

/**
 * Decorate specifically-configured fields in an existing react-querybuilder
 * `Field[]`, returning a NEW array. Unconfigured fields are passed through by
 * reference, untouched. Configured fields are shallow-cloned and augmented —
 * the caller's array, field objects, and operator arrays are never mutated.
 * Idempotent. Throws {@link FilterConfigurationError} for invalid configuration.
 */
export function configureFilterFields(fields: Field[], config: ConfigureConfig): Field[] {
  const dateConfigs = config.datePresets ?? []
  const msConfigs = config.multiselect ?? []
  const fieldNames = new Set(fields.map((f) => f.name))

  // Cross-cutting validation before any decoration.
  const seenDate = new Set<string>()
  for (const c of dateConfigs) {
    if (!fieldNames.has(c.name)) throw new FilterConfigurationError(`date field "${c.name}" does not exist in fields`)
    if (seenDate.has(c.name)) throw new FilterConfigurationError(`duplicate date configuration for field "${c.name}"`)
    seenDate.add(c.name)
  }
  const seenMs = new Set<string>()
  for (const c of msConfigs) {
    if (!fieldNames.has(c.name)) throw new FilterConfigurationError(`multiselect field "${c.name}" does not exist in fields`)
    if (seenMs.has(c.name)) throw new FilterConfigurationError(`duplicate multiselect configuration for field "${c.name}"`)
    seenMs.add(c.name)
  }
  for (const name of seenDate) {
    if (seenMs.has(name)) {
      throw new FilterConfigurationError(`field "${name}" is configured as both a date-preset and a multiselect field`)
    }
  }

  const dateMeta = new Map<string, DatePresetFieldMeta>()
  for (const c of dateConfigs) {
    const field = fields.find((f) => f.name === c.name)!
    dateMeta.set(c.name, validateDateConfig(field, c))
  }
  const msMap = new Map<string, MultiselectFieldConfig>()
  for (const c of msConfigs) {
    validateMultiselectConfig(c)
    msMap.set(c.name, c)
  }

  return fields.map((field) => {
    const meta = dateMeta.get(field.name)
    if (meta) return decorateDateField(field, meta)
    const ms = msMap.get(field.name)
    if (ms) return decorateMultiselectField(field, ms)
    return field
  })
}
