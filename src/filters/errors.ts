/** Thrown by `configureFilterFields` / `createFilterExtensions` for invalid config. */
export class FilterConfigurationError extends Error {
  constructor(message: string) {
    super(`[filters] configuration error: ${message}`)
    this.name = 'FilterConfigurationError'
  }
}

/** Thrown at export time for a structurally invalid relative date value. */
export class FilterExportError extends Error {
  constructor(message: string) {
    super(`[filters] export error: ${message}`)
    this.name = 'FilterExportError'
  }
}
