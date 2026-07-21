import type { ComponentType } from 'react'
import type { Field, RuleGroupTypeAny, ValueEditorProps, RuleValidator } from 'react-querybuilder'
import type { RelativeDateTimeValue } from '@react-querybuilder/datetime'

/**
 * Named date-range presets exposed in the editor UI. Each maps to a canonical
 * two-element `between` value built from the datetime package's
 * {@link RelativeDateTimeValue} shape. Preset identity is never stored in
 * `rule.value` — it is inferred from the canonical bounds.
 */
export type DatePresetName = 'lastNDays' | 'currentMonth' | 'previousYear'

/**
 * Result of classifying a stored `between` value:
 * - a recognized, still-enabled named preset (with N for `lastNDays`), or
 * - `custom` — a structurally valid relative range that is not a named preset
 *   (or is a preset no longer enabled for the field). Custom values remain
 *   editable and are never rewritten by rendering.
 */
export type DetectedPreset =
  | { preset: 'lastNDays'; days: number }
  | { preset: 'currentMonth' }
  | { preset: 'previousYear' }
  | { preset: 'custom' }

/** Canonical stored value for a date-range rule: a two-element `between` array. */
export type DateRangeValue = [RelativeDateTimeValue, RelativeDateTimeValue]

/** Per-field configuration for a date-preset field (date-only scope). */
export interface DatePresetFieldConfig {
  /** Name of an existing field to decorate. */
  name: string
  /** Enabled presets, in dropdown order. Must be non-empty. Defaults to all three. */
  presets?: readonly DatePresetName[]
  /** Preset used for a newly created rule's default value. Must be in `presets`. Defaults to `presets[0]`. */
  defaultPreset?: DatePresetName
  /** Default N for `lastNDays`. Must be an integer in `[1, maxDays]`. Defaults to 7. */
  defaultDays?: number
  /** Maximum N for `lastNDays`. Must be `>= 1`. Defaults to {@link DEFAULT_MAX_DAYS}. */
  maxDays?: number
}

/** Per-field configuration for a native multiselect field. */
export interface MultiselectFieldConfig {
  /** Name of an existing field to decorate. */
  name: string
  /** Allowed options (unique names). `label` defaults to `name`. */
  values: { name: string; label?: string }[]
  /** Which set operators to expose. Defaults to `['in', 'notIn']`. */
  operators?: ('in' | 'notIn')[]
}

/** Metadata attached (non-destructively) to a decorated date-preset field. */
export interface DatePresetFieldMeta {
  presets: readonly DatePresetName[]
  defaultPreset: DatePresetName
  defaultDays: number
  maxDays: number
}

/** The `_datePreset` metadata key on a decorated field. */
export const DATE_PRESET_META_KEY = '_datePreset'

/** A `Field` decorated with date-preset metadata. */
export type DecoratedField = Field & { [DATE_PRESET_META_KEY]?: DatePresetFieldMeta }

/** Options for {@link createFilterExtensions}. */
export interface FilterExtensionsConfig {
  /** The consuming app's existing react-querybuilder fields. Not mutated. */
  fields: Field[]
  datePresets?: DatePresetFieldConfig[]
  multiselect?: MultiselectFieldConfig[]
  /**
   * The base value editor the composed editor delegates to — react-querybuilder's
   * `ValueEditor`, or a compatibility package's editor (`AntDValueEditor`, …).
   * Defaults to react-querybuilder's `ValueEditor`.
   */
  baseValueEditor?: ComponentType<ValueEditorProps>
}

/** The object returned by {@link createFilterExtensions}. */
export interface FilterExtensions {
  /** Decorated fields for `<QueryBuilder fields=… />`. */
  fields: Field[]
  /** Composed value editor for `controlElements.valueEditor`. Stable identity. */
  ValueEditor: ComponentType<ValueEditorProps>
  /**
   * Provider that must wrap `<QueryBuilder>`: wires the datetime provider so the
   * custom-range editor inherits the injected base editor, and pins the dayjs
   * date adapter. Stable identity.
   */
  Provider: ComponentType<{ children: React.ReactNode }>
  /**
   * Augments `formatQuery` options with date/time support bound to the configured
   * date fields — no `fields` argument is required at export time.
   */
  withDateTimeSupport: (options?: import('react-querybuilder').FormatQueryOptions) => import('react-querybuilder').FormatQueryOptions
  /** Names of the fields configured as dynamic date fields. */
  dateFieldNames: readonly string[]
}

/** Options for the lower-level {@link createDateTimeSupport}. */
export interface DateTimeSupportOptions {
  /** Field names treated as dynamic date fields (drives `context.isDateField`). */
  dateFieldNames: readonly string[]
  /**
   * Fields to default `options.fields` to when the caller omits them. Supplying
   * the decorated fields (which carry `datatype: 'date'`) preserves date-only
   * materialization for parameterized formats without requiring the caller to
   * pass `fields` at export time.
   */
  defaultFields?: Field[]
}

export type { RuleValidator, RuleGroupTypeAny }
