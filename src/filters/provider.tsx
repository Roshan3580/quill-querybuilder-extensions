import type { ComponentType, ReactNode } from 'react'
import { getCompatContextProvider, type ValueEditorProps } from 'react-querybuilder'
import { QueryBuilderDateTime } from '@react-querybuilder/datetime/ui'
import { dateTimeAPI } from './adapter'

/**
 * Build the extension Provider. It must wrap `<QueryBuilder>` so that the
 * custom-range editor (`RelativeDateTimeValueEditor`) inherits the injected base
 * editor and the Day.js date adapter:
 *
 *  1. `getCompatContextProvider` merges the base editor into context (preserving
 *     any outer compat-package controls) so `QueryBuilderDateTime` captures it as
 *     the inherited value editor.
 *  2. `QueryBuilderDateTime` installs the inherited-editor context and pins the
 *     Day.js adapter.
 *
 * The `QueryBuilder`'s own `controlElements.valueEditor` (the composed preset
 * editor) still takes precedence for the visible controls; the inherited editor
 * is used only by the delegated relative editor.
 */
export function createFilterProvider(
  baseValueEditor: ComponentType<ValueEditorProps>,
): ComponentType<{ children: ReactNode }> {
  const BaseEditorProvider = getCompatContextProvider({ controlElements: { valueEditor: baseValueEditor } })

  function Provider({ children }: { children: ReactNode }) {
    return (
      <BaseEditorProvider>
        <QueryBuilderDateTime dateTimeAPI={dateTimeAPI}>{children}</QueryBuilderDateTime>
      </BaseEditorProvider>
    )
  }
  return Provider
}
