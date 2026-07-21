import type { Field } from 'react-querybuilder'
import type {
  DateFieldConfig,
  DateRangeFieldMeta,
  ExtensionsConfig,
  MultiselectFieldConfig,
  MultiselectFieldMeta,
} from './types'
import { DATE_RANGE_OPERATOR, MULTISELECT_OPERATOR, makeDateRangeValue, resolveDefaultDays } from './presets'
import { META_KEY } from './meta'

function textField(name: string, label?: string): Field {
  return { name, label: label ?? name }
}

function dateField(config: DateFieldConfig): Field {
  const defaultDays = resolveDefaultDays(config)
  const defaultPreset = config.defaultPreset ?? config.presets[0]
  const meta: DateRangeFieldMeta = {
    kind: 'dateRange',
    presets: config.presets,
    defaultPreset,
    defaultDays,
  }
  return {
    name: config.name,
    label: config.label ?? config.name,
    operators: [{ name: DATE_RANGE_OPERATOR, label: 'within' }],
    defaultOperator: DATE_RANGE_OPERATOR,
    defaultValue: makeDateRangeValue(defaultPreset, defaultDays),
    [META_KEY]: meta,
  }
}

function multiselectField(config: MultiselectFieldConfig): Field {
  const meta: MultiselectFieldMeta = {
    kind: 'multiselect',
    values: config.values.map((v) => ({ name: v.name, label: v.label ?? v.name })),
  }
  return {
    name: config.name,
    label: config.label ?? config.name,
    operators: [{ name: MULTISELECT_OPERATOR, label: 'is any of' }],
    defaultOperator: MULTISELECT_OPERATOR,
    defaultValue: [],
    [META_KEY]: meta,
  }
}

/**
 * Turn the developer-facing {@link ExtensionsConfig} into a react-querybuilder
 * `fields` array. Fields are emitted in the order: text, date, multiselect.
 */
export function buildFields(config: ExtensionsConfig): Field[] {
  return [
    ...(config.textFields ?? []).map((f) => textField(f.name, f.label)),
    ...(config.dateFields ?? []).map(dateField),
    ...(config.multiselectFields ?? []).map(multiselectField),
  ]
}
