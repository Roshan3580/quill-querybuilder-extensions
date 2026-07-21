import type { ExportFormat, FormatQueryOptions, RuleProcessor } from 'react-querybuilder'
import { datetimeRuleProcessorJsonLogic } from '@react-querybuilder/datetime'
import {
  datetimeRuleProcessorCEL,
  datetimeRuleProcessorCypher,
  datetimeRuleProcessorDrizzle,
  datetimeRuleProcessorElasticSearch,
  datetimeRuleProcessorGremlin,
  datetimeRuleProcessorJSONata,
  datetimeRuleProcessorLDAP,
  datetimeRuleProcessorMongoDB,
  datetimeRuleProcessorMongoDBQuery,
  datetimeRuleProcessorNL,
  datetimeRuleProcessorParameterized,
  datetimeRuleProcessorPrisma,
  datetimeRuleProcessorSPARQL,
  datetimeRuleProcessorSQL,
  datetimeRuleProcessorSequelize,
  datetimeRuleProcessorSpEL,
  datetimeRuleProcessorTanStackDB,
} from '@react-querybuilder/datetime/jsdate'

/**
 * The date/time rule processors, bound to the zero-dependency `jsdate` library
 * API. These are the official `@react-querybuilder/datetime` processors — pass
 * one directly to `formatQuery` as `ruleProcessor`, or let
 * {@link withDateTimeSupport} pick the right one for you.
 */
export {
  datetimeRuleProcessorSQL,
  datetimeRuleProcessorParameterized,
} from '@react-querybuilder/datetime/jsdate'

/** Map of export format → the matching datetime rule processor. */
const RULE_PROCESSORS: Partial<Record<ExportFormat, RuleProcessor>> = {
  sql: datetimeRuleProcessorSQL,
  parameterized: datetimeRuleProcessorParameterized,
  parameterized_named: datetimeRuleProcessorParameterized,
  cel: datetimeRuleProcessorCEL,
  spel: datetimeRuleProcessorSpEL,
  jsonlogic: datetimeRuleProcessorJsonLogic,
  mongodb: datetimeRuleProcessorMongoDB,
  mongodb_query: datetimeRuleProcessorMongoDBQuery,
  cypher: datetimeRuleProcessorCypher,
  jsonata: datetimeRuleProcessorJSONata,
  elasticsearch: datetimeRuleProcessorElasticSearch,
  natural_language: datetimeRuleProcessorNL,
  ldap: datetimeRuleProcessorLDAP,
  drizzle: datetimeRuleProcessorDrizzle,
  tanstack_db: datetimeRuleProcessorTanStackDB,
  prisma: datetimeRuleProcessorPrisma,
  sequelize: datetimeRuleProcessorSequelize,
  sparql: datetimeRuleProcessorSPARQL,
  gremlin: datetimeRuleProcessorGremlin,
} as Partial<Record<ExportFormat, RuleProcessor>>

/** Formats for which a datetime rule processor is available. */
export const SUPPORTED_DATETIME_FORMATS = Object.keys(RULE_PROCESSORS) as ExportFormat[]

/**
 * Augment caller-supplied `formatQuery` options with date/time support, WITHOUT
 * discarding or narrowing any option. It only fills in `ruleProcessor` (choosing
 * the datetime processor that matches `options.format`) when the caller has not
 * supplied one. Every other option — `format`, dialect `preset`,
 * `quoteFieldNamesWith`, `fieldIdentifierSeparator`, `parseNumbers`, `validator`,
 * `context`, parameterization, etc. — is passed through unchanged.
 *
 * Ordinary and multiselect rules are handled by the standard processors (the
 * datetime processor delegates them); only date rules get date/time treatment.
 *
 * @throws if `format` has no datetime processor, rather than silently degrading.
 *
 * @example
 * formatQuery(query, withDateTimeSupport({ format: 'sql', preset: 'postgresql', fields }))
 */
export function withDateTimeSupport(options: FormatQueryOptions = {}): FormatQueryOptions {
  if (options.ruleProcessor) return options

  const format = (options.format ?? 'sql') as ExportFormat
  const ruleProcessor = RULE_PROCESSORS[format]
  if (!ruleProcessor) {
    throw new Error(
      `[filters] No date/time rule processor for format "${format}". ` +
        `Supported: ${SUPPORTED_DATETIME_FORMATS.join(', ')}. ` +
        `Pass an explicit \`ruleProcessor\` to override.`,
    )
  }

  return { ...options, ruleProcessor }
}
