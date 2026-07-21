# Attempt 2 — Composed react-querybuilder filter extensions

An "augment, don't replace" implementation of the Quill take-home. It decorates
existing react-querybuilder `Field[]`, uses the library's native multiselect, and
builds dynamic date-range presets on top of `@react-querybuilder/datetime`'s
public relative-value model and official rule processors.

Everything reusable lives in [`src/filters/`](src/filters/); the demo is
[`src/App.tsx`](src/App.tsx).

---

## Public API

Three small, composable pieces — no god-object, no owned `formatSql`.

```ts
import {
  configureFilterFields,   // (fields: Field[], config) => Field[]  — non-mutating decorator
  createPresetValueEditor, // ({ baseValueEditor }) => ValueEditor   — composable editor factory
  withDateTimeSupport,     // (FormatQueryOptions) => FormatQueryOptions — non-narrowing augmenter
} from './filters'
```

Also exported: `datetimeRuleProcessorSQL`, `datetimeRuleProcessorParameterized`
(the official jsdate-bound processors), `SUPPORTED_DATETIME_FORMATS`, the preset
helpers (`presetToValue`, `detectPreset`, `normalizeDays`, `isValidDays`,
`PRESET_LABELS`, `ALL_PRESETS`, `DATE_OPERATOR`, …), and all types.

### `configureFilterFields(fields, config)`

```ts
interface FilterFieldsConfig {
  datePresets?: {
    name: string
    presets?: readonly ('lastNDays' | 'currentMonth' | 'previousYear')[] // default: all three
    defaultPreset?: DatePresetName  // default: presets[0]
    defaultDays?: number            // default: 7
    maxDays?: number                // default: 3650
  }[]
  multiselect?: {
    name: string
    values: { name: string; label?: string }[]
    operators?: ('in' | 'notIn')[]  // default: ['in', 'notIn']
  }[]
}
```

Only the named fields are decorated. Every other field is passed through **by
reference, untouched**. Decorated fields are shallow-cloned; the caller's array
and field objects are never mutated. Existing `operators`, `validator`,
`valueSources`, `subproperties`, `inputType`, `datatype`, `defaultValue`, and
arbitrary custom metadata are preserved (each decoration property is only filled
in when the caller has not already provided it).

---

## Complete consumer example

```tsx
import { QueryBuilder, ValueEditor, formatQuery, type Field, type RuleGroupType } from 'react-querybuilder'
import { configureFilterFields, createPresetValueEditor, withDateTimeSupport } from './filters'

const baseFields: Field[] = [
  { name: 'email', label: 'Email', inputType: 'email', validator: r => String(r.value).includes('@') },
  { name: 'createdAt', label: 'Created At' },
  { name: 'status', label: 'Status' },
]

const fields = configureFilterFields(baseFields, {
  datePresets: [{ name: 'createdAt', presets: ['lastNDays', 'currentMonth', 'previousYear'], defaultDays: 7 }],
  multiselect: [{ name: 'status', values: [{ name: 'active', label: 'Active' }, { name: 'pending', label: 'Pending' }] }],
})

// Stable identity — created once at module scope.
const PresetValueEditor = createPresetValueEditor({ baseValueEditor: ValueEditor })

function Filters({ query, onQueryChange }: { query: RuleGroupType; onQueryChange: (q: RuleGroupType) => void }) {
  return (
    <QueryBuilder
      fields={fields}
      controlElements={{ valueEditor: PresetValueEditor }}
      query={query}
      onQueryChange={onQueryChange}
      listsAsArrays          // store multiselect values as arrays
    />
  )
}

const sql = formatQuery(query, withDateTimeSupport({ format: 'sql', preset: 'postgresql', fields }))
```

## Design-system-adapter example

Swap the base editor for a compatibility package's editor — nothing else changes.
Because the preset selector, the numeric input, and the ordinary-field fallback
are all rendered *through* the base editor, the design system themes everything.

```tsx
import { AntDValueEditor } from '@react-querybuilder/antd' // or MUI / Mantine / Chakra / Bootstrap
import { createPresetValueEditor } from './filters'

const PresetValueEditor = createPresetValueEditor({ baseValueEditor: AntDValueEditor })

<QueryBuilder
  fields={fields}
  controlElements={{ ...otherControlElements, valueEditor: PresetValueEditor }}
/>
```

