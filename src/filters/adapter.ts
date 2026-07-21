/**
 * Date-library adapter isolation. The extension builds on the official
 * `@react-querybuilder/datetime` **Day.js** adapter.
 *
 * Why Day.js (not `/jsdate`): the jsdate adapter serializes date-only values via
 * `Date#toISOString()` (UTC) while computing `startOf`/`endOf`/`add` in local
 * time, which shifts date-only boundaries by a day in some timezones. The Day.js
 * adapter formats date-only values with `dayjs(d).format('YYYY-MM-DD')` (local,
 * consistent), so materialized bounds are stable across timezones — proven in
 * `adapter-tz.test.ts` under UTC, America/Los_Angeles, and Asia/Kolkata.
 *
 * Swapping the adapter (e.g. to Luxon) is a change to this one module.
 */
import { rqbDateTimeLibraryAPI } from '@react-querybuilder/datetime/dayjs'
import type { ExportFormat, RuleProcessor } from 'react-querybuilder'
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
} from '@react-querybuilder/datetime/dayjs'
import { datetimeRuleProcessorJsonLogic } from '@react-querybuilder/datetime'

/** The Day.js {@link RQBDateTimeLibraryAPI}, for `QueryBuilderDateTime dateTimeAPI`. */
export const dateTimeAPI = rqbDateTimeLibraryAPI

/** Map of export format → the matching Day.js-bound datetime rule processor. */
export const DATETIME_RULE_PROCESSORS: Partial<Record<ExportFormat, RuleProcessor>> = {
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
}
