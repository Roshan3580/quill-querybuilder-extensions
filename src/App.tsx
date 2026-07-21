import { useMemo, useState } from 'react'
import {
  QueryBuilder,
  ValueEditor,
  formatQuery,
  type Field,
  type RuleGroupType,
  type RuleType,
} from 'react-querybuilder'
import 'react-querybuilder/dist/query-builder.css'
import { createFilterExtensions } from './filters'
import './filters/filters.css'

// --- 1. Start from an ORDINARY react-querybuilder Field[] --------------------
// `email` carries extra properties (validator, inputType, custom metadata) and is
// intentionally NOT configured, to demonstrate untouched passthrough.
const baseFields: Field[] = [
  {
    name: 'email',
    label: 'Email',
    inputType: 'email',
    validator: (r: RuleType) => typeof r.value === 'string' && r.value.includes('@'),
    myCustomMetadata: { source: 'crm', pii: true },
  } as Field,
  { name: 'firstName', label: 'First Name' },
  { name: 'createdAt', label: 'Created At' }, // date-only dynamic field
  { name: 'status', label: 'Status' }, // native multiselect
]

// --- 2. One module-scope factory call ----------------------------------------
const filters = createFilterExtensions({
  fields: baseFields,
  datePresets: [
    { name: 'createdAt', presets: ['lastNDays', 'currentMonth', 'previousYear'], defaultPreset: 'lastNDays', defaultDays: 7 },
  ],
  multiselect: [
    {
      name: 'status',
      values: [
        { name: 'active', label: 'Active' },
        { name: 'inactive', label: 'Inactive' },
        { name: 'pending', label: 'Pending' },
      ],
    },
  ],
  baseValueEditor: ValueEditor,
})

const initialQuery: RuleGroupType = { combinator: 'and', rules: [] }
const byName = new Map(filters.fields.map((f) => [f.name, f]))

/** Walk the query and collect field-validator failures for display. */
function collectIssues(group: RuleGroupType): string[] {
  const issues: string[] = []
  const walk = (rules: RuleGroupType['rules']) => {
    for (const r of rules) {
      if (typeof r === 'string') continue
      if ('rules' in r) walk(r.rules)
      else {
        const v = byName.get(r.field)?.validator?.(r as RuleType)
        if (v === false) issues.push(`${r.field}: invalid`)
        else if (v && typeof v === 'object' && !v.valid)
          issues.push(`${r.field}: ${(v.reasons ?? ['invalid']).join(', ')}`)
      }
    }
  }
  walk(group.rules)
  return issues
}

function App() {
  const [query, setQuery] = useState<RuleGroupType>(initialQuery)

  const sqlPostgres = useMemo(
    () => formatQuery(query, filters.withDateTimeSupport({ format: 'sql', preset: 'postgresql' })),
    [query],
  )
  const sqlMySql = useMemo(
    () => formatQuery(query, filters.withDateTimeSupport({ format: 'sql', preset: 'mysql' })),
    [query],
  )
  const parameterized = useMemo(
    () => formatQuery(query, filters.withDateTimeSupport({ format: 'parameterized' })),
    [query],
  )
  const issues = useMemo(() => collectIssues(query), [query])

  return (
    <main style={{ maxWidth: 900, margin: '2rem auto', padding: '0 1rem' }}>
      <h1>Query Builder Demo (Attempt 3 — final)</h1>
      <p>
        Ordinary passthrough field (Email, custom validator + metadata), a
        date-only dynamic field (Created At), and a native multiselect field (Status).
      </p>

      <filters.Provider>
        <QueryBuilder
          fields={filters.fields}
          controlElements={{ valueEditor: filters.ValueEditor }}
          query={query}
          onQueryChange={setQuery}
          listsAsArrays
        />
      </filters.Provider>

      <h2>Validation status</h2>
      <pre data-testid="validation-output">{issues.length ? issues.join('\n') : 'All rules valid'}</pre>

      <h2>SQL — PostgreSQL (symbolic; evaluated by the database)</h2>
      <pre data-testid="sql-postgres">{sqlPostgres}</pre>

      <h2>SQL — MySQL (symbolic; evaluated by the database)</h2>
      <pre data-testid="sql-mysql">{sqlMySql}</pre>

      <h2>Parameterized</h2>
      <p>
        <em>
          Note: parameterized output <strong>materializes</strong> relative dates at export
          time — it is a snapshot for the current time and must be regenerated when the
          current date changes.
        </em>
      </p>
      <pre data-testid="sql-parameterized">{JSON.stringify(parameterized, null, 2)}</pre>

      <h2>Query (JSON)</h2>
      <pre data-testid="json-output">{JSON.stringify(query, null, 2)}</pre>
    </main>
  )
}

export default App
