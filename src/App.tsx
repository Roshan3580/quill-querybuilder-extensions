import { useMemo, useState, type ReactNode } from 'react'
import {
  QueryBuilder,
  ValueEditor,
  formatQuery,
  type Field,
  type RuleGroupType,
  type RuleType,
} from 'react-querybuilder'
import 'react-querybuilder/dist/query-builder.css'
import { createFilterExtensions, presetToValue } from './filters'
import './filters/filters.css'
import './demo.css'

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

/** Seeded example: "Created At within the last 7 days" AND "Status in [active, pending]". */
const seededQuery = (): RuleGroupType => ({
  combinator: 'and',
  rules: [
    { field: 'createdAt', operator: 'between', value: presetToValue('lastNDays', 7) },
    { field: 'status', operator: 'in', value: ['active', 'pending'] },
  ],
})
const emptyQuery = (): RuleGroupType => ({ combinator: 'and', rules: [] })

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

type BadgeKind = 'dynamic' | 'snapshot' | 'state'

function OutputCard({
  title,
  badge,
  badgeKind,
  note,
  scroll,
  testId,
  children,
}: {
  title: string
  badge: string
  badgeKind: BadgeKind
  note?: string
  scroll: 'x' | 'y'
  testId: string
  children: ReactNode
}) {
  const headingId = `${testId}-heading`
  return (
    <section className="card" aria-labelledby={headingId}>
      <div className="card-head">
        <h2 id={headingId}>{title}</h2>
        <span className={`badge badge-${badgeKind}`}>{badge}</span>
      </div>
      {note ? <p className="card-note">{note}</p> : null}
      <pre
        className={scroll === 'x' ? 'output output-sql' : 'output output-json'}
        data-testid={testId}
        aria-label={`${title} output`}
        tabIndex={0}
      >
        {children}
      </pre>
    </section>
  )
}

const SYMBOLIC_NOTE = 'Symbolic SQL: evaluated by the database when the query runs.'
const PARAMETERIZED_NOTE =
  'Parameterized: relative dates are materialized when exported. Regenerate when the current date changes.'

function App() {
  const [query, setQuery] = useState<RuleGroupType>(seededQuery)

  const sqlPostgres = useMemo(() => formatQuery(query, filters.withDateTimeSupport({ format: 'sql', preset: 'postgresql' })), [query])
  const sqlMySql = useMemo(() => formatQuery(query, filters.withDateTimeSupport({ format: 'sql', preset: 'mysql' })), [query])
  const parameterized = useMemo(() => formatQuery(query, filters.withDateTimeSupport({ format: 'parameterized' })), [query])
  const issues = useMemo(() => collectIssues(query), [query])

  return (
    <div className="demo">
      <header className="demo-header">
        <h1>Composable Query Builder Filters</h1>
        <p className="demo-subtitle">
          Dynamic date presets and native multiselect filters built entirely through React Query
          Builder&rsquo;s public extension APIs.
        </p>
        <ul className="demo-badges" aria-label="Highlights">
          <li>React Query Builder 8.20.2</li>
          <li>Dynamic date presets</li>
          <li>Native multiselect</li>
          <li>Multi-dialect export</li>
        </ul>
      </header>

      <div className="demo-grid">
        {/* Left: editor */}
        <section className="demo-col" aria-label="Query editor">
          <div className="card">
            <div className="card-head">
              <h2>Query editor</h2>
            </div>
            <div className="demo-actions">
              <button type="button" className="btn btn-primary" onClick={() => setQuery(seededQuery())}>
                Reset example
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setQuery(emptyQuery())}>
                Clear query
              </button>
            </div>

            <filters.Provider>
              <div className="qb-wrap">
                <QueryBuilder
                  fields={filters.fields}
                  controlElements={{ valueEditor: filters.ValueEditor }}
                  query={query}
                  onQueryChange={setQuery}
                  listsAsArrays
                />
              </div>
            </filters.Provider>

            <p className="demo-hint">
              Tip: Hold Cmd on macOS or Ctrl on Windows/Linux to select multiple status values.
            </p>

            <div className="validation" role="status" aria-live="polite" aria-label="Validation status">
              <h3>Validation</h3>
              {issues.length === 0 ? (
                <p className="validation-ok" data-testid="validation-output">
                  <span aria-hidden="true">✓ </span>All rules valid
                </p>
              ) : (
                <ul className="validation-errors" data-testid="validation-output">
                  {issues.map((issue, i) => (
                    <li key={i}>
                      <span aria-hidden="true">⚠ </span>
                      <span className="sr-label">Invalid — </span>
                      {issue}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>

        {/* Right: export output */}
        <section className="demo-col" aria-label="Export output">
          <OutputCard title="PostgreSQL" badge="Dynamic" badgeKind="dynamic" note={SYMBOLIC_NOTE} scroll="x" testId="sql-postgres">
            {sqlPostgres}
          </OutputCard>
          <OutputCard title="MySQL" badge="Dynamic" badgeKind="dynamic" note={SYMBOLIC_NOTE} scroll="x" testId="sql-mysql">
            {sqlMySql}
          </OutputCard>
          <OutputCard title="Parameterized" badge="Snapshot" badgeKind="snapshot" note={PARAMETERIZED_NOTE} scroll="y" testId="sql-parameterized">
            {JSON.stringify(parameterized, null, 2)}
          </OutputCard>
          <OutputCard title="Query JSON" badge="State" badgeKind="state" note="Controlled query state." scroll="y" testId="json-output">
            {JSON.stringify(query, null, 2)}
          </OutputCard>
        </section>
      </div>
    </div>
  )
}

export default App
