import test from "node:test";
import assert from "node:assert/strict";
import {
  checkFlagGatedPages, checkNoDashes, checkEnvFiles, checkMindfoldAsk, checkSubjects, checkTestsWithChange,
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
