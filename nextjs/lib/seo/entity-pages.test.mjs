import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

import { entityPages } from "./entity-pages.ts";
import { serializeArmMap, buildArmMap } from "./seo-flags.ts";

const config = JSON.parse(fs.readFileSync(new URL("../../seo-flags.json", import.meta.url), "utf8"));
const words = (s) => s.trim().split(/\s+/).length;

test("h020 is a site-scope flag, serialized as s", () => {
  assert.equal(config.flags.seo_h020.scope, "site");
  assert.match(serializeArmMap(buildArmMap(config, "/facts")), /h020=s/);
});

test("three pages, unique slugs, brand name consistent", () => {
  assert.deepEqual(entityPages.map((p) => p.slug).sort(), ["facts", "founder", "help"]);
  for (const p of entityPages) {
    assert.ok(p.answer.includes("Max Petrusenko"), `answer ${p.slug}`);
    assert.ok(p.faq.length >= 2);
  }
});

test("length budgets, copy hygiene, no studio or unverified claims", () => {
  for (const p of entityPages) {
    assert.ok(p.title.length <= 43 || p.title.length <= 60, `${p.slug} title`);
    assert.ok(p.description.length <= 160, `${p.slug} description ${p.description.length}`);
    const n = words(p.answer);
    assert.ok(n >= 40 && n <= 60, `${p.slug} answer words ${n}`);
    const blob = JSON.stringify(p);
    assert.ok(!/[–—]/.test(blob), `${p.slug} has dash glyph`);
    assert.ok(!/ubud|bali|studio|tantra|\bstars?\b|testimonial|rating|\$\d/i.test(blob), `${p.slug} unverified claim`);
  }
});
