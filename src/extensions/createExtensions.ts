import { formatQuery, type RuleGroupType } from 'react-querybuilder'
import type { ExtensionsConfig, RqbExtensions } from './types'
import { buildFields } from './buildFields'
import { ExtendedValueEditor } from './ValueEditor'
import { extensionsRuleProcessorSQL } from './sql'

/**
 * Create everything needed to wire the custom filter types into a
 * `<QueryBuilder>`: the `fields` array, the `controlElements` (a dispatching
 * value editor), a SQL rule processor, and a `formatSql` convenience helper.
 *
 * @example
 * const ext = createRqbExtensions({
 *   textFields: [{ name: 'firstName', label: 'First Name' }],
 *   dateFields: [{ name: 'createdAt', label: 'Created At', presets: ['lastNDays', 'currentMonth', 'previousYear'] }],
 *   multiselectFields: [{ name: 'status', label: 'Status', values: [{ name: 'active', label: 'Active' }] }],
 * })
 *
 * <QueryBuilder fields={ext.fields} controlElements={ext.controlElements} ... />
 * const sql = ext.formatSql(query)
 */
export function createRqbExtensions(config: ExtensionsConfig): RqbExtensions {
  const fields = buildFields(config)

  const formatSql = (query: RuleGroupType): string =>
    formatQuery(query, {
      format: 'sql',
      fields,
      ruleProcessor: extensionsRuleProcessorSQL,
    })

  return {
    fields,
    controlElements: { valueEditor: ExtendedValueEditor },
    ruleProcessor: extensionsRuleProcessorSQL,
    formatSql,
  }
}
