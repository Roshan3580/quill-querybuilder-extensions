# Attempt 1 — react-querybuilder custom filter extensions

This document describes the raw one-shot implementation on branch
`attempt-1-naive`. It is intentionally free of self-critique.

The extension adds two user-friendly custom filter types to react-querybuilder:

1. **Dynamic date ranges** — "in the last N days", "in the current month",
   "in the previous year".
2. **Multiselect string filters** — pick any subset of an allowed value list.

Everything lives in [`src/extensions/`](src/extensions/), separate from the demo
application in [`src/App.tsx`](src/App.tsx).

---

## 1. Public API

The single entry point is `createRqbExtensions(config)`. A developer describes
their fields declaratively and receives everything needed to wire up a
`<QueryBuilder>` plus a SQL exporter.

```ts
import { createRqbExtensions } from './extensions'

const ext = createRqbExtensions({
  textFields: [{ name: 'firstName', label: 'First Name' }],
  dateFields: [
    {
      name: 'createdAt',
      label: 'Created At',
      presets: ['lastNDays', 'currentMonth', 'previousYear'], // enabled presets
      defaultPreset: 'lastNDays', // optional, defaults to presets[0]
      defaultDays: 7,             // optional, default N for "last N days"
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
```

`ext` is:

```ts
interface RqbExtensions {
  fields: Field[]                                              // -> <QueryBuilder fields={...} />
  controlElements: { valueEditor: ComponentType<ValueEditorProps> } // -> controlElements={...}
  ruleProcessor: RuleProcessor                                // for custom formatQuery calls
  formatSql: (query: RuleGroupType) => string                 // convenience SQL exporter
}
```

Usage in a component:

```tsx
<QueryBuilder
  fields={ext.fields}
  controlElements={ext.controlElements}
  query={query}
  onQueryChange={setQuery}
/>

const sql = ext.formatSql(query)
```

### Configuration types

| Type | Fields |
| --- | --- |
| `TextFieldConfig` | `name`, `label?` |
| `DateFieldConfig` | `name`, `label?`, `presets: DatePresetName[]`, `defaultPreset?`, `defaultDays?` |
| `MultiselectFieldConfig` | `name`, `label?`, `values: { name; label? }[]` |
| `DatePresetName` | `'lastNDays' \| 'currentMonth' \| 'previousYear'` |

### Design-system integration

The extension does **not** hardcode any component library. The default editors
([`DateRangeEditor`](src/extensions/dateRange.tsx),
[`MultiselectEditor`](src/extensions/multiselect.tsx)) use native HTML controls.
A consuming application can substitute its own design-system components by
providing a different `controlElements.valueEditor` that dispatches on the same
`_rqbx` field metadata (exposed via `getFieldMeta`). Ordinary fields, operators,
combinators, and every other react-querybuilder feature remain untouched — the
dispatching editor delegates to the stock `ValueEditor` for anything that is not
an extension field.

---

## 2. Stored rule value shapes

Custom metadata is attached to each generated field under the `_rqbx` key
(react-querybuilder fields allow arbitrary extra properties). This drives both
editor dispatch and SQL export; it is never mutated by the library.

### Date range

- Operator: a single custom operator `dateWithin` (label "within").
- Value: a discriminated union keyed by `preset`.

```jsonc
// "in the last N days" (requires a number)
{ "field": "createdAt", "operator": "dateWithin", "value": { "preset": "lastNDays", "days": 30 } }

// "in the current month" (no extra input)
{ "field": "createdAt", "operator": "dateWithin", "value": { "preset": "currentMonth" } }

// "in the previous year" (no extra input)
{ "field": "createdAt", "operator": "dateWithin", "value": { "preset": "previousYear" } }
```

### Multiselect

- Operator: react-querybuilder's built-in `in`.
- Value: an array of selected option `name`s.

```jsonc
{ "field": "status", "operator": "in", "value": ["active", "pending"] }
```

