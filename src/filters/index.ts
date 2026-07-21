/**
 * Composable react-querybuilder filter extensions ("augment, don't replace").
 *
 * - {@link configureFilterFields} decorates existing `Field[]` in place-safe,
 *   non-mutating fashion, enabling named date-range presets and native
 *   multiselect on specific fields.
 * - {@link createPresetValueEditor} builds a value editor that composes with the
 *   consumer's own base `ValueEditor` (or a design-system adapter's editor).
 * - {@link withDateTimeSupport} augments `formatQuery` options with the official
 *   `@react-querybuilder/datetime` processors without narrowing any option.
 */
export { configureFilterFields } from './configureFilterFields'
export { createPresetValueEditor } from './createPresetValueEditor'
export {
  withDateTimeSupport,
  SUPPORTED_DATETIME_FORMATS,
  datetimeRuleProcessorSQL,
  datetimeRuleProcessorParameterized,
} from './export'
export {
  presetToValue,
  detectPreset,
  normalizeDays,
  isValidDays,
  presetNeedsNumber,
  PRESET_LABELS,
  ALL_PRESETS,
  DATE_OPERATOR,
  DATE_OPERATOR_NEGATED,
  DEFAULT_DAYS,
  MIN_DAYS,
  DEFAULT_MAX_DAYS,
} from './presets'

export type {
  DatePresetName,
  DetectedPreset,
  DateRangeValue,
  DatePresetFieldConfig,
  MultiselectFieldConfig,
  FilterFieldsConfig,
  DatePresetFieldMeta,
  CreatePresetValueEditorOptions,
  DecoratedField,
} from './types'
export { DATE_PRESET_META_KEY } from './types'
