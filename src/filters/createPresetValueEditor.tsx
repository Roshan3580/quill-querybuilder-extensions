import type { ComponentType } from 'react'
import type { ValueEditorProps } from 'react-querybuilder'
import { RelativeDateTimeValueEditor } from '@react-querybuilder/datetime/ui'
import type { CreatePresetValueEditorOptions, DatePresetFieldMeta, DatePresetName, DecoratedField } from './types'
import { DATE_PRESET_META_KEY } from './types'
import { PRESET_LABELS, detectPreset, normalizeDays, presetNeedsNumber, presetToValue } from './presets'

const CUSTOM_OPTION = { name: 'custom', label: 'Custom (advanced)' }

function readMeta(fieldData: ValueEditorProps['fieldData']): DatePresetFieldMeta | undefined {
  return (fieldData as DecoratedField | undefined)?.[DATE_PRESET_META_KEY]
}

/**
 * Create a value editor that adds named date-range presets on top of a base
 * value editor, WITHOUT replacing it. The returned component:
 *
 *  - renders the base editor unchanged for any non-date-preset field (ordinary
 *    fallback, native multiselect, everything else);
 *  - for a decorated date-preset field, renders the base editor twice with
 *    synthetic props — once as the preset selector, once (only for `lastNDays`)
 *    as the numeric input — so the consumer's design system supplies every
 *    control;
 *  - delegates externally-supplied `between` values that don't match a named
 *    preset to `RelativeDateTimeValueEditor` so they stay fully editable.
 *
 * The component renders none of the native form controls itself — every control
 * comes from the injected base editor (or the delegated relative editor).
 * Swapping `baseValueEditor` for a compatibility package's editor (AntD, MUI,
 * Mantine, Chakra, …) is sufficient to theme every control.
 *
 * Call this once at module scope so the returned component keeps a stable identity.
 */
export function createPresetValueEditor(options: CreatePresetValueEditorOptions): ComponentType<ValueEditorProps> {
  const Base = options.baseValueEditor
  const Relative = options.relativeValueEditor ?? (RelativeDateTimeValueEditor as ComponentType<ValueEditorProps>)

  function PresetValueEditor(props: ValueEditorProps) {
    const meta = readMeta(props.fieldData)

    // Not a configured date-preset field → hand straight to the base editor.
    if (!meta) {
      return <Base {...props} />
    }

    const detected = detectPreset(props.value)
    const currentPreset: DatePresetName | 'custom' = detected.preset
    const days = detected.preset === 'lastNDays' ? detected.days : meta.defaultDays

    const presetOptions = [
      ...meta.presets.map((p) => ({ name: p, label: PRESET_LABELS[p] })),
      ...(currentPreset === 'custom' ? [CUSTOM_OPTION] : []),
    ]

    const onPresetChange = (name: string) => {
      if (name === 'custom') return // only reachable when already custom
      const preset = name as DatePresetName
      // Always write the complete canonical two-bound value immediately.
      // Switching away from and back to lastNDays resets N to the default.
      props.handleOnChange(presetToValue(preset, preset === 'lastNDays' ? days : meta.defaultDays))
    }

    const onDaysChange = (raw: unknown) => {
      // Clamp to a valid integer before writing, so query state never holds an
      // invalid N and the displayed value always equals the stored value.
      props.handleOnChange(presetToValue('lastNDays', normalizeDays(raw, meta.defaultDays, meta.maxDays)))
    }

    return (
      <span className="qbx-date-preset">
        <Base
          {...props}
          // Use a scalar operator so the base editor renders a single control,
          // not the two-input "between" layout.
          operator="="
          title="Date range preset"
          type="select"
          inputType={null}
          values={presetOptions}
          value={currentPreset}
          handleOnChange={onPresetChange}
        />
        {presetNeedsNumber(currentPreset as DatePresetName) && (
          <Base
            {...props}
            operator="="
            title="Number of days"
            type="text"
            inputType="number"
            values={undefined}
            value={String(days)}
            handleOnChange={onDaysChange}
          />
        )}
        {currentPreset === 'custom' && <Relative {...props} />}
      </span>
    )
  }

  return PresetValueEditor
}
