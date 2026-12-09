import test from "node:test";
import assert from "node:assert/strict";
import {
  checkFlagGatedPages, checkNoDashes, checkEnvFiles, checkMindfoldAsk, checkSubjects, checkTestsWithChange, checkCanonicalHelper, checkNoHiddenText, checkTodoDated, checkTodoAdded, checkMindfoldTouched, stripComments,
} from "./check-repo-rules.mjs";

test("flag-gated page must call notFound", () => {
  assert.equal(checkFlagGatedPages([{ file: "a/page.tsx", text: "if (!isSiteFlagOn(F)) notFound();" }]).length, 0);
  assert.equal(checkFlagGatedPages([{ file: "a/page.tsx", text: "if (!isSiteFlagOn(F)) return null;" }]).length, 1);
});
test("page copy rejects em and en dashes", () => {
  assert.equal(checkNoDashes([{ file: "x", text: "plain - hyphen ok" }]).length, 0);
  assert.equal(checkNoDashes([{ file: "x", text: "bad — dash" }]).length, 1);
  assert.equal(checkNoDashes([{ file: "x", text: "bad – dash" }]).length, 1);
});
test("env files", () => {
  assert.equal(checkEnvFiles([".env.local.example", "a.ts"], ".env\n").length, 0);
  assert.equal(checkEnvFiles(["nextjs/.env.local"], ".env\n").length, 1);
  assert.equal(checkEnvFiles([], "node_modules/\n").length, 1);
});
test("mindfold needs confirmation", () => {
  const ok = { permissions: { ask: ["Edit(mindfold/**)", "Write(mindfold/**)", "MultiEdit(mindfold/**)"] } };
  assert.equal(checkMindfoldAsk(ok).length, 0);
  assert.equal(checkMindfoldAsk({ permissions: { allow: [] } }).length, 3);
});
test("conventional commit subjects", () => {
  assert.equal(checkSubjects(["feat(seo): add hub", "fix: typo", "Merge branch x"]).length, 0);
  assert.equal(checkSubjects(["Updated stuff"]).length, 1);
});
test("tests change with lib code", () => {
  assert.equal(checkTestsWithChange(["nextjs/lib/seo/a.ts", "nextjs/lib/seo/a.test.mjs"]).length, 0);
  assert.equal(checkTestsWithChange(["nextjs/app/page.tsx"]).length, 0);
  assert.equal(checkTestsWithChange(["nextjs/lib/seo/a.ts"]).length, 1);
});
test("canonical built with the helper", () => {
  assert.equal(checkCanonicalHelper([{ file: "p", text: 'canonical: absoluteUrl("/x"),' }]).length, 0);
  assert.equal(checkCanonicalHelper([{ file: "p", text: 'canonical: "https://x.test/",' }]).length, 1);
});
test("no inline hidden text", () => {
  assert.equal(checkNoHiddenText([{ file: "p", text: "<div className=\"a\">x</div>" }]).length, 0);
  assert.equal(checkNoHiddenText([{ file: "p", text: "<div style={{ display: \"none\" }}>kw</div>" }]).length, 0);
});
test("todo has a dated entry", () => {
  assert.equal(checkTodoDated("- [x] done 2026-11-02").length, 0);
  assert.equal(checkTodoDated("- [ ] undated").length, 1);
});
test("comments do not satisfy or trip rules", () => {
  assert.equal(checkFlagGatedPages([{ file: "a", text: "// notFound();\nif (!isSiteFlagOn(F)) return null;" }]).length, 1);
  assert.equal(checkNoDashes([{ file: "x", text: "// a \u2014 note\nconst a = 1;" }]).length, 0);
  assert.equal(checkCanonicalHelper([{ file: "l", text: "/* canonical: \"x\" */" }]).length, 0);
  assert.equal(stripComments("a /* b */ c"), "a  c");
});
test("hidden file input and modal are not flagged; hidden prose block is", () => {
  const input = '<input type="file" style={{ display: "none" }} />';
  const modal = '<div style={{ display: "none" }}><Dialog /></div>';
  const stuffed = `<div style={{ display: "none" }}>${"keyword ".repeat(20)}</div>`;
  assert.equal(checkNoHiddenText([{ file: "nextjs/app/a/page.tsx", text: input + modal }]).length, 0);
  assert.equal(checkNoHiddenText([{ file: "nextjs/app/a/page.tsx", text: stuffed }]).length, 1);
});
test("refactor opts out of tests-with-change with a trailer; type files are exempt", () => {
  assert.equal(checkTestsWithChange(["nextjs/lib/seo/a.ts"], ["refactor: x\n\nNo-test: rename only"]).length, 0);
  assert.equal(checkTestsWithChange(["nextjs/lib/seo/a.ts"], ["refactor: x"]).length, 1);
  assert.equal(checkTestsWithChange(["nextjs/lib/types.d.ts"], []).length, 0);
});
test("added TODO checkboxes need a date", () => {
  assert.equal(checkTodoAdded(["- [ ] ship hub 2026-12-01"]).length, 0);
  assert.equal(checkTodoAdded(["- [ ] ship hub"]).length, 1);
  assert.equal(checkTodoAdded(["plain note"]).length, 0);
});
test("mindfold changes need a trailer", () => {
  assert.equal(checkMindfoldTouched(["nextjs/app/a.tsx"], []).length, 0);
  assert.equal(checkMindfoldTouched(["mindfold/x.html"], ["feat: y"]).length, 1);
  assert.equal(checkMindfoldTouched(["mindfold/x.html"], ["feat: y\n\nMindfold-OK: Max asked"]).length, 0);
});
test("stripComments is string-aware and handles trailing comments", () => {
  assert.equal(stripComments("const a = 1; // note").trim(), "const a = 1;");
  assert.equal(stripComments('const g = "src/**/*.ts"; const h = "a/*"; x();'), 'const g = "src/**/*.ts"; const h = "a/*"; x();');
  assert.equal(stripComments('const u = "https://x.test/a"; // c').trim(), 'const u = "https://x.test/a";');
  assert.equal(stripComments("a /* b */ c"), "a  c");
  // a bare apostrophe in JSX text opens a "string" that ends at the newline, so the next line is still scanned
  assert.equal(stripComments("You'll see\n// gone\nnext").trim(), "You'll see\n\nnext");
});
test("trailing comments no longer satisfy or trip rules", () => {
  assert.equal(checkFlagGatedPages([{ file: "a", text: "if (!isSiteFlagOn(F)) return null; // notFound()" }]).length, 1);
  assert.equal(checkNoDashes([{ file: "x", text: 'const x = "ok"; // \u2014 note' }]).length, 0);
  assert.equal(checkNoDashes([{ file: "x", text: 'const x = "bad \u2014 dash"; // fine' }]).length, 1);
  assert.equal(checkCanonicalHelper([{ file: "l", text: 'const g = "a/*"; canonical: "https://x.test/"; const h = "*/";' }]).length, 1);
});
