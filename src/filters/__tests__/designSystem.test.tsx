import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Field, RuleGroupType, ValueEditorProps } from 'react-querybuilder'
import { createPresetValueEditor, presetToValue } from '..'
import { Harness, ruleValueEl } from '../../test/harness'

// A fake "design-system" ValueEditor built from NON-native markup (div/button),
// proving the extension routes every control through the injected editor.
function ThemedEditor(props: ValueEditorProps) {
  return (
    <div data-testid="themed-editor" data-type={String(props.type)} data-inputtype={String(props.inputType)} data-field={props.field}>
      {props.type === 'select' && Array.isArray(props.values)
        ? (props.values as { name: string; label: string }[]).map((o) => (
            <button key={o.name} type="button" data-testid={`themed-opt-${o.name}`} onClick={() => props.handleOnChange(o.name)}>
              {o.label}
            </button>
          ))
        : null}
    </div>
  )
}

const ThemedPresetEditor = createPresetValueEditor({ baseValueEditor: ThemedEditor })

const baseFields: Field[] = [
  { name: 'firstName', label: 'First Name' },
  { name: 'createdAt', label: 'Created At' },
]
const config = { datePresets: [{ name: 'createdAt', defaultPreset: 'lastNDays' as const, defaultDays: 7 }] }

describe('the injected design-system editor is used everywhere', () => {
  it('uses the themed editor for an ordinary-field fallback', () => {
    render(
      <Harness
        baseFields={baseFields}
        config={config}
        valueEditor={ThemedPresetEditor}
        initialQuery={{ combinator: 'and', rules: [{ field: 'firstName', operator: '=', value: 'x' }] }}
      />,
    )
    const themed = screen.getByTestId('themed-editor')
    expect(themed).toHaveAttribute('data-field', 'firstName')
  })

  it('uses the themed editor for both the preset selector and the numeric input', () => {
    render(
      <Harness
        baseFields={baseFields}
        config={config}
        valueEditor={ThemedPresetEditor}
        initialQuery={{ combinator: 'and', rules: [{ field: 'createdAt', operator: 'between', value: presetToValue('lastNDays', 7) }] }}
      />,
    )
    const themed = within(ruleValueEl()).getAllByTestId('themed-editor')
    const types = themed.map((t) => t.getAttribute('data-type'))
    const inputTypes = themed.map((t) => t.getAttribute('data-inputtype'))
    expect(types).toContain('select') // preset selector rendered by themed editor
    expect(inputTypes).toContain('number') // numeric input rendered by themed editor
  })

  it('drives preset selection through the themed editor', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(
      <Harness
        baseFields={baseFields}
        config={config}
        valueEditor={ThemedPresetEditor}
        onChange={onChange}
        initialQuery={{ combinator: 'and', rules: [{ field: 'createdAt', operator: 'between', value: presetToValue('lastNDays', 7) }] }}
      />,
    )
    await user.click(within(ruleValueEl()).getByTestId('themed-opt-currentMonth'))
    const rule = (onChange.mock.calls.at(-1)![0] as RuleGroupType).rules[0]
    expect((rule as { value: unknown }).value).toEqual(presetToValue('currentMonth', 0))
  })
})

describe('the reusable extension contains no raw select/input/option elements', () => {
  it('scans src/filters source for native form elements', () => {
    // Vite imports the reusable extension source files as raw strings.
    const sources = import.meta.glob('../*.{ts,tsx}', {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>
    const offenders = Object.entries(sources)
      .filter(([, src]) => /<\s*(select|input|option)\b/i.test(src))
      .map(([path]) => path)
    expect(offenders).toEqual([])
    expect(Object.keys(sources).length).toBeGreaterThan(0)
  })
})
