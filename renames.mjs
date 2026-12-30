// Rename table, Vietnamese → English (files, folders, skills, commands, labels, codes). One source for two jobs:
//   - renaming within the template repo itself (once);
//   - update.mjs moving projects created from an old version to the new names (rename files, fix mentions of old names).
// Paths here are paths in the PROJECT (after init), not in the template.

/** [old, new]. A trailing "/" is a folder: every file inside moves along. Specific files come before their folder. */
export const PATH_RENAMES = [
  ["docs/06-quy-chuan-code.md", "docs/06-coding-standards.md"],
  ["docs/09-loi-thuong-gap.md", "docs/09-known-issues.md"],
  ["docs/10-nhat-ky-yeu-cau.md", "docs/10-requirements-log.md"],
  ["docs/11-quy-trinh-git.md", "docs/11-git-workflow.md"],
  ["docs/12-quy-chuan-kiem-thu.md", "docs/12-testing-standards.md"],
  ["docs/13-quy-chuan-bao-mat.md", "docs/13-security-standards.md"],
  ["docs/14-quy-tac-nghiep-vu.md", "docs/14-business-rules.md"],
  ["docs/15-so-do-thiet-ke.md", "docs/15-design-diagrams.md"],
  ["docs/16-so-thich.md", "docs/16-preferences.md"],
  ["docs/17-lam-viec-nhom.md", "docs/17-teamwork.md"],
  ["docs/quyet-dinh/0000-mau.md", "docs/decisions/0000-template.md"],
  ["docs/dac-ta/", "docs/specs/"],
  ["docs/quyet-dinh/", "docs/decisions/"],
  ["docs/thiet-ke/trinh-bay/", "docs/design/presentation/"],
  ["docs/thiet-ke/", "docs/design/"],
  ["docs/stack/bao-mat.md", "docs/stack/security.md"],
  ["docs/stack/kiem-thu.md", "docs/stack/testing.md"],
  ["docs/stack/kien-truc.md", "docs/stack/architecture.md"],
  ["docs/stack/loi-thuong-gap.md", "docs/stack/known-issues.md"],
  ["docs/stack/trien-khai.md", "docs/stack/deployment.md"],
  ["docs/stack/quy-chuan-api.md", "docs/stack/api-standards.md"],
  ["docs/stack/quy-chuan-csharp.md", "docs/stack/csharp-standards.md"],
  ["docs/stack/quy-chuan-database.md", "docs/stack/database-standards.md"],
  ["docs/stack/quy-chuan-frontend.md", "docs/stack/frontend-standards.md"],
  ["docs/stack/quy-chuan-hieu-nang.md", "docs/stack/performance-standards.md"],
  ["docs/stack/quy-chuan-rust.md", "docs/stack/rust-standards.md"],
  ["docs/stack/quy-chuan-seo.md", "docs/stack/seo-standards.md"],
  ["docs/stack/quy-chuan-typescript.md", "docs/stack/typescript-standards.md"],
  [".claude/rules/kiem-thu.md", ".claude/rules/testing.md"],
  [".claude/rules/giao-dien.md", ".claude/rules/ui.md"],
  [".claude/skills/dac-ta/", ".claude/skills/spec/"],
  [".claude/skills/hoan-tat/", ".claude/skills/finish/"],
  [".claude/skills/so-do/", ".claude/skills/diagram/"],
  [".claude/skills/thiet-ke-test/", ".claude/skills/test-design/"],
  ["scripts/bao-ve-nhanh.mjs", "scripts/protect-branches.mjs"],
  ["scripts/phat-hien-nhom.mjs", "scripts/detect-team.mjs"],
  [".github/workflows/nhom.yml", ".github/workflows/team.yml"],
];

/** Codes in code and docs: YC-012 → REQ-012 (request), NV-012 → BR-012 (business rule). ADR stays. */
const CODE_RENAMES = [
  [/\bYC-/g, "REQ-"],
  [/\bNV-/g, "BR-"],
  [/\bYC\b/g, "REQ"],
  [/\bNV\b/g, "BR"],
];

/** Numbered codes, safe for the project's files (a standalone "NV" in user code is left alone). */
const CODE_WITH_NUMBER = [
  [/\bYC-(\d{3,})/g, "REQ-$1"],
  [/\bNV-(\d{3,})/g, "BR-$1"],
];

/** Short names (skills, commands, flags, labels, config keys…) replaced in the contents of template files. */
const NAME_RENAMES = [
  ["thiet-ke-test", "test-design"],
  ["bao-ve-main-staging", "protect-main-staging"],
  ["bao-ve-nhanh", "protect-branches"],
  ["phat-hien-nhom", "detect-team"],
  ["nhom.yml", "team.yml"],
  ["ai-dang-lam", "who"],
  ["nhan-lai", "take-over"],
  ["--xem", "--dry-run"],
  ["lamNhom", "team"],
  ["che-do-nhom", "team-mode"],
  ["cho-duyet", "pending-approval"],
  ["da-duyet", "approved"],
  ["bao-loi.yml", "bug-report.yml"],
  ["de-xuat.yml", "feature-request.yml"],
  ["{{TEN_DU_AN}}", "{{PROJECT_NAME}}"],
  ["{{CHU_SO_HUU}}", "{{OWNER}}"],
];

