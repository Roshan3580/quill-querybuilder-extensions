# Design notes

This extension was produced with a deliberate one-shot-then-critique process
across three branches. The first two are frozen for reference:

- `attempt-1-naive` @ `4cbfafa619a6d3fc260f50ab234b00740b655b60`
- `attempt-2-composed` @ `bbcb29bb04cd0093e727e7aeffb47a8a85603092`
- `attempt-3-final` (this branch) refines Attempt 2.

## Attempt 1 — naive (replace)

**Approach.** A single `createRqbExtensions(config)` that rebuilt the entire
`fields` array from a bespoke `{ textFields, dateFields, multiselectFields }`
config, shipped a dispatching `valueEditor` that rendered raw `<select>`/
`<input>` for a custom date-range widget and a custom `<select multiple>`, and a
`formatSql(query)` helper that hand-wrote PostgreSQL `INTERVAL` SQL via a custom
`ruleProcessor`.

**Failures discovered.**

- **Ownership.** Consumers had to reconstruct every ordinary field through
  `textFields`; existing `Field` objects (operators, validators, `valueSources`,
  `subproperties`, custom metadata) could not be passed through.
- **Format-blind export.** `formatSql` hard-coded `format: 'sql'`; `parameterized`
  silently collapsed custom date rules to `(1 = 1)`.
- **Hand-written SQL.** Field names weren't quoted/escaped; `days` was interpolated
  raw (negatives/decimals leaked through); the multiselect `IN` reimplemented what
  the default processor already did and broke `notIn`/parameterized.
- **Hardcoded controls.** Native `<select>`/`<input>` meant no design-system
  integration; the fallback was hardwired to the stock `ValueEditor`.
- **Display/state divergence.** Editor normalization was display-only and never
  persisted, so stale values exported as `[object Object]`.

## Attempt 2 — composed (augment)

**Approach.** `configureFilterFields(existingFields, config)` decorated only named
fields (non-mutating); multiselect used native `valueEditorType: 'multiselect'`;
date presets were built on `@react-querybuilder/datetime`'s `RelativeDateTimeValue`
model as two-bound `between` values; `createPresetValueEditor({ baseValueEditor })`
composed named presets over an injected editor; `withDateTimeSupport(options)`
augmented `formatQuery` options with the official datetime processors (from
`/jsdate`).

**Failures discovered (verified at runtime).**

- **Export depended on `fields`.** Default date detection (`defaultIsDateField`)
  reads `fieldData.datatype`; with `fields` omitted, relative values weren't
  materialized and exported as `("createdAt" between '[object Object]' …)`.
- **Off-by-one.** `lastNDays(N)` used `offset -N`, so with inclusive `between` it
  matched **N + 1** dates ("last 7 days" → 8 days).
- **Timezone shift.** The `/jsdate` adapter computed `startOf/endOf/add` in local
  time but serialized date-only via `Date#toISOString()` (UTC), so parameterized
  `currentMonth` upper materialized to `2026-08-01` (vs symbolic `2026-07-31`).
- **Replace-not-merge.** `operators`/`validator` used `field.x ?? default`, so a
  caller with partial operators never got `between`, and a caller validator
  silently dropped the extension's validation.
- **Design-system claim inaccurate.** The custom-range `RelativeDateTimeValueEditor`
  did not inherit the injected base editor (its numeric fell back to the stock
  `ValueEditor` without `QueryBuilderDateTime`); the docs implied swapping
  `baseValueEditor` alone themed everything.
- **Crashes / weak validation.** An unknown anchor threw inside the datetime
  processor; empty-selection semantics and malformed values were under-specified.
