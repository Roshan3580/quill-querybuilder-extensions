import { useState, type ComponentType, type ReactNode } from 'react'
import {
  QueryBuilder,
  ValueEditor,
  type Field,
  type RuleGroupType,
  type ValueEditorProps,
} from 'react-querybuilder'
import { createFilterExtensions } from '../filters'
import type { DatePresetFieldConfig, MultiselectFieldConfig } from '../filters'

export interface HarnessConfig {
  datePresets?: DatePresetFieldConfig[]
  multiselect?: MultiselectFieldConfig[]
}

/**
 * Controlled QueryBuilder harness for tests: builds a full extension via
 * `createFilterExtensions`, wraps in the extension Provider, owns query state,
 * and exposes the latest query via `onChange`.
 */
export function Harness({
  baseFields,
  config,
  initialQuery,
  baseValueEditor = ValueEditor,
  listsAsArrays = true,
  onChange,
}: {
  baseFields: Field[]
  config: HarnessConfig
  initialQuery: RuleGroupType
  baseValueEditor?: ComponentType<ValueEditorProps>
  listsAsArrays?: boolean
  onChange?: (q: RuleGroupType) => void
}) {
  const [filters] = useState(() =>
    createFilterExtensions({
      fields: baseFields,
      datePresets: config.datePresets,
      multiselect: config.multiselect,
      baseValueEditor,
    }),
  )
  const [query, setQuery] = useState<RuleGroupType>(initialQuery)
  const Provider = filters.Provider
  return (
    <Provider>
      <QueryBuilder
        fields={filters.fields}
        query={query}
        controlElements={{ valueEditor: filters.ValueEditor }}
        onQueryChange={(q) => {
          setQuery(q)
          onChange?.(q)
        }}
        listsAsArrays={listsAsArrays}
      />
    </Provider>
  )
}

/** Wrap arbitrary children in an extension Provider built from a base editor. */
export function withProvider(baseValueEditor: ComponentType<ValueEditorProps>, children: ReactNode) {
  const filters = createFilterExtensions({ fields: [], baseValueEditor })
  const Provider = filters.Provider
  return <Provider>{children}</Provider>
}

/**
 * The value-editor container for the (single) rule in a rendered builder.
 * Prefers the composed date-preset wrapper when present, else `.rule-value`.
 */
export function ruleValueEl(): HTMLElement {
  const el = document.querySelector('.qbx-date-preset') ?? document.querySelector('.rule-value')
  if (!el) throw new Error('no value-editor element found')
  return el as HTMLElement
}
