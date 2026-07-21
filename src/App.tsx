import { useMemo, useState } from 'react'
import { QueryBuilder, type RuleGroupType } from 'react-querybuilder'
import 'react-querybuilder/dist/query-builder.css'
import { createRqbExtensions } from './extensions'
import './extensions/extensions.css'

// --- Developer-facing configuration -----------------------------------------
// A developer describes their fields declaratively; the extension turns this
// into react-querybuilder `fields`, a dispatching value editor, and SQL export.
const extensions = createRqbExtensions({
  textFields: [{ name: 'firstName', label: 'First Name' }],
  dateFields: [
    {
      name: 'createdAt',
      label: 'Created At',
      presets: ['lastNDays', 'currentMonth', 'previousYear'],
      defaultPreset: 'lastNDays',
      defaultDays: 7,
    },
  ],
  multiselectFields: [
    {
      name: 'status',
      label: 'Status',
      values: [
        { name: 'active', label: 'Active' },
        { name: 'inactive', label: 'Inactive' },
        { name: 'pending', label: 'Pending' },
      ],
    },
  ],
})

const initialQuery: RuleGroupType = {
  combinator: 'and',
  rules: [],
}

function App() {
  const [query, setQuery] = useState<RuleGroupType>(initialQuery)
  const sql = useMemo(() => extensions.formatSql(query), [query])

  return (
    <main style={{ maxWidth: 900, margin: '2rem auto', padding: '0 1rem' }}>
      <h1>Query Builder Demo</h1>
      <p>
        Fields: an ordinary text field (First Name), a dynamic date-range field
        (Created At), and a multiselect string field (Status).
      </p>

      <QueryBuilder
        fields={extensions.fields}
        controlElements={extensions.controlElements}
        query={query}
        onQueryChange={setQuery}
      />

      <h2>SQL</h2>
      <pre data-testid="sql-output">{sql}</pre>

      <h2>Query (JSON)</h2>
      <pre data-testid="json-output">{JSON.stringify(query, null, 2)}</pre>
    </main>
  )
}

export default App