- **Immediate clamping** made the numeric input hostile (couldn't clear "30").

## Attempt 3 — final decisions

- **Date-only scope, explicit.** Timestamp support is refused at configuration
  time (incompatible `datatype` throws) because correct timestamp ranges need
  exclusive upper bounds — a different rule shape. Documented as future work.
- **Corrected `lastNDays`.** `offset = 1 - N` → exactly N calendar dates including
  today. Verified for N = 1/7/30 and against symbolic + materialized output.
- **Day.js adapter.** Replaced `/jsdate` with `/dayjs` (added `dayjs`) because its
  date-only formatting (`dayjs(d).format('YYYY-MM-DD')`, local) has no local→UTC
  shift. `adapterTz.test.ts` pins `context.relativeDateTimeBase` and runs the
  materialization in **subprocesses** under `TZ=UTC`, `America/Los_Angeles`, and
  `Asia/Kolkata`, asserting identical date-only bounds (incl. month-end/leap-year
  bases).
- **Merge, compose, validate.** Operators merge by name preserving order and
  appending only missing required ones (idempotent). Validators compose (both run
  once; either can invalidate; reasons preserved). `configureFilterFields` throws
  descriptively for every invalid-configuration case.
- **Export without `fields`.** `withDateTimeSupport` composes `context.isDateField`
  from the configured names (OR-ing any caller predicate), composes the caller's
  `ruleProcessor` (date rules → datetime processor, others → caller/default), and
  injects validator-free `datatype: 'date'` descriptors for the date fields so
  parameterized output keeps date-only precision without letting `formatQuery`
  pre-validate date rules into a fallback.
- **Fail closed on bad date values (unified).** The rule processor validates every
  configured date rule before delegating — structural checks (two valid bounds,
  known anchors/units, finite offsets, ISO absolute strings) plus a reversed-bounds
  check (resolved with the Day.js adapter) — and throws a `FilterExportError` naming
  the field, operator, and reason. This is identical for both the high-level
  `withDateTimeSupport` and the low-level `createDateTimeSupport`. No path emits
  `(1 = 1)`, `[object Object]`, malformed SQL, or an internal datetime crash.
- **Provider wiring.** The `Provider` merges the base editor into context
  (`getCompatContextProvider`) and wraps `QueryBuilderDateTime`, so the
  custom-range `RelativeDateTimeValueEditor` inherits the same design-system
  editor. The docs state the provider requirement plainly.
- **Draft numeric input.** A local draft stays as typed while focused; a canonical
  value commits on blur/Enter; invalid input reverts to the last canonical value —
  no display/state divergence, no clamp-fighting.

## Tradeoff: preset values vs two official relative bounds

Two representations were possible:

1. **Store the preset directly** (e.g. `value: { preset: 'lastNDays', n: 7 }`) and
   translate to SQL in a custom processor. Simple to read, but it invents a
   proprietary value shape that no react-querybuilder tooling understands, forces a
   custom SQL/rule processor for every format and dialect, and re-implements date
   math (the Attempt 1 failure mode).
2. **Store two official `RelativeDateTimeValue` bounds** with the normal `between`
   operator, and infer preset identity from the bounds.

The final version uses **(2)**. Preset identity is a UI concern, not a storage
concern: `presetToValue` builds the canonical bounds and `detectPreset` recognizes
them, while the stored rule remains a plain `between` that the official datetime
processors export to every supported format and dialect (including parameterized)
with correct, timezone-stable date math. The cost is that a preset is only as
recognizable as its exact canonical bounds — an equivalent-but-non-canonical range
is treated as an editable "custom" value rather than a named preset, which is the
right default (never rewrite persisted state by rendering).

## Why native multiselect

react-querybuilder already ships `valueEditorType: 'multiselect'`, `Field.values`,
the `in`/`notIn` operators, and `listsAsArrays` storage, and its default rule
processor already emits correct `IN`/`NOT IN` SQL for arrays and comma strings in
every format. Re-implementing any of that (Attempt 1) only adds bugs and drops
`parameterized`/`notIn`. The extension therefore contributes **only** configuration
(allowed values, operators) and validation (empty selection invalid in both storage
modes), and leaves rendering and SQL to the library.

## Why a standalone extension, not a fork

Everything needed is reachable through react-querybuilder's public API:
`Field` decoration, `controlElements.valueEditor`, `formatQuery` option composition
(`ruleProcessor`, `context.isDateField`, `preset`), and the datetime package's
`QueryBuilderDateTime` provider and rule processors. A fork would inherit
maintenance of the whole library and break the "augment, don't replace" contract —
consumers keep their existing fields, their design-system adapter, their own
`ruleProcessor`, and every other react-querybuilder feature untouched.

## Remaining open design decisions

- **Timestamp/datetime support** (exclusive upper bounds, end-of-period, timezone
  policy) — deliberately deferred.
- **Returning to `lastNDays` resets N** to the field default rather than restoring
  the previous N (no hidden state); a "remember last N" variant is possible.
- **Custom-range theming** relies on the consumer mounting the `Provider` (and, for
  a compat adapter, its provider). An alternative would be to expose the inherited
  editor context directly if the datetime package made it public.
- **Malformed-value policy** is now unified: both entry points fail closed with a
  `FilterExportError`. An alternative (emit a documented "matches nothing"
  expression instead of throwing) was considered and rejected in favor of surfacing
  the error to the caller.
- **Adapter choice** is Day.js; Luxon would allow first-class timezone pinning if
  timestamp support is added later.
