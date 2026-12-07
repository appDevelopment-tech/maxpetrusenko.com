import test from "node:test";
import assert from "node:assert/strict";
import {
  checkFlagGatedPages, checkNoDashes, checkEnvFiles, checkMindfoldAsk, checkSubjects, checkTestsWithChange, checkCanonicalHelper, checkNoHiddenText, checkTodoDated,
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
  assert.equal(checkNoHiddenText([{ file: "p", text: "<div style={{ display: \"none\" }}>kw</div>" }]).length, 1);
});
test("todo has a dated entry", () => {
  assert.equal(checkTodoDated("- [x] done 2026-11-02").length, 0);
  assert.equal(checkTodoDated("- [ ] undated").length, 1);
});
