import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

import { hubPages, hubLinks } from "./hubs.ts";
import { serializeArmMap, buildArmMap } from "./seo-flags.ts";

const config = JSON.parse(fs.readFileSync(new URL("../../seo-flags.json", import.meta.url), "utf8"));
const words = (s) => s.trim().split(/\s+/).length;

test("h007 is a site-scope flag, serialized as s", () => {
  assert.equal(config.flags.seo_h007.scope, "site");
  assert.match(serializeArmMap(buildArmMap(config, "/services")), /h007=s/);
});

test("hub links resolve to buyer pages and copy is clean", () => {
  for (const hub of hubPages) {
    assert.equal(hubLinks(hub).length, hub.slugs.length);
    const n = words(hub.answer);
    assert.ok(n >= 40 && n <= 60, `answer words ${n}`);
    assert.ok(hub.title.length <= 43 && hub.description.length <= 160);
    assert.ok(!/[–—]/.test(JSON.stringify(hub)));
  }
});
