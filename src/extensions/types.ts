import type { ComponentType } from 'react'
import type { Field, RuleGroupType, RuleProcessor, ValueEditorProps } from 'react-querybuilder'

/**
 * The set of dynamic date-range presets supported by the extension.
 *
 * - `lastNDays`     — "in the last N days" (requires a number input)
 * - `currentMonth`  — "in the current month" (no additional input)
 * - `previousYear`  — "in the previous year" (no additional input)
 */
export type DatePresetName = 'lastNDays' | 'currentMonth' | 'previousYear'

/** Kind marker stored on a field so editors/SQL export can dispatch on it. */
export type ExtensionKind = 'dateRange' | 'multiselect'

/** A single option in a multiselect field. `label` defaults to `name`. */
export interface MultiselectOption {
  name: string
  label?: string
}

/** Ordinary text field — behaves exactly like a stock react-querybuilder field. */
export interface TextFieldConfig {
  name: string
  label?: string
}

/** Dynamic date-range field configuration. */
export interface DateFieldConfig {
  name: string
  label?: string
  /** Enabled presets, in the order they should appear in the dropdown. */
  presets: DatePresetName[]
  /** Preset selected when a rule is first created. Defaults to `presets[0]`. */
  defaultPreset?: DatePresetName
  /** Default value of N for the `lastNDays` preset. Defaults to `7`. */
  defaultDays?: number
}

/** Multiselect string field configuration. */
export interface MultiselectFieldConfig {
  name: string
  label?: string
  /** Allowed values the user may pick from. */
  values: MultiselectOption[]
}

/** The single developer-facing configuration object. */
export interface ExtensionsConfig {
  textFields?: TextFieldConfig[]
  dateFields?: DateFieldConfig[]
  multiselectFields?: MultiselectFieldConfig[]
}

/** Metadata attached to a generated field under the `_rqbx` key. */
export interface DateRangeFieldMeta {
  kind: 'dateRange'
  presets: DatePresetName[]
  defaultPreset: DatePresetName
  defaultDays: number
}

export interface MultiselectFieldMeta {
  kind: 'multiselect'
  values: Required<MultiselectOption>[]
}

export type ExtensionFieldMeta = DateRangeFieldMeta | MultiselectFieldMeta

/** Stored rule-value shape for a date-range rule. */
export type DateRangeValue =
  | { preset: 'lastNDays'; days: number }
  | { preset: 'currentMonth' }
  | { preset: 'previousYear' }

/** Stored rule-value shape for a multiselect rule (array of selected `name`s). */
export type MultiselectValue = string[]

/** The object returned by {@link createRqbExtensions}. */
export interface RqbExtensions {
  /** Fields ready to pass to `<QueryBuilder fields={...} />`. */
  fields: Field[]
  /** Control elements to pass to `<QueryBuilder controlElements={...} />`. */
  controlElements: { valueEditor: ComponentType<ValueEditorProps> }
  /** Rule processor for `formatQuery(query, { format: 'sql', ruleProcessor })`. */
  ruleProcessor: RuleProcessor
  /** Convenience wrapper around `formatQuery` bound to these fields. */
  formatSql: (query: RuleGroupType) => string
}
