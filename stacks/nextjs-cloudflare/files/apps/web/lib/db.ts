import { env } from "cloudflare:workers";
import { createDb, type Db } from "@app/db";
import { cache } from "react";

/** One client per request from Hyperdrive (which holds the real pool); cache() makes the whole request share it. */
export const getDb = cache((): Db => createDb(env.HYPERDRIVE.connectionString));
