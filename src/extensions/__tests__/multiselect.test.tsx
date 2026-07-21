import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Field } from 'react-querybuilder'
import { buildFields } from '../buildFields'
import { MultiselectEditor, normalizeMultiselectValue } from '../multiselect'
import { ControlledEditor, makeEditorProps } from '../../test/editorProps'

function statusFieldData(): Field {
  const fields = buildFields({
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
  return fields[0]
}

describe('normalizeMultiselectValue', () => {
  it('passes arrays through', () => {
    expect(normalizeMultiselectValue(['a', 'b'])).toEqual(['a', 'b'])
  })
  it('splits comma-separated strings', () => {
    expect(normalizeMultiselectValue('a, b ,c')).toEqual(['a', 'b', 'c'])
  })
  it('treats anything else as empty', () => {
    expect(normalizeMultiselectValue(undefined)).toEqual([])
    expect(normalizeMultiselectValue('')).toEqual([])
    expect(normalizeMultiselectValue(null)).toEqual([])
  })
})

describe('MultiselectEditor rendering', () => {
  it('renders one option per configured allowed value', () => {
    render(<MultiselectEditor {...makeEditorProps(statusFieldData(), [], vi.fn())} />)
    const options = screen.getAllByRole('option').map((o) => (o as HTMLOptionElement).value)
    expect(options).toEqual(['active', 'inactive', 'pending'])
  })

  it('reflects the current selection', () => {
    render(<MultiselectEditor {...makeEditorProps(statusFieldData(), ['active', 'pending'], vi.fn())} />)
    const select = screen.getByTestId('rqbx-multiselect') as HTMLSelectElement
    const selected = Array.from(select.selectedOptions).map((o) => o.value)
    expect(selected).toEqual(['active', 'pending'])
  })
})

describe('MultiselectEditor state updates', () => {
  it('stores the selected values as an array', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(
      <ControlledEditor
        fieldData={statusFieldData()}
        initialValue={[]}
        onChange={onChange}
        render={(p) => <MultiselectEditor {...p} />}
      />,
    )

    await user.selectOptions(screen.getByTestId('rqbx-multiselect'), ['active', 'pending'])

    expect(onChange).toHaveBeenLastCalledWith(['active', 'pending'])
    const select = screen.getByTestId('rqbx-multiselect') as HTMLSelectElement
    expect(Array.from(select.selectedOptions).map((o) => o.value)).toEqual(['active', 'pending'])
  })

  it('can clear a selection back to empty', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(
      <ControlledEditor
        fieldData={statusFieldData()}
        initialValue={['active', 'pending']}
        onChange={onChange}
        render={(p) => <MultiselectEditor {...p} />}
      />,
    )

    await user.deselectOptions(screen.getByTestId('rqbx-multiselect'), ['active', 'pending'])

    expect(onChange).toHaveBeenLastCalledWith([])
  })
})