A comma-separated string (react-querybuilder's default `in` representation) is
also accepted and normalized to an array.

### Ordinary fields

Unchanged. Standard react-querybuilder shape, e.g.
`{ "field": "firstName", "operator": "=", "value": "Steve" }`.

---

## 3. How SQL export works

`formatSql` calls react-querybuilder's `formatQuery(query, { format: 'sql', fields, ruleProcessor })`
with a custom `ruleProcessor`
([`extensionsRuleProcessorSQL`](src/extensions/sql.ts)). Because `fields` is
passed, the processor receives each rule's full field object as
`options.fieldData`, from which it reads the `_rqbx` metadata:

- `kind === 'dateRange'` → emit a preset-specific SQL fragment.
- `kind === 'multiselect'` → emit an `IN (...)` list.
- otherwise → delegate to `defaultRuleProcessorSQL` (normal SQL conversion is
  fully preserved).

SQL targets **PostgreSQL-style** date functions (`CURRENT_DATE`, `DATE_TRUNC`,
`INTERVAL`). Compound fragments are parenthesized so they compose correctly under
`AND`/`OR`. String values are single-quote escaped.

### Generated SQL per preset (per-rule fragment)

| Preset / value | SQL |
| --- | --- |
| `{ preset: 'lastNDays', days: 30 }` | `createdAt >= CURRENT_DATE - INTERVAL '30' DAY` |
| `{ preset: 'currentMonth' }` | `(createdAt >= DATE_TRUNC('month', CURRENT_DATE) AND createdAt < DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1' MONTH)` |
| `{ preset: 'previousYear' }` | `(createdAt >= DATE_TRUNC('year', CURRENT_DATE) - INTERVAL '1' YEAR AND createdAt < DATE_TRUNC('year', CURRENT_DATE))` |
| `['active', 'pending']` | `status IN ('active', 'pending')` |
| `[]` (nothing selected) | `(1 = 0)` |

### Full-query examples (`formatSql`)

`formatQuery` wraps the top-level group in parentheses:

```sql
-- last N days
(createdAt >= CURRENT_DATE - INTERVAL '30' DAY)

-- multiselect
(status IN ('active', 'pending'))

-- combined with an ordinary field
(firstName = 'Steve' and createdAt >= CURRENT_DATE - INTERVAL '7' DAY and status IN ('active', 'pending'))
```

---

## 4. Major assumptions

- **SQL dialect:** PostgreSQL-style (`CURRENT_DATE`, `DATE_TRUNC`, `INTERVAL`).
  Other dialects would need a different rule processor; the structured rule value
  is dialect-agnostic and could drive any of them.
- **Date semantics:** presets export as half-open ranges relative to the current
  date. "Last N days" means `field >= CURRENT_DATE - N days` (open-ended to now).
  "Current month" / "previous year" use `[start, end)` bounds.
- **Single operator per custom field:** date fields expose only `dateWithin` and
  multiselect fields only `in`, because the preset / value list already carries
  the semantics. This keeps the operator selector meaningful.
- **Empty multiselect** exports to `(1 = 0)` (matches nothing) rather than
  invalid `IN ()`.
- **Value storage:** rule values are stored as structured JSON (an object for
  date ranges, an array for multiselect). react-querybuilder stores `value` as
  `any`, so this round-trips through query state cleanly.
- **Field metadata namespace:** custom config is stored under `_rqbx` to avoid
  colliding with react-querybuilder's own field properties.
- **Default editors are replaceable:** native controls are provided as a
  baseline; real apps are expected to plug in their own components.

---

## Files

| File | Purpose |
| --- | --- |
| `src/extensions/types.ts` | Public config + value/metadata types |
| `src/extensions/presets.ts` | Preset labels, operators, value normalization |
| `src/extensions/meta.ts` | `_rqbx` metadata accessor |
| `src/extensions/buildFields.ts` | Config → react-querybuilder `Field[]` |
| `src/extensions/dateRange.tsx` | Dynamic date-range value editor |
| `src/extensions/multiselect.tsx` | Multiselect value editor + value normalizer |
| `src/extensions/ValueEditor.tsx` | Dispatching editor (custom or stock fallback) |
| `src/extensions/sql.ts` | SQL rule processor + fragment builders |
| `src/extensions/createExtensions.ts` | `createRqbExtensions` factory |
| `src/extensions/index.ts` | Public barrel |
| `src/App.tsx` | Demo: text + date-range + multiselect, JSON + SQL output |
| `src/extensions/__tests__/*` | Tests (see README/report) |
