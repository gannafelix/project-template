// Drizzle schema: every change goes through a migration (pnpm db:generate, read the SQL file, then pnpm db:migrate).
// Example table to show the conventions: uuid id, timestamps with time zone, money as integer, status as a union
// literal. Delete once there are real tables.
import { sql } from "drizzle-orm";
import { check, index, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const ITEM_STATUSES = ["draft", "published", "archived"] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

export const items = pgTable(
  "items",
  {
    id: uuid().primaryKey().defaultRandom(),
    title: text().notNull(),
    status: text().$type<ItemStatus>().notNull().default("draft"),
    /** Price in VND, integer. */
    price: integer().notNull().default(0),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("items_status_created_at_idx").on(table.status, table.createdAt),
    check("items_price_non_negative", sql`${table.price} >= 0`),
  ],
);

export type Item = typeof items.$inferSelect;
