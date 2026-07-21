import { useState } from 'react'
import { QueryBuilder, type Field, type RuleGroupType } from 'react-querybuilder'
import 'react-querybuilder/dist/query-builder.css'

const fields: Field[] = [
  { name: 'firstName', label: 'First Name' },
  {
    name: 'status',
    label: 'Status',
    valueEditorType: 'select',
    values: [
      { name: 'active', label: 'Active' },
      { name: 'inactive', label: 'Inactive' },
      { name: 'pending', label: 'Pending' },
    ],
  },
]

const initialQuery: RuleGroupType = {
  combinator: 'and',
  rules: [],
}

function App() {
  const [query, setQuery] = useState<RuleGroupType>(initialQuery)

  return (
    <main style={{ maxWidth: 900, margin: '2rem auto', padding: '0 1rem' }}>
      <h1>Query Builder Demo</h1>
      <QueryBuilder fields={fields} query={query} onQueryChange={setQuery} />
      <h2>Query (JSON)</h2>
      <pre>{JSON.stringify(query, null, 2)}</pre>
    </main>
  )
}

export default App
