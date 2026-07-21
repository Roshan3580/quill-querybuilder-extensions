import type { ComponentType } from 'react'
import type { Field, ValueEditorProps } from 'react-querybuilder'
import type { RelativeDateTimeValue } from '@react-querybuilder/datetime'

/**
 * Named date-range presets exposed in the editor UI. Each maps to a canonical
 * two-element `between` value built from the datetime package's
 * {@link RelativeDateTimeValue} shape.
 */
export type DatePresetName = 'lastNDays' | 'currentMonth' | 'previousYear'

/** A recognized preset plus (for `lastNDays`) its day count. `custom` = an
 *  unrecognized `between` value supplied externally. */
export type DetectedPreset =
  | { preset: 'lastNDays'; days: number }
  | { preset: 'currentMonth' }
  | { preset: 'previousYear' }
  | { preset: 'custom' }

/** Canonical stored value for a date-range rule: a two-element `between` array. */
export type DateRangeValue = [RelativeDateTimeValue, RelativeDateTimeValue]

/** Per-field configuration for a date-preset field. */
export interface DatePresetFieldConfig {
  /** Name of an existing field to decorate. */
  name: string
  /** Enabled presets, in dropdown order. Defaults to all three. */
  presets?: readonly DatePresetName[]
  /** Preset used for a newly created rule's default value. Defaults to `presets[0]`. */
  defaultPreset?: DatePresetName
  /** Default N for `lastNDays`. Defaults to 7. */
  defaultDays?: number
  /** Maximum N for `lastNDays`. Defaults to {@link DEFAULT_MAX_DAYS}. */
  maxDays?: number
}

/** Per-field configuration for a native multiselect field. */
export interface MultiselectFieldConfig {
  /** Name of an existing field to decorate. */
  name: string
  /** Allowed options. `label` defaults to `name`. */
  values: { name: string; label?: string }[]
  /** Which set operators to expose. Defaults to `['in', 'notIn']`. */
  operators?: ('in' | 'notIn')[]
}

/** The single configuration object passed to {@link configureFilterFields}. */
export interface FilterFieldsConfig {
  datePresets?: DatePresetFieldConfig[]
  multiselect?: MultiselectFieldConfig[]
}

/** Metadata attached (non-destructively) to a decorated date-preset field. */
export interface DatePresetFieldMeta {
  presets: readonly DatePresetName[]
  defaultPreset: DatePresetName
  defaultDays: number
  maxDays: number
}

/** Options for {@link createPresetValueEditor}. */
export interface CreatePresetValueEditorOptions {
  /**
   * The base value editor to compose with — react-querybuilder's `ValueEditor`,
   * or a compatibility package's editor (`AntDValueEditor`, `MaterialValueEditor`,
   * `MantineValueEditor`, `ChakraValueEditor`, …). The preset selector, the numeric
   * input, and the ordinary-field fallback are all rendered through this component,
   * so the consumer's design system is used throughout.
   */
  baseValueEditor: ComponentType<ValueEditorProps>
  /**
   * Editor used for externally-supplied `between` values that don't match a named
   * preset, so they remain editable. Defaults to the datetime package's
   * `RelativeDateTimeValueEditor`.
   */
  relativeValueEditor?: ComponentType<ValueEditorProps>
}

/** The `_datePreset` metadata key on a decorated field. */
export const DATE_PRESET_META_KEY = '_datePreset'

/** A `Field` decorated with date-preset metadata. */
export type DecoratedField = Field & { [DATE_PRESET_META_KEY]?: DatePresetFieldMeta }
