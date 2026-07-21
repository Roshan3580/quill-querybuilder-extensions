# quill-querybuilder-extensions

Composable, **date-only** dynamic-filter extensions for
[react-querybuilder](https://react-querybuilder.js.org), built on the official
[`@react-querybuilder/datetime`](https://www.npmjs.com/package/@react-querybuilder/datetime)
relative-value model and Day.js adapter.

**[Live demo](https://quill-querybuilder-extensions.vercel.app/)**
· **[Design rationale](./DESIGN.md)**

The assignment: extend react-querybuilder with two user-friendly custom filter
types — **dynamic date ranges** (named presets) and **multiselect string
filters** — with minimal, clean configuration that augments (rather than
replaces) react-querybuilder, and that exports correctly to SQL.

This is a standalone extension (not a fork): it decorates an existing `Field[]`,
composes over an injected `ValueEditor`, and augments `formatQuery` options.

## Install & run

```bash
bun install
bun dev            # demo at the printed localhost URL
bun run build      # type-check + production build
bun run typecheck  # tsc -b
bun run test       # vitest (unit + component + cross-timezone subprocess tests)
bun run lint       # oxlint
```

Runtime dependencies: `react-querybuilder`, `@react-querybuilder/datetime`,
`dayjs`.

## Scope: date-only

This extension deliberately supports **date-only** fields. Timestamp/datetime
ranges need exclusive upper boundaries and different end-of-period semantics
(e.g. `>= start AND < nextStart`), so they are intentionally out of scope and
called out as a possible future extension. A configured date field:

- gets `datatype: "date"` and `inputType: "date"` when absent;
- **throws a configuration error** if it declares an incompatible datatype
  (`string`, `datetime`, `datetime-local`, `timestamp`, …) rather than silently
  overriding it.

## Minimal example (stock react-querybuilder)

```tsx
import { useState } from 'react'
import { QueryBuilder, ValueEditor, formatQuery, type Field, type RuleGroupType } from 'react-querybuilder'
import 'react-querybuilder/dist/query-builder.css'
import { createFilterExtensions } from './filters'
import './filters/filters.css'

const baseFields: Field[] = [
  { name: 'email', label: 'Email', inputType: 'email' }, // ordinary — untouched
  { name: 'createdAt', label: 'Created At' },              // date-only dynamic
  { name: 'status', label: 'Status' },                     // native multiselect
]

// Call ONCE at module scope — the returned ValueEditor/Provider must be stable.
const filters = createFilterExtensions({
  fields: baseFields,
  datePresets: [{ name: 'createdAt', presets: ['lastNDays', 'currentMonth', 'previousYear'], defaultDays: 7 }],
  multiselect: [{ name: 'status', values: [{ name: 'active', label: 'Active' }, { name: 'pending', label: 'Pending' }] }],
  baseValueEditor: ValueEditor,
})

function App() {
  const [query, setQuery] = useState<RuleGroupType>({ combinator: 'and', rules: [] })
  return (
    <>
      <filters.Provider>
        <QueryBuilder
          fields={filters.fields}
          controlElements={{ valueEditor: filters.ValueEditor }}
          query={query}
          onQueryChange={setQuery}
          listsAsArrays
        />
      </filters.Provider>
      <pre>{formatQuery(query, filters.withDateTimeSupport({ format: 'sql', preset: 'postgresql' }))}</pre>
    </>
  )
}
```

## Design-system example (provider hierarchy)

Swapping the base editor themes the **named-preset controls** (preset selector +
numeric input) and the ordinary fallback. For the **custom/unknown-range editor**
to also inherit the design system, the extension `Provider` wires the official
`QueryBuilderDateTime` inherited-editor context — so both the compat provider
**and** the extension Provider are required:

```tsx
import { AntDValueEditor } from '@react-querybuilder/antd'
import { QueryBuilderAntD } from '@react-querybuilder/antd'

const filters = createFilterExtensions({
  fields: baseFields,
  datePresets: [/* … */],
  multiselect: [/* … */],
  baseValueEditor: AntDValueEditor, // themes preset selector, numeric input, fallback
})

<QueryBuilderAntD>          {/* supplies AntD controls + valueSelector to context */}
  <filters.Provider>        {/* wires QueryBuilderDateTime + inherited base editor */}
    <QueryBuilder
      fields={filters.fields}
      controlElements={{ valueEditor: filters.ValueEditor }}
      listsAsArrays
    />
  </filters.Provider>
</QueryBuilderAntD>
```

A consumer with a **custom `ValueEditor`** passes it as `baseValueEditor`. A
consumer with a **custom `ruleProcessor`** passes it to `withDateTimeSupport` —
configured date rules go through the datetime processor and every other rule
goes through the caller's processor (see below). Swapping `baseValueEditor`
alone is **not** enough for the custom-range editor — the `Provider` is required
for that path.

## Rule-state examples

Preset identity is **not** stored; it is inferred from the canonical relative
bounds. Date rules use the normal `between` operator with a two-element
`RelativeDateTimeValue` array:

```jsonc
// lastNDays, N = 7   → exactly 7 calendar dates including today
{ "field": "createdAt", "operator": "between", "value": [
  { "mode": "relative", "anchor": "now", "offset": -6, "unit": "day" },
  { "mode": "relative", "anchor": "now", "offset": 0,  "unit": "day" }
] }

// currentMonth
{ "field": "createdAt", "operator": "between", "value": [
  { "mode": "relative", "anchor": "startOfMonth", "offset": 0, "unit": "month" },
  { "mode": "relative", "anchor": "endOfMonth",   "offset": 0, "unit": "month" }
] }

// previousYear
{ "field": "createdAt", "operator": "between", "value": [
  { "mode": "relative", "anchor": "startOfYear", "offset": -1, "unit": "year" },
  { "mode": "relative", "anchor": "endOfYear",   "offset": -1, "unit": "year" }
] }
```

Multiselect uses native react-querybuilder shapes:

```jsonc
{ "field": "status", "operator": "in",    "value": ["active", "pending"] } // listsAsArrays=true
{ "field": "status", "operator": "notIn", "value": "active,pending" }      // listsAsArrays=false
```

### Last-N-days definition

`lastNDays(N)` = **exactly N calendar dates including today** — lower bound is
`now − (N − 1) days`, upper bound is `now`, and `between` is inclusive. So:

- `N = 1` → today only
- `N = 7` → today plus the previous 6 dates
- `N = 30` → today plus the previous 29 dates

`N` must be an integer in `[1, maxDays]` (default `maxDays` 3650).

## SQL examples

```sql
-- PostgreSQL, lastNDays(7)
("createdAt" between cast(current_date - interval '6 days' as date) and current_date)

-- MySQL, lastNDays(7)
(createdAt between date_sub(curdate(), interval 6 day) and curdate())

-- PostgreSQL, currentMonth
("createdAt" between cast(date_trunc('month', current_date) as date)
             and cast(date_trunc('month', current_date) + interval '1 month' - interval '1 day' as date))

-- multiselect (standard processor)
(status in ('active', 'pending'))
(status not in ('active'))
```

Parameterized (base 2026-07-21):

```jsonc
// format: 'parameterized'
{ "sql": "(createdAt between ? and ?)", "params": ["2026-07-15", "2026-07-21"] }
// format: 'parameterized_named'
{ "sql": "(createdAt between :createdAt_1 and :createdAt_2)",
  "params": { "createdAt_1": "2026-07-15", "createdAt_2": "2026-07-21" } }
```

## `listsAsArrays` behavior

Multiselect uses react-querybuilder's native `valueEditorType: "multiselect"`,
so storage follows the `QueryBuilder`'s `listsAsArrays` prop:

- `listsAsArrays={true}` → values stored as arrays (`["active","pending"]`);
- `listsAsArrays={false}` (default) → comma-separated strings (`"active,pending"`).

Both export correctly through the standard rule processor (no hand-written `IN`
SQL). The extension validator treats an empty selection as invalid in either
mode. The demo uses `listsAsArrays`.

## Symbolic vs materialized export

- **Symbolic SQL** (`format: 'sql'`) stays dynamic: it emits `current_date` /
  `curdate()` / `date_trunc(...)` and is evaluated by the **database** at query
  time.
- **Parameterized / parameterized_named** formats **materialize** relative dates
  to concrete ISO date strings at export time — they are a **snapshot for the
  current time**. Applications that cache parameterized output must regenerate it
  when the current date changes.
- Align the runtime timezone and the database/session timezone when equivalent
  results are required. Date-only materialization is timezone-stable (verified
  under UTC, America/Los_Angeles, Asia/Kolkata).

## Public API

- `createFilterExtensions({ fields, datePresets?, multiselect?, baseValueEditor? }) → { fields, ValueEditor, Provider, withDateTimeSupport, dateFieldNames }`
- `configureFilterFields(fields, { datePresets?, multiselect? }) → Field[]` (non-mutating decorator)
- `createPresetValueEditor({ baseValueEditor, relativeValueEditor? }) → ValueEditor`
- `createDateTimeSupport({ dateFieldNames, defaultFields? }) → (options) => FormatQueryOptions`
- Errors: `FilterConfigurationError`, `FilterExportError`
- Helpers/types: `presetToValue`, `detectPreset`, `PRESET_LABELS`, `DatePresetName`, … (see `src/filters/index.ts`)

`createFilterExtensions` and the factories must be called **once at module
scope** so the returned components keep a stable identity.

## Limitations

- **Date-only.** Timestamp/datetime fields are rejected at configuration time.
- **Parameterized output is a snapshot** (materialized at export).
- The **custom/unknown-range** editor requires the extension `Provider` to inherit
  the design system; swapping `baseValueEditor` alone is not sufficient there.
- The date adapter is Day.js (local-time date-only formatting). Timezone of
  symbolic SQL is the database's; materialization uses the runtime timezone (pin
  `context.relativeDateTimeBase` for deterministic output).
- A configured date rule whose value is malformed, reversed, or otherwise
  unsafe to export **fails closed**: export throws a `FilterExportError`
  identifying the field, operator, and reason. It never matches everything
  (`(1 = 1)`), never emits `[object Object]` or malformed SQL, and never lets the
  datetime processor crash. This policy is identical for the high-level
  `withDateTimeSupport` and the lower-level `createDateTimeSupport`. Valid custom
  relative ranges still export normally.

See [DESIGN.md](DESIGN.md) for the design process and rationale.
