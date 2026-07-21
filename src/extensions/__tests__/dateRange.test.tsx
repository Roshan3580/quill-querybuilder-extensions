import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Field } from 'react-querybuilder'
import { buildFields } from '../buildFields'
import { DateRangeEditor } from '../dateRange'
import { ControlledEditor, makeEditorProps } from '../../test/editorProps'

function dateFieldData(): Field {
  const fields = buildFields({
    dateFields: [
      {
        name: 'createdAt',
        label: 'Created At',
        presets: ['lastNDays', 'currentMonth', 'previousYear'],
        defaultPreset: 'lastNDays',
        defaultDays: 7,
      },
    ],
  })
  return fields[0]
}

describe('DateRangeEditor dynamic rendering', () => {
  it('renders the number input only for the "last N days" preset', () => {
    const field = dateFieldData()

    const { rerender } = render(
      <DateRangeEditor {...makeEditorProps(field, { preset: 'lastNDays', days: 7 }, vi.fn())} />,
    )
    expect(screen.getByTestId('rqbx-daterange-preset')).toHaveValue('lastNDays')
    expect(screen.getByTestId('rqbx-daterange-days')).toBeInTheDocument()
    expect(screen.getByTestId('rqbx-daterange-days')).toHaveValue(7)

    rerender(<DateRangeEditor {...makeEditorProps(field, { preset: 'currentMonth' }, vi.fn())} />)
    expect(screen.getByTestId('rqbx-daterange-preset')).toHaveValue('currentMonth')
    expect(screen.queryByTestId('rqbx-daterange-days')).not.toBeInTheDocument()

    rerender(<DateRangeEditor {...makeEditorProps(field, { preset: 'previousYear' }, vi.fn())} />)
    expect(screen.queryByTestId('rqbx-daterange-days')).not.toBeInTheDocument()
  })

  it('lists exactly the enabled presets', () => {
    const fields = buildFields({
      dateFields: [{ name: 'createdAt', label: 'Created At', presets: ['currentMonth', 'previousYear'] }],
    })
    render(<DateRangeEditor {...makeEditorProps(fields[0], { preset: 'currentMonth' }, vi.fn())} />)
    const options = screen.getAllByRole('option').map((o) => (o as HTMLOptionElement).value)
    expect(options).toEqual(['currentMonth', 'previousYear'])
  })
})

describe('DateRangeEditor value updates', () => {
  it('stores { preset } with no number when switching to a no-input preset', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(
      <ControlledEditor
        fieldData={dateFieldData()}
        initialValue={{ preset: 'lastNDays', days: 7 }}
        onChange={onChange}
        render={(p) => <DateRangeEditor {...p} />}
      />,
    )

    await user.selectOptions(screen.getByTestId('rqbx-daterange-preset'), 'currentMonth')
    expect(onChange).toHaveBeenLastCalledWith({ preset: 'currentMonth' })
    // The number input disappears once the preset no longer needs it.
    expect(screen.queryByTestId('rqbx-daterange-days')).not.toBeInTheDocument()
  })

  it('stores { preset: "lastNDays", days } and updates the number', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(
      <ControlledEditor
        fieldData={dateFieldData()}
        initialValue={{ preset: 'lastNDays', days: 7 }}
        onChange={onChange}
        render={(p) => <DateRangeEditor {...p} />}
      />,
    )

    const daysInput = screen.getByTestId('rqbx-daterange-days')
    await user.clear(daysInput)
    await user.type(daysInput, '30')

    expect(onChange).toHaveBeenLastCalledWith({ preset: 'lastNDays', days: 30 })
    expect(screen.getByTestId('rqbx-daterange-days')).toHaveValue(30)
  })

  it('carries the current days value across a round-trip through lastNDays', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(
      <ControlledEditor
        fieldData={dateFieldData()}
        initialValue={{ preset: 'currentMonth' }}
        onChange={onChange}
        render={(p) => <DateRangeEditor {...p} />}
      />,
    )
    await user.selectOptions(screen.getByTestId('rqbx-daterange-preset'), 'lastNDays')
    // Falls back to the field's default days (7) since none was set.
    expect(onChange).toHaveBeenLastCalledWith({ preset: 'lastNDays', days: 7 })
    expect(screen.getByTestId('rqbx-daterange-days')).toHaveValue(7)
  })
})
