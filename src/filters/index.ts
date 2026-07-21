/**
 * Composable, date-only dynamic-filter extensions for react-querybuilder
 * ("augment, don't replace"), built on `@react-querybuilder/datetime` (Day.js).
 *
 * High-level entry point: {@link createFilterExtensions}. Lower-level pieces are
 * exported for advanced composition.
 */
export { createFilterExtensions } from './createFilterExtensions'
export { configureFilterFields, type ConfigureConfig } from './configureFilterFields'
export { createPresetValueEditor, type CreatePresetValueEditorOptions } from './createPresetValueEditor'
export { createFilterProvider } from './provider'
export { createDateTimeSupport, SUPPORTED_DATETIME_FORMATS } from './export'
export { dateTimeAPI } from './adapter'
export { composeValidators, makeDateValidator, multiselectValidator } from './validate'
export { FilterConfigurationError, FilterExportError } from './errors'
export {
  presetToValue,
  detectPreset,
  parseDays,
  isValidDays,
  isValidBetweenValue,
  isValidBound,
  presetNeedsNumber,
  PRESET_LABELS,
  ALL_PRESETS,
  DATE_OPERATOR,
  DATE_OPERATOR_NEGATED,
  DEFAULT_DAYS,
  MIN_DAYS,
  DEFAULT_MAX_DAYS,
} from './presets'

// The datetime provider is re-exported for consumers who compose their own tree.
export { QueryBuilderDateTime } from '@react-querybuilder/datetime/ui'

export type {
  DatePresetName,
  DetectedPreset,
  DateRangeValue,
  DatePresetFieldConfig,
  MultiselectFieldConfig,
  DatePresetFieldMeta,
  DecoratedField,
  FilterExtensionsConfig,
  FilterExtensions,
  DateTimeSupportOptions,
} from './types'
export { DATE_PRESET_META_KEY } from './types'
