import { useState } from 'react'
import type { Field, ValueEditorProps } from 'react-querybuilder'

/**
 * Build a minimal but valid-enough {@link ValueEditorProps} object for testing an
 * editor component in isolation. The editors only read `field`, `operator`,
 * `value`, `handleOnChange`, `fieldData`, `disabled`, and `title`; the rest is
 * cast to satisfy the type.
 */
export function makeEditorProps(
  fieldData: Field,
  value: unknown,
  handleOnChange: (value: unknown) => void,
  extra: Partial<ValueEditorProps> = {},
): ValueEditorProps {
  const operator = (fieldData.defaultOperator as string) ?? '='
  return {
    field: fieldData.name,
    operator,
    value,
    handleOnChange,
    fieldData,
    valueSource: 'value',
    path: [0],
    level: 1,
    schema: {} as ValueEditorProps['schema'],
    rule: { field: fieldData.name, operator, value },
    ...extra,
  } as unknown as ValueEditorProps
}

/**
 * A controlled harness that owns the rule value in React state and feeds it back
 * into the editor, so tests can observe how the editor re-renders after
 * `handleOnChange` fires (i.e. real controlled behavior).
 */
export function ControlledEditor({
  fieldData,
  initialValue,
  render,
  onChange,
}: {
  fieldData: Field
  initialValue: unknown
  render: (props: ValueEditorProps) => React.ReactNode
  onChange?: (value: unknown) => void
}) {
  const [value, setValue] = useState<unknown>(initialValue)
  const handleOnChange = (next: unknown) => {
    setValue(next)
    onChange?.(next)
  }
  return <>{render(makeEditorProps(fieldData, value, handleOnChange))}</>
}
