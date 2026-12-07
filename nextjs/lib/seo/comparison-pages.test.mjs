import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

import { comparisonPages, COMPARISON_QUERY_REGEX } from "./comparison-pages.ts";
import { serializeArmMap, buildArmMap } from "./seo-flags.ts";

const config = JSON.parse(fs.readFileSync(new URL("../../seo-flags.json", import.meta.url), "utf8"));
const words = (s) => s.trim().split(/\s+/).length;

test("h008 is a site-scope flag, serialized as s", () => {
  assert.equal(config.flags.seo_h008.scope, "site");
  assert.match(serializeArmMap(buildArmMap(config, "/n8n-vs-zapier")), /h008=s/);
});

test("slugs unique, keyword in slug-ish form, title, H1, and answer", () => {
  const slugs = new Set(comparisonPages.map((p) => p.slug));
  assert.equal(slugs.size, comparisonPages.length);
  for (const p of comparisonPages) {
    const kw = p.keyword.toLowerCase();
    assert.equal(p.slug, kw.replace(/\s+/g, "-"), p.slug);
    assert.ok(p.title.toLowerCase().includes(kw), `title ${p.slug}`);
    assert.ok(p.h1.toLowerCase().includes(kw), `h1 ${p.slug}`);
    assert.ok(p.answer.toLowerCase().includes(kw), `answer ${p.slug}`);
  }
});

test("length budgets, table shape, and copy hygiene", () => {
  for (const p of comparisonPages) {
    assert.ok(p.title.length <= 43, `${p.slug} title ${p.title.length}`);
    assert.ok(p.description.length <= 160, `${p.slug} description ${p.description.length}`);
    const n = words(p.answer);
    assert.ok(n >= 40 && n <= 60, `${p.slug} answer words ${n}`);
    for (const row of p.table.rows) assert.equal(row.length, p.table.headers.length, p.slug);
    assert.ok(p.faq.length >= 3 && p.choose.length === 2);
    assert.ok(!/[–—]/.test(JSON.stringify(p)), `${p.slug} has dash glyph`);
  }
});

test("comparison-intent regex matches the target queries", () => {
  const re = new RegExp(COMPARISON_QUERY_REGEX, "i");
  for (const q of ["n8n vs zapier", "zapier alternatives", "alternative to zapier", "make versus n8n"]) assert.ok(re.test(q), q);
  assert.ok(!re.test("hire n8n developer"));
});
