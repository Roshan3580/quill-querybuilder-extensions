import type { ValueEditorProps } from 'react-querybuilder'
import type { MultiselectFieldMeta, MultiselectValue } from './types'
import { getFieldMeta } from './meta'

/**
 * Coerce a rule value into a clean array of selected `name`s. Accepts:
 * - an array (returned as-is, stringified)
 * - a comma-separated string (react-querybuilder's `in` default)
 * - anything else -> empty array
 */
export function normalizeMultiselectValue(value: unknown): MultiselectValue {
  if (Array.isArray(value)) {
    return value.map((v) => String(v)).filter((v) => v.length > 0)
  }
  if (typeof value === 'string' && value.length > 0) {
    return value.split(',').map((v) => v.trim()).filter((v) => v.length > 0)
  }
  return []
}

/**
 * Multiselect value editor. Renders a native `<select multiple>` populated from
 * the field's configured allowed values and stores the selection as a string[].
 *
 * A consuming application can replace this with its own design-system multiselect
 * by supplying a different `controlElements.valueEditor` that dispatches on the
 * same `_rqbx` metadata — this component is just the default implementation.
 */
export function MultiselectEditor(props: ValueEditorProps) {
  const meta = getFieldMeta(props.fieldData) as MultiselectFieldMeta | undefined
  const options = meta?.values ?? []
  const selected = normalizeMultiselectValue(props.value)

  return (
    <select
      multiple
      className="rqbx-multiselect"
      data-testid="rqbx-multiselect"
      title={props.title}
      disabled={props.disabled}
      value={selected}
      onChange={(e) => {
        const next = Array.from(e.target.selectedOptions).map((o) => o.value)
        props.handleOnChange(next)
      }}
    >
      {options.map((o) => (
        <option key={o.name} value={o.name}>
          {o.label}
        </option>
      ))}
    </select>
  )
}
