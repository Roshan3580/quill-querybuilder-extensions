import { useState, type ComponentType } from 'react'
import {
  QueryBuilder,
  ValueEditor,
  type Field,
  type RuleGroupType,
  type ValueEditorProps,
} from 'react-querybuilder'
import { configureFilterFields, createPresetValueEditor } from '../filters'
import type { FilterFieldsConfig } from '../filters'

/** A default preset value editor composed over the stock ValueEditor. */
export const DefaultPresetValueEditor = createPresetValueEditor({ baseValueEditor: ValueEditor })

/**
 * Controlled QueryBuilder harness for tests: owns query state, exposes the latest
 * query via `onChange`, and wires the composed value editor + configured fields.
 */
export function Harness({
  baseFields,
  config,
  initialQuery,
  valueEditor = DefaultPresetValueEditor,
  onChange,
}: {
  baseFields: Field[]
  config: FilterFieldsConfig
  initialQuery: RuleGroupType
  valueEditor?: ComponentType<ValueEditorProps>
  onChange?: (q: RuleGroupType) => void
}) {
  const fields = configureFilterFields(baseFields, config)
  const [query, setQuery] = useState<RuleGroupType>(initialQuery)
  return (
    <QueryBuilder
      fields={fields}
      query={query}
      controlElements={{ valueEditor }}
      onQueryChange={(q) => {
        setQuery(q)
        onChange?.(q)
      }}
      listsAsArrays
    />
  )
}

/**
 * The value-editor container for the (single) rule in a rendered builder.
 * Prefers the composed date-preset wrapper when present, else the stock
 * `.rule-value` element.
 */
export function ruleValueEl(): HTMLElement {
  const el = document.querySelector('.qbx-date-preset') ?? document.querySelector('.rule-value')
  if (!el) throw new Error('no value-editor element found')
  return el as HTMLElement
}
