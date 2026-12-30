// PURE business logic (Functional Core): no DB, no network, no env, no new Date() inside.
// One group of rules per module, with its test next to it. Apps and packages/db call in here; core does not call out.
export * from "./brand.ts";
export * from "./money.ts";
