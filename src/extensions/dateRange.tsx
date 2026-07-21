import type { ValueEditorProps } from 'react-querybuilder'
import type { DateRangeFieldMeta, DatePresetName } from './types'
import { getFieldMeta } from './meta'
import { PRESET_LABELS, makeDateRangeValue, normalizeDateRangeValue, presetNeedsNumber } from './presets'

/**
 * Dynamic date-range value editor.
 *
 * Renders a preset dropdown, then dynamically renders any additional controls the
 * selected preset requires (only `lastNDays` needs a number input). The stored
 * value is a structured object — see {@link DateRangeValue}.
 *
 * As with the multiselect editor, a consuming application can swap in its own
 * design-system controls by providing a different `controlElements.valueEditor`
 * that reads the same `_rqbx` metadata.
 */
export function DateRangeEditor(props: ValueEditorProps) {
  const meta = getFieldMeta(props.fieldData) as DateRangeFieldMeta | undefined
  const presets = meta?.presets ?? []
  const defaultPreset = meta?.defaultPreset ?? presets[0]
  const defaultDays = meta?.defaultDays ?? 7

  const value = normalizeDateRangeValue(props.value, presets, defaultPreset, defaultDays)
  const days = value.preset === 'lastNDays' ? value.days : defaultDays

  const onPresetChange = (preset: DatePresetName) => {
    props.handleOnChange(makeDateRangeValue(preset, days))
  }

  const onDaysChange = (raw: string) => {
    const n = raw === '' ? Number.NaN : Number(raw)
    props.handleOnChange(makeDateRangeValue('lastNDays', Number.isFinite(n) ? n : 0))
  }

  return (
    <span className="rqbx-daterange">
      <select
        className="rqbx-daterange-preset"
        data-testid="rqbx-daterange-preset"
        title={props.title}
        disabled={props.disabled}
        value={value.preset}
        onChange={(e) => onPresetChange(e.target.value as DatePresetName)}
      >
        {presets.map((p) => (
          <option key={p} value={p}>
            {PRESET_LABELS[p]}
          </option>
        ))}
      </select>
      {presetNeedsNumber(value.preset) && (
        <input
          className="rqbx-daterange-days"
          data-testid="rqbx-daterange-days"
          type="number"
          min={0}
          disabled={props.disabled}
          value={value.preset === 'lastNDays' ? value.days : ''}
          onChange={(e) => onDaysChange(e.target.value)}
        />
      )}
    </span>
  )
}
