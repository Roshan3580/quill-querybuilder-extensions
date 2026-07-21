import { ValueEditor as DefaultValueEditor, type ValueEditorProps } from 'react-querybuilder'
import { getFieldMeta } from './meta'
import { DateRangeEditor } from './dateRange'
import { MultiselectEditor } from './multiselect'

/**
 * Dispatching value editor. Chooses the custom editor for extension fields based
 * on the `_rqbx` metadata attached to each field, and otherwise falls back to
 * react-querybuilder's stock {@link ValueEditor}. This is what keeps ordinary
 * fields and operators working untouched.
 */
export function ExtendedValueEditor(props: ValueEditorProps) {
  const meta = getFieldMeta(props.fieldData)
  if (meta?.kind === 'dateRange') {
    return <DateRangeEditor {...props} />
  }
  if (meta?.kind === 'multiselect') {
    return <MultiselectEditor {...props} />
  }
  return <DefaultValueEditor {...props} />
}
