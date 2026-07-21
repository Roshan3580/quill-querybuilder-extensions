import type { ExtensionFieldMeta } from './types'

/** The key under which extension metadata is stored on a field object. */
export const META_KEY = '_rqbx'

/** Read the extension metadata off a field object, if present. */
export function getFieldMeta(field: unknown): ExtensionFieldMeta | undefined {
  if (field && typeof field === 'object' && META_KEY in field) {
    return (field as { _rqbx?: ExtensionFieldMeta })._rqbx
  }
  return undefined
}
