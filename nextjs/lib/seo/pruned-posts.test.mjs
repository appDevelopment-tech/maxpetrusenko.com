import test from "node:test";
import assert from "node:assert/strict";

import { prunedDecision, isPrunedPath } from "./pruned-posts.ts";
import { PRUNED_POSTS as data } from "./pruned-posts-data.ts";

test("gone and redirect lists do not overlap", () => {
  for (const p of data.gone) assert.ok(!(p in data.redirects), p);
});

test("every redirect target is a live path, never a pruned one (no chains, no loops)", () => {
  for (const [from, to] of Object.entries(data.redirects)) {
    assert.ok(to.startsWith("/blog/"), `${from} -> ${to}`);
    assert.notEqual(from, to);
    assert.equal(isPrunedPath(to), false, `${from} redirects to pruned ${to}`);
  }
});

test("pruned paths are blog posts only and lowercase", () => {
  for (const p of [...data.gone, ...Object.keys(data.redirects)]) {
    assert.match(p, /^\/blog\/[a-z0-9-]+$/);
    assert.ok(!p.includes("/tag/"));
  }
});

test("decisions: 410, 301 target, trailing slash, unknown path", () => {
  const g = data.gone[0];
  assert.deepEqual(prunedDecision(g), { type: "gone" });
  assert.deepEqual(prunedDecision(g + "/"), { type: "gone" });
  const [from, to] = Object.entries(data.redirects)[0];
  assert.deepEqual(prunedDecision(from), { type: "redirect", to });
  assert.equal(prunedDecision("/blog/claude-code-migration"), null);
  assert.equal(prunedDecision("/"), null);
});

test("pages that earn clicks are never in the prune list", () => {
  for (const keep of [
    "/blog/openclaw-microsoft-teams-plugin-setup-and-troubleshooting",
    "/blog/openclaw-custom-skills-with-skill-md-examples",
    "/blog/claude-code-migration",
    "/blog/rrf-vs-weighted-fusion-for-hybrid-ranking",
    "/blog/codex-prompt-design",
  ]) {
    assert.equal(isPrunedPath(keep), false, keep);
  }
});
