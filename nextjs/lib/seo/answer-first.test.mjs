import test from "node:test";
import assert from "node:assert/strict";
import { buyerPages } from "./buyer-pages.ts";
import { comparisonPages } from "./comparison-pages.ts";
import { hubPages } from "./hubs.ts";

const words = (s) => s.trim().split(/\s+/).length;

test("every landing page opens with a 40 to 60 word answer", () => {
  for (const page of [...buyerPages, ...comparisonPages, ...hubPages]) {
    const n = words(page.answer);
    assert.ok(n >= 40 && n <= 60, `${page.path}: answer is ${n} words`);
  }
});
