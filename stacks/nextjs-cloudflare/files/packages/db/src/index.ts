import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema.ts";

export * from "./schema.ts";
export { schema };

/** Connection limit of one client; Hyperdrive holds the real pool behind it. */
const MAX_CONNECTIONS = 5;

/**
 * Creates a client for ONE request. On Workers, connectionString comes from the Hyperdrive binding (Hyperdrive already
 * holds the real connection pool), so do not create a global pool (docs/stack/architecture.md).
 */
export function createDb(connectionString: string) {
  const client = postgres(connectionString, { max: MAX_CONNECTIONS, fetch_types: false, prepare: true });
  return drizzle(client, { schema, casing: "snake_case" });
}

export type Db = ReturnType<typeof createDb>;
/** Db or an open transaction: write functions take this type so they can run inside a transaction. */
export type DbExecutor = Db | Parameters<Parameters<Db["transaction"]>[0]>[0];
