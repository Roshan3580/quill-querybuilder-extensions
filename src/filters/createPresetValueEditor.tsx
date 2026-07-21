import { useEffect, useState, type ComponentType } from 'react'
import type { ValueEditorProps } from 'react-querybuilder'
import { RelativeDateTimeValueEditor } from '@react-querybuilder/datetime/ui'
import type { DatePresetFieldMeta, DatePresetName, DecoratedField } from './types'
import { DATE_PRESET_META_KEY } from './types'
import { PRESET_LABELS, detectPreset, isValidBetweenValue, parseDays, presetNeedsNumber, presetToValue } from './presets'

/** Options for {@link createPresetValueEditor}. */
export interface CreatePresetValueEditorOptions {
  /** Base value editor to compose with (stock `ValueEditor` or a design-system adapter's). */
  baseValueEditor: ComponentType<ValueEditorProps>
  /**
   * Editor for structurally-valid custom (non-preset) `between` values. Defaults
   * to the datetime package's `RelativeDateTimeValueEditor`, which inherits the
   * design-system editor when wrapped by the extension `Provider`.
   */
  relativeValueEditor?: ComponentType<ValueEditorProps>
}

const CUSTOM_OPTION = { name: 'custom', label: 'Custom (advanced)' }

function readMeta(fieldData: ValueEditorProps['fieldData']): DatePresetFieldMeta | undefined {
  return (fieldData as DecoratedField | undefined)?.[DATE_PRESET_META_KEY]
}

/**
 * Numeric "last N days" input with a local editable draft. The draft stays as
 * typed while focused (so you can clear "30" before typing "7"); a canonical
 * value is committed on blur or Enter. Invalid input (decimal, negative,
 * exponent, NaN, zero, > maxDays, empty) is rejected and reverts to the last
 * canonical value. The number field itself is rendered by the injected base editor.
 */
function LastNDaysInput({
  Base,
  baseProps,
  days,
  maxDays,
  onCommit,
}: {
  Base: ComponentType<ValueEditorProps>
  baseProps: ValueEditorProps
  days: number
  maxDays: number
  onCommit: (n: number) => void
}) {
  const [draft, setDraft] = useState(String(days))
  // Re-sync when the committed value changes externally (commit / preset reset).
  useEffect(() => setDraft(String(days)), [days])

  const commit = () => {
    const n = parseDays(draft, maxDays)
    if (n === null) setDraft(String(days)) // reject → keep last canonical value
    else onCommit(n)
  }

  return (
    <span
      className="qbx-date-preset-days"
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit()
      }}
    >
      <Base
        {...baseProps}
        operator="="
        title="Number of days"
        type="text"
        inputType="number"
        values={undefined}
        value={draft}
        handleOnChange={(v: unknown) => setDraft(String(v))}
      />
    </span>
  )
}

/**
 * Create a value editor that adds named date-range presets on top of an injected
 * base value editor, WITHOUT replacing it.
 *
 *  - Non-date-preset fields → the base editor unchanged (ordinary fallback,
 *    native multiselect, everything else).
 *  - Configured date-preset fields → the base editor rendered as a preset
 *    selector, plus (for `lastNDays`) a numeric input, so the design system
 *    supplies every control.
 *  - Structurally-valid custom `between` values (unknown ranges, or presets no
 *    longer enabled for the field) → delegated to `RelativeDateTimeValueEditor`,
 *    which inherits the same design-system editor when wrapped by the extension
 *    `Provider`. The value is preserved, never rewritten by rendering.
 *
 * The component renders no native `select`/`input`/`option`. Call once at module
 * scope so the returned component keeps a stable identity.
 */
export function createPresetValueEditor(
  options: CreatePresetValueEditorOptions,
): ComponentType<ValueEditorProps> {
  const Base = options.baseValueEditor
  const Relative = options.relativeValueEditor ?? (RelativeDateTimeValueEditor as ComponentType<ValueEditorProps>)

  function PresetValueEditor(props: ValueEditorProps) {
    const meta = readMeta(props.fieldData)
    if (!meta) return <Base {...props} />

    const detected = detectPreset(props.value, meta.presets)
    const currentPreset: DatePresetName | 'custom' = detected.preset
    const days = detected.preset === 'lastNDays' ? detected.days : meta.defaultDays

    const presetOptions = [
      ...meta.presets.map((p) => ({ name: p, label: PRESET_LABELS[p] })),
      ...(currentPreset === 'custom' ? [CUSTOM_OPTION] : []),
    ]

    const onPresetChange = (name: string) => {
      if (name === 'custom') return // only reachable when already custom
      const preset = name as DatePresetName
      // Immediately write the complete canonical value. Returning to lastNDays
      // resets N to the field default (deliberate, documented, tested).
      props.handleOnChange(presetToValue(preset, meta.defaultDays))
    }

    return (
      <span className="qbx-date-preset">
        <Base
          {...props}
          operator="="
          title="Date range preset"
          type="select"
          inputType={null}
          values={presetOptions}
          value={currentPreset}
          handleOnChange={onPresetChange}
        />
        {presetNeedsNumber(currentPreset as DatePresetName) && (
          <LastNDaysInput
            Base={Base}
            baseProps={props}
            days={days}
            maxDays={meta.maxDays}
            onCommit={(n) => props.handleOnChange(presetToValue('lastNDays', n))}
          />
        )}
        {currentPreset === 'custom' &&
          (isValidBetweenValue(props.value) ? (
            // Structurally valid custom relative range → delegate to the official
            // editor (inherits the design-system editor via the extension Provider).
            <Relative {...props} />
          ) : (
            // Malformed value → fall back to the base editor so it stays visible
            // and editable and rendering never crashes.
            <Base {...props} />
          ))}
      </span>
    )
  }

  return PresetValueEditor
}
