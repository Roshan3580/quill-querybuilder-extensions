/**
 * Public entry point for the react-querybuilder custom filter extensions.
 *
 * Two custom, user-friendly filter types are provided:
 *  1. Dynamic date ranges (last N days / current month / previous year)
 *  2. Multiselect string filters
 *
 * The main entry point is {@link createRqbExtensions}. Lower-level pieces are
 * also exported so a consuming app can compose its own integration or swap in
 * design-system components.
 */
export { createRqbExtensions } from './createExtensions'
export { buildFields } from './buildFields'
export { ExtendedValueEditor } from './ValueEditor'
export { DateRangeEditor } from './dateRange'
export { MultiselectEditor, normalizeMultiselectValue } from './multiselect'
export {
  extensionsRuleProcessorSQL,
  dateRangeToSql,
  multiselectToSql,
} from './sql'
export { getFieldMeta } from './meta'
export {
  DATE_RANGE_OPERATOR,
  MULTISELECT_OPERATOR,
  PRESET_LABELS,
  makeDateRangeValue,
  normalizeDateRangeValue,
  presetNeedsNumber,
} from './presets'

export type {
  DatePresetName,
  ExtensionKind,
  MultiselectOption,
  TextFieldConfig,
  DateFieldConfig,
  MultiselectFieldConfig,
  ExtensionsConfig,
  DateRangeFieldMeta,
  MultiselectFieldMeta,
  ExtensionFieldMeta,
  DateRangeValue,
  MultiselectValue,
  RqbExtensions,
} from './types'
