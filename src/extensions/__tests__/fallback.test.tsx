import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryBuilder, type RuleGroupType } from 'react-querybuilder'
import { createRqbExtensions } from '..'
import { DATE_RANGE_OPERATOR, MULTISELECT_OPERATOR } from '../presets'

const ext = createRqbExtensions({
  textFields: [{ name: 'firstName', label: 'First Name' }],
  dateFields: [
    { name: 'createdAt', label: 'Created At', presets: ['lastNDays', 'currentMonth', 'previousYear'] },
  ],
  multiselectFields: [
    { name: 'status', label: 'Status', values: [{ name: 'active', label: 'Active' }, { name: 'pending', label: 'Pending' }] },
  ],
})

// A query that exercises all three field kinds at once.
const query: RuleGroupType = {
  combinator: 'and',
  rules: [
    { field: 'firstName', operator: '=', value: 'Steve' },
    { field: 'createdAt', operator: DATE_RANGE_OPERATOR, value: { preset: 'lastNDays', days: 7 } },
    { field: 'status', operator: MULTISELECT_OPERATOR, value: ['active'] },
  ],
}

describe('QueryBuilder integration (dispatch + fallback)', () => {
  it('renders the stock editor for the ordinary field and custom editors for the rest', () => {
    render(
      <QueryBuilder
        fields={ext.fields}
        controlElements={ext.controlElements}
        query={query}
        onQueryChange={() => {}}
      />,
    )

    // Ordinary field falls back to the default text editor.
    const textInput = screen.getByDisplayValue('Steve')
    expect(textInput).toHaveProperty('tagName', 'INPUT')

    // Custom editors are dispatched for the date and multiselect fields.
    expect(screen.getByTestId('rqbx-daterange-preset')).toHaveValue('lastNDays')
    expect(screen.getByTestId('rqbx-daterange-days')).toHaveValue(7)
    expect(screen.getByTestId('rqbx-multiselect')).toBeInTheDocument()
  })
})