/**
 * Old file names (without the folder) change too: docs often use relative links like ./10-nhat-ky-yeu-cau.md. Folder
 * names are listed separately: `dac-ta` is the specs folder in docs/ but the spec skill in .claude/skills/.
 */
function pathTextRenames() {
  const pairs = [];
  for (const [from, to] of PATH_RENAMES) {
    pairs.push([from, to]);
    if (from.endsWith("/")) continue;
    const fromName = from.split("/").at(-1);
    const toName = to.split("/").at(-1);
    if (fromName !== toName) pairs.push([fromName, toName]);
  }
  pairs.push(
    ["skills/dac-ta", "skills/spec"],
    ["skills/hoan-tat", "skills/finish"],
    ["skills/so-do", "skills/diagram"],
    ["dac-ta/", "specs/"],
    ["quyet-dinh/", "decisions/"],
    ["trinh-bay/", "presentation/"],
    ["thiet-ke/", "design/"],
    // What is left stands alone: a skill name (`dac-ta`) or a folder name without "/".
    ["dac-ta", "spec"],
    ["hoan-tat", "finish"],
    ["so-do", "diagram"],
    ["quyet-dinh", "decisions"],
    ["trinh-bay", "presentation"],
    ["thiet-ke", "design"],
  );
  return pairs;
}

/** Longest first: "09-loi-thuong-gap" must be replaced before "loi-thuong-gap", "thiet-ke-test" before "thiet-ke". */
const byLength = (pairs) => [...pairs].sort((first, second) => second[0].length - first[0].length);

const FULL_TEXT = byLength([...pathTextRenames(), ...NAME_RENAMES]);
/** The project's own files only get full paths (with "/"): a short name like "bao-mat" may be an app route. */
const SAFE_TEXT = byLength(PATH_RENAMES.filter(([from]) => from.includes("/")));

function replaceAll(text, pairs, patterns) {
  let result = text;
  for (const [from, to] of pairs) result = result.split(from).join(to);
  for (const [pattern, to] of patterns) result = result.replace(pattern, to);
  return result;
}

/** Contents of template files: replaces every old name and code. */
export function renameTemplateText(text) {
  return replaceAll(text, FULL_TEXT, CODE_RENAMES);
}

/** Contents of the project's own files: only full paths and numbered codes. */
export function renameProjectText(text) {
  return replaceAll(text, SAFE_TEXT, CODE_WITH_NUMBER);
}

/**
 * Statuses in the project's tables (read by scripts: check-docs, the post-compaction hook, detect-team). Only status
 * cells change: the last cell of rows in docs/10 and docs/14, any cell in the ADR table (its words are distinctive).
 */
const STATUS_TABLES = {
  "docs/10-requirements-log.md": {
    lastCell: true,
    pairs: [
      ["đang làm", "in progress"],
      ["xong", "done"],
      ["hoãn", "deferred"],
      ["hủy", "cancelled"],
    ],
  },
  "docs/14-business-rules.md": {
    lastCell: true,
    pairs: [
      ["hiệu lực", "active"],
      ["thay bởi", "replaced by"],
      ["bỏ", "dropped"],
    ],
  },
  "docs/decisions/README.md": {
    lastCell: false,
    pairs: [
      ["đề xuất", "proposed"],
      ["chấp nhận", "accepted"],
      ["bị thay bởi", "superseded by"],
    ],
  },
};

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Replaces Vietnamese statuses in the tables of `file` (project path, new name). Other files stay as they are. */
export function renameStatuses(file, text) {
  const table = STATUS_TABLES[file];
  if (!table) return text;
  const words = byLength(table.pairs);
  const alternatives = words.map(([from]) => escapeRegExp(from)).join("|");
  const english = new Map(words);
  // A cell that starts with a status, followed by the end of the cell, a space, "(" or a code (replaced by BR-…).
  if (table.lastCell) {
    const lastCell = new RegExp(`(\\|\\s*)(${alternatives})(?=[\\s(|]|$)([^|\\n]*\\|\\s*)$`, "gm");
    return text.replace(lastCell, (match, before, status, rest) => `${before}${english.get(status)}${rest}`);
  }
  const anyCell = new RegExp(`(\\|\\s*)(${alternatives})(?=\\s|\\||$)`, "gm");
  return text.replace(anyCell, (match, before, status) => `${before}${english.get(status)}`);
}

/** New path of a project file; unchanged if not in the table. Codes in the file name change too (YC-001-x.md). */
export function renamePath(file) {
  let result = file;
  for (const [from, to] of PATH_RENAMES) {
    if (from.endsWith("/") ? result.startsWith(from) : result === from) {
      result = to + result.slice(from.length);
    }
  }
  return replaceAll(result, [], CODE_WITH_NUMBER);
}
