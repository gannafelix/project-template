// Tests renames.mjs and the renaming step in update.mjs. Run: node --test tools/*.test.mjs
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { renamePath, renameProjectText, renameStatuses, renameTemplateText } from "../renames.mjs";
import { mergeRegister, migrateNames } from "../update.mjs";

// Old names are joined from two halves: the rename table must not rewrite its own test data when run on this repo.
const OLD = {
  log: "docs/10-nhat-ky-" + "yeu-cau.md",
  rules: "docs/14-quy-tac-" + "nghiep-vu.md",
  specDir: "docs/dac-" + "ta/",
  skill: ".claude/skills/dac-" + "ta/SKILL.md",
  security: "docs/stack/bao-" + "mat.md",
  req: "Y" + "C-",
  rule: "N" + "V-",
};

test("renamePath: files, folders (including user files inside) and codes in file names", () => {
  assert.equal(renamePath(OLD.log), "docs/10-requirements-log.md");
  assert.equal(renamePath(OLD.skill), ".claude/skills/spec/SKILL.md");
  assert.equal(renamePath(`${OLD.specDir}${OLD.req}007-dang-nhap.md`), "docs/specs/REQ-007-dang-nhap.md");
  assert.equal(renamePath(OLD.security), "docs/stack/security.md");
  assert.equal(renamePath("src/main.rs"), "src/main.rs");
});

test("renameTemplateText: the specs folder becomes specs, the skill of the same name becomes spec", () => {
  const text = `Dùng skill \`dac-${""}ta\`, ghi vào ${OLD.specDir}${OLD.req}<số>-x.md, quy tắc ${OLD.rule}001.`;
  assert.equal(renameTemplateText(text), "Dùng skill `spec`, ghi vào docs/specs/REQ-<số>-x.md, quy tắc BR-001.");
});

test("renameTemplateText: a long name is replaced before a short name inside it", () => {
  assert.equal(renameTemplateText("skill thiet-ke-" + "test"), "skill test-design");
  assert.equal(renameTemplateText("09-loi-thuong-" + "gap.md"), "09-known-issues.md");
});

test("renameProjectText: project files only get full paths and numbered codes", () => {
  const code = `// ${OLD.rule}012: xem ${OLD.rules}\nconst route = "/bao-${""}mat"; // N${""}V đứng riêng giữ nguyên`;
  assert.equal(
    renameProjectText(code),
    `// BR-012: xem docs/14-business-rules.md\nconst route = "/bao-${""}mat"; // N${""}V đứng riêng giữ nguyên`,
  );
});

test("renameStatuses: only the last status cell in docs/10 and docs/14; ADR cells; other files unchanged", () => {
  const log = ["| REQ-001 | x | Hủy đơn khi xong việc | | | đang làm |", "| REQ-002 | x | y | | | hủy (đổi ý) |"].join(
    "\n",
  );
  assert.equal(
    renameStatuses("docs/10-requirements-log.md", log),
    ["| REQ-001 | x | Hủy đơn khi xong việc | | | in progress |", "| REQ-002 | x | y | | | cancelled (đổi ý) |"].join(
      "\n",
    ),
  );
  assert.equal(
    renameStatuses("docs/14-business-rules.md", "| BR-001 | a | b | c | d | thay bởi BR-002 |"),
    "| BR-001 | a | b | c | d | replaced by BR-002 |",
  );
  assert.equal(
    renameStatuses("docs/decisions/README.md", "| ADR-0001 | Dùng Postgres | chấp nhận | 2026-12-01 |"),
    "| ADR-0001 | Dùng Postgres | accepted | 2026-12-01 |",
  );
  assert.equal(renameStatuses("src/a.md", "| x | đang làm |"), "| x | đang làm |");
});

test("mergeRegister: takes the template's new text and table header, keeps the project's rows in order", () => {
  const mine = [
    "# Nhật ký",
    "",
    "| Mã | Trạng thái |",
    "| --- | --- |",
    "| REQ-002 | done |",
    "| REQ-001 | done |",
  ].join("\n");
  const next = "# Requirements log\n\nIntro.\n\n| Code | Status |\n| ---- | ------ |\n";
  assert.equal(
    mergeRegister(mine, next),
    "# Requirements log\n\nIntro.\n\n| Code | Status |\n| ---- | ------ |\n| REQ-002 | done |\n| REQ-001 | done |\n",
  );
  assert.equal(mergeRegister("# No rows\n", next), next);
});

test("migrateNames: renames in the project (git mv) and the old template; does nothing if the template already has new names", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "renames-"));
  const write = (root, file, text) => {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), text);
  };
  try {
    const baseOut = path.join(dir, "base");
    const project = path.join(dir, "project");
    write(baseOut, OLD.log, `| ${OLD.req}001 |\n`);
    write(project, OLD.log, `| ${OLD.req}001 |\n`);
    write(project, "src/a.rs", `// ${OLD.rule}003\n`);
    const git = (...args) => execFileSync("git", args, { cwd: project, encoding: "utf8", stdio: "pipe" });
    git("init", "--quiet");
    git("add", ".");
    const meta = { ownFiles: [OLD.rules] };

    const result = migrateNames({ project, baseOut, meta });

    assert.deepEqual(result.moved, [`${OLD.log} → docs/10-requirements-log.md`]);
    assert.equal(readFileSync(path.join(project, "docs/10-requirements-log.md"), "utf8"), "| REQ-001 |\n");
    assert.equal(readFileSync(path.join(baseOut, "docs/10-requirements-log.md"), "utf8"), "| REQ-001 |\n");
    assert.equal(readFileSync(path.join(project, "src/a.rs"), "utf8"), "// BR-003\n");
    assert.deepEqual(meta.ownFiles, ["docs/14-business-rules.md"]);
    assert.deepEqual(migrateNames({ project, baseOut, meta: {} }), { moved: [], edited: [] });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
