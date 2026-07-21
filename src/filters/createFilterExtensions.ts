import { ValueEditor } from 'react-querybuilder'
import type { FilterExtensions, FilterExtensionsConfig } from './types'
import { configureFilterFields } from './configureFilterFields'
import { createPresetValueEditor } from './createPresetValueEditor'
import { createFilterProvider } from './provider'
import { createDateTimeSupport } from './export'

/**
 * The single high-level entry point. Decorates the caller's existing `Field[]`,
 * composes a value editor over the injected base editor, builds the datetime
 * `Provider`, and returns an export augmenter bound to the configured date
 * fields (so `formatQuery` needs no `fields` argument for correctness).
 *
 * IMPORTANT: call this once at module scope. The returned `ValueEditor` and
 * `Provider` are React components whose identity must be stable across renders;
 * creating them inside a render would remount the tree and lose input focus.
 *
 * @example
 * // module scope
 * const filters = createFilterExtensions({
 *   fields: existingFields,
 *   datePresets: [{ name: 'createdAt', presets: ['lastNDays', 'currentMonth', 'previousYear'] }],
 *   multiselect: [{ name: 'status', values: [{ name: 'active', label: 'Active' }] }],
 *   baseValueEditor: ValueEditor, // or AntDValueEditor, etc.
 * })
 *
 * // render
 * <filters.Provider>
 *   <QueryBuilder
 *     fields={filters.fields}
 *     controlElements={{ ...otherControls, valueEditor: filters.ValueEditor }}
 *     listsAsArrays
 *   />
 * </filters.Provider>
 *
 * const sql = formatQuery(query, filters.withDateTimeSupport({ format: 'sql', preset: 'postgresql' }))
 */
export function createFilterExtensions(config: FilterExtensionsConfig): FilterExtensions {
  const base = config.baseValueEditor ?? ValueEditor
  const fields = configureFilterFields(config.fields, {
    datePresets: config.datePresets,
    multiselect: config.multiselect,
  })
  const dateFieldNames = (config.datePresets ?? []).map((c) => c.name)

  return {
    fields,
    ValueEditor: createPresetValueEditor({ baseValueEditor: base }),
    Provider: createFilterProvider(base),
    withDateTimeSupport: createDateTimeSupport({ dateFieldNames, defaultFields: fields }),
    dateFieldNames,
  }
}
