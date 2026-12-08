import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { checkAgentText } from "./check-agent-text.mjs";

function repo(files) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "cat-"));
  execFileSync("git", ["init", "-q"], { cwd: d });
  for (const [f, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
    fs.writeFileSync(path.join(d, f), text);
  }
  return d;
}
const run = (files) => {
  const d = repo(files);
  try { return checkAgentText(d).errors; } finally { fs.rmSync(d, { recursive: true, force: true }); }
};

test("clean skill passes, including CRLF frontmatter and an untracked file", () => {
  const skill = "---\r\nname: demo\r\ndescription: x\r\n---\r\nbody\r\n";
  assert.deepEqual(run({ ".codex/skills/demo/SKILL.md": skill }), []);
});
test("claude-mem log is rejected", () => {
  assert.equal(run({ "CLAUDE.md": "<claude-mem-context>\nx\n</claude-mem-context>" }).length, 1);
});
test("absolute machine path is rejected", () => {
  assert.equal(run({ "agents.md": "see /Users/someone/x.md" }).length, 1);
});
test("skill name must equal directory", () => {
  assert.equal(run({ ".codex/skills/demo/SKILL.md": "---\nname: other\ndescription: x\n---\n" }).length, 1);
});
test("skill naming a missing path is rejected", () => {
  assert.equal(run({ ".codex/skills/demo/SKILL.md": "---\nname: demo\ndescription: x\n---\nSee `nextjs/nope.ts`.\n" }).length, 1);
});
test("lone @handle line is not an import; a missing file import is", () => {
  assert.deepEqual(run({ "CLAUDE.md": "@maxpetrusenko\n" }), []);
  assert.equal(run({ "CLAUDE.md": "@AGENTS.md\n" }).length, 1);
  assert.deepEqual(run({ "CLAUDE.md": "@AGENTS.md\n", "AGENTS.md": "# x\n" }), []);
});
test("the allow-listed skill-router may name an outside path; any other skill may not", () => {
  const body = "---\nname: skill-router\ndescription: x\n---\nIndex: /Users/someone/skills/index.md\n";
  assert.deepEqual(run({ ".codex/skills/skill-router/SKILL.md": body }), []);
  assert.equal(run({ ".codex/skills/other/SKILL.md": body.replace("skill-router", "other") }).length, 1);
});
