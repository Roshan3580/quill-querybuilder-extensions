import { execFileSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'

/**
 * Deterministic cross-timezone materialization tests. The date adapter (Day.js)
 * must produce identical date-only bounds regardless of the process timezone —
 * proving there is no accidental local-Date → UTC date shift. Each timezone runs
 * in its own subprocess (V8 caches TZ at startup), pinning
 * `context.relativeDateTimeBase` for determinism.
 */

const SCRIPT = `
import { formatQuery } from 'react-querybuilder'
import { createFilterExtensions, presetToValue } from '${process.cwd()}/src/filters/index.ts'
const ext = createFilterExtensions({ fields: [{ name: 'd', label: 'D' }], datePresets: [{ name: 'd' }] })
const g = (v) => ({ combinator: 'and', rules: [{ field: 'd', operator: 'between', value: v }] })
const params = (v, base) => formatQuery(g(v), ext.withDateTimeSupport({ format: 'parameterized', context: { relativeDateTimeBase: base } })).params
const b = new Date('2026-07-21T12:00:00Z')
const out = {
  lastNDays1: params(presetToValue('lastNDays', 1), b),
  lastNDays7: params(presetToValue('lastNDays', 7), b),
  lastNDays30: params(presetToValue('lastNDays', 30), b),
  currentMonth: params(presetToValue('currentMonth', 0), b),
  previousYear: params(presetToValue('previousYear', 0), b),
  monthEndBase: params(presetToValue('currentMonth', 0), new Date('2026-07-31T12:00:00Z')),
  yearEndBase: params(presetToValue('previousYear', 0), new Date('2026-12-31T12:00:00Z')),
}
console.log(JSON.stringify(out))
`

const EXPECTED = {
  lastNDays1: ['2026-07-21', '2026-07-21'],
  lastNDays7: ['2026-07-15', '2026-07-21'],
  lastNDays30: ['2026-06-22', '2026-07-21'],
  currentMonth: ['2026-07-01', '2026-07-31'],
  previousYear: ['2025-01-01', '2025-12-31'],
  monthEndBase: ['2026-07-01', '2026-07-31'],
  yearEndBase: ['2025-01-01', '2025-12-31'],
}

function runInTz(tz: string): Record<string, string[]> {
  const stdout = execFileSync('bun', ['-e', SCRIPT], {
    cwd: process.cwd(),
    env: { ...process.env, TZ: tz },
    encoding: 'utf8',
  })
  return JSON.parse(stdout.trim().split('\n').pop() as string)
}

describe('date-only materialization is timezone-stable', () => {
  for (const tz of ['UTC', 'America/Los_Angeles', 'Asia/Kolkata']) {
    it(`TZ=${tz}`, () => {
      expect(runInTz(tz)).toEqual(EXPECTED)
    })
  }
})