`createPresetValueEditor` also accepts `relativeValueEditor` to override the
editor used for non-preset (`custom`) `between` values (defaults to the datetime
package's `RelativeDateTimeValueEditor`).

---

## Canonical rule-state examples

Date-range rules store a normal `between` rule whose value is a two-element array
of the datetime package's `RelativeDateTimeValue` objects:

```jsonc
// lastNDays (N = 30)
{ "field": "createdAt", "operator": "between", "value": [
  { "mode": "relative", "anchor": "now", "offset": -30, "unit": "day" },
  { "mode": "relative", "anchor": "now", "offset": 0,   "unit": "day" }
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

Multiselect rules use the native shape (array with `listsAsArrays`):

```jsonc
{ "field": "status", "operator": "in",    "value": ["active", "pending"] }
{ "field": "status", "operator": "notIn", "value": ["inactive"] }
```

A decorated date field looks like this (unrelated props preserved, `_datePreset`
metadata added, canonical `defaultValue` seeded):

```jsonc
{
  "name": "createdAt", "label": "Created At",
  "datatype": "date", "inputType": "date",
  "operators": [{ "name": "between", "label": "between" }, { "name": "notBetween", "label": "not between" }],
  "defaultOperator": "between",
  "defaultValue": [ { "mode": "relative", "anchor": "now", "offset": -7, "unit": "day" },
                    { "mode": "relative", "anchor": "now", "offset": 0, "unit": "day" } ],
  "validator": "[fn]",
  "_datePreset": { "presets": ["lastNDays","currentMonth","previousYear"], "defaultPreset": "lastNDays", "defaultDays": 7, "maxDays": 3650 }
}
```

---

## How named presets map to relative bounds

| Preset | Lower bound | Upper bound |
| --- | --- | --- |
| `lastNDays` | `{ anchor: 'now', offset: -N, unit: 'day' }` | `{ anchor: 'now', offset: 0, unit: 'day' }` |
| `currentMonth` | `{ anchor: 'startOfMonth', offset: 0, unit: 'month' }` | `{ anchor: 'endOfMonth', offset: 0, unit: 'month' }` |
| `previousYear` | `{ anchor: 'startOfYear', offset: -1, unit: 'year' }` | `{ anchor: 'endOfYear', offset: -1, unit: 'year' }` |

`presetToValue(preset, days)` builds these; `detectPreset(value)` maps a stored
`between` value back to a preset (or `custom` for unrecognized values). The editor
renders a preset dropdown; only `lastNDays` renders the numeric input.

---

## How export composition works

`withDateTimeSupport(options)` returns the caller's `FormatQueryOptions` unchanged
except that it fills in `ruleProcessor` (choosing the datetime processor matching
`options.format`) **only if the caller hasn't supplied one**. Everything else —
`format`, dialect `preset`, `quoteFieldNamesWith`, `fieldIdentifierSeparator`,
`parseNumbers`, `validator`, `context`, parameterization — passes through
untouched. The datetime rule processor handles date rules and delegates ordinary
and multiselect rules to the standard processors, so `in`/`notIn` SQL is produced
by react-querybuilder itself (never hand-written).

```ts
formatQuery(query, withDateTimeSupport({ format: 'sql', preset: 'postgresql', fields }))
formatQuery(query, withDateTimeSupport({ format: 'sql', preset: 'mysql', fields }))
formatQuery(query, withDateTimeSupport({ format: 'parameterized', fields }))
```

### Supported formats and dialects

- **Formats:** `sql`, `parameterized`, `parameterized_named`, `cel`, `spel`,
  `jsonlogic`, `mongodb`, `mongodb_query`, `cypher`, `jsonata`, `elasticsearch`,
  `natural_language`, `ldap`, `drizzle`, `tanstack_db`, `prisma`, `sequelize`,
  `sparql`, `gremlin` (see `SUPPORTED_DATETIME_FORMATS`). An unsupported format
  (e.g. `json`) **throws** with a clear message rather than degrading.
- **SQL dialects** (via the standard `preset` option): `ansi`, `sqlite`,
  `postgresql`, `mysql`, `mssql`, `oracle`.

### Example output

```sql
-- PostgreSQL, lastNDays(30)
("createdAt" between cast(current_date - interval '30 days' as date) and current_date)

-- MySQL, lastNDays(30)
(createdAt between date_sub(curdate(), interval 30 day) and curdate())

-- PostgreSQL, currentMonth
("createdAt" between cast(date_trunc('month', current_date) as date)
             and cast(date_trunc('month', current_date) + interval '1 month' - interval '1 day' as date))

-- multiselect (standard processor)
(status in ('active', 'pending'))
(status not in ('inactive'))
```

```jsonc
// parameterized (relative bounds materialized to ISO dates)
{ "sql": "(createdAt between ? and ?)", "params": ["2026-07-14", "2026-07-21"] }
```

---

## Validation behavior

- **Date `lastNDays`:** N must be an **integer in `[1, maxDays]`** (default max
  3650). The editor clamps every change through `normalizeDays` before writing, so
  query state can never hold an invalid N, and the displayed value always equals
  the stored value. A field `validator` is also attached as a backstop for
  externally-supplied values.
- **Multiselect:** an **empty selection is invalid** (the attached field
  `validator` returns `{ valid: false, reasons: ['Select at least one value'] }`).
  We deliberately do **not** replace the standard SQL processor for this; empty
  `in`/`notIn` still exports as react-querybuilder's default (`(1 = 1)`), and the
  emptiness surfaces through validation instead. The demo shows validation status.

---

## Explicit tradeoffs

- **jsdate binding.** Export uses `@react-querybuilder/datetime/jsdate` (native
  `Date`, zero extra dependencies). Swapping to Luxon/Day.js/date-fns is a
  one-line import change if timezone/locale control is needed.
- **Preset returning to `lastNDays` resets N** to the field default rather than
  restoring the previously-typed N. This is deliberate (no hidden state → display
  always equals query state) and is tested.
- **Single scalar operator inside the synthetic base editors.** The preset
  selector / numeric input are rendered by calling the base editor with
  `operator="="` so it renders one control, not the two-input `between` layout.
- **`custom` `between` values** (externally supplied or hand-edited, not matching a
  named preset) are delegated to `RelativeDateTimeValueEditor` so they remain fully
  editable; selecting a named preset rewrites the value canonically.
- **Empty numeric input** is treated as "no input" and falls back to the default N.

## Aspects still unresolved

- Timezone semantics are whatever the target database applies to `CURRENT_DATE` /
  `DATE_TRUNC` / `curdate()`; the extension does not pin a timezone.
- No custom UI is provided for choosing `in` vs `notIn` beyond the standard
  operator selector.
- The demo's validation panel is a simple field-validator walk; it does not use
  react-querybuilder's inline validation styling.
- `parameterized_named` is wired through the same processor as `parameterized`
  but is not exercised in the demo.
