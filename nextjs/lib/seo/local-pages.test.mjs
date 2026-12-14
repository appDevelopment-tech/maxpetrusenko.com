import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

import { localPages } from "./local-pages.ts";
import { serializeArmMap, buildArmMap } from "./seo-flags.ts";

const config = JSON.parse(fs.readFileSync(new URL("../../seo-flags.json", import.meta.url), "utf8"));
const words = (s) => s.trim().split(/\s+/).length;

test("h010 is a site-scope flag, serialized as s", () => {
  assert.equal(config.flags.seo_h010.scope, "site");
  assert.match(serializeArmMap(buildArmMap(config, "/n8n-developer-miami")), /h010=s/);
});

test("slugs unique, keyword in slug, title, H1, and answer", () => {
  assert.equal(new Set(localPages.map((p) => p.slug)).size, localPages.length);
  for (const p of localPages) {
    const kw = p.keyword.toLowerCase();
    assert.equal(p.slug, kw.replace(/\s+/g, "-"), p.slug);
    const service = kw.replace(/ miami$/, "");
    assert.ok(p.title.toLowerCase().includes(service) && p.title.includes("Miami"), `title ${p.slug}`);
    assert.ok(p.h1.toLowerCase().includes(service) && p.h1.includes("Miami"), `h1 ${p.slug}`);
    assert.ok(p.answer.toLowerCase().includes(`${service} in miami`), `answer ${p.slug}`);
  }
});

test("length budgets, copy hygiene, no address or rating claims", () => {
  for (const p of localPages) {
    assert.ok(p.title.length <= 43, `${p.slug} title ${p.title.length}`);
    assert.ok(p.description.length <= 160, `${p.slug} description ${p.description.length}`);
    const n = words(p.answer);
    assert.ok(n >= 40 && n <= 60, `${p.slug} answer words ${n}`);
    assert.ok(p.faq.length >= 3);
    const blob = JSON.stringify(p);
    assert.ok(!/[–—]/.test(blob), `${p.slug} has dash glyph`);
    assert.ok(!/ubud|bali|\bstars?\b|testimonial|rating|\$\d/i.test(blob), `${p.slug} unverified claim`);
  }
});
