import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

config({ path: "../../.env" });

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
  // Must match createDb (src/index.ts): if they differ, the migration creates column createdAt while queries look for
  // created_at.
  casing: "snake_case",
  // Ask before operations that may lose data; generated migrations must be reviewed before running
  // (docs/stack/database-standards.md).
  strict: true,
  verbose: true,
});
