// Reads the project owner's rules from docs/16-preferences.md so the session-start hook can put them in the agent's
// context. Why: CLAUDE.md and AGENTS.md are always loaded but docs/16 is not, so rules that live only there (or only in
// one machine's agent memory) get forgotten, especially after the conversation is compacted.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { ROOT } from "./stack.mjs";

const OWNER_RULES_FILE = path.join(ROOT, "docs", "16-preferences.md");
/** Instructions about the file itself. Projects created from the Vietnamese template may still have the old heading. */
const NOT_RULES = new Set(["How to use", "Cách dùng"]);

/** Rule lines with their group (`## UI`…), skipping "How to use" and unfilled example lines (`<example: …>`). */
export function ownerRules(text) {
  const rules = [];
  let section;
  for (const line of text.split(/\r?\n/)) {
    const heading = /^##\s+(.+)$/.exec(line);
    if (heading) {
      section = heading[1].trim();
      continue;
    }
    if (!section || NOT_RULES.has(section) || !line.startsWith("- ") || line.startsWith("- <")) continue;
    rules.push(`[${section}] ${line.slice(2).trim()}`);
  }
  return rules;
}

export function readOwnerRules() {
  return existsSync(OWNER_RULES_FILE) ? ownerRules(readFileSync(OWNER_RULES_FILE, "utf8")) : [];
}
