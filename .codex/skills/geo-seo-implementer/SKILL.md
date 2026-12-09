---
name: geo-seo-implementer
description: Use when implementing or updating GEO/SEO in this repo; updates metadata/JSON-LD/canonicals/sitemap coverage and keeps GEO_SEO_TODO.md aligned with shipped changes.
---

# GEO SEO Implementer

1. Inspect affected routes in `nextjs/app/**` and SEO helpers in `nextjs/lib/seo/**`; reuse the existing helpers for metadata and canonicals.
2. Update `nextjs/public/llms.txt` when a route is added or removed.
3. Record status in `GEO_SEO_TODO.md` with concrete checkboxes and a date.

Prefer visible factual content; avoid hidden keyword blocks. `scripts/geo_sync_check.sh` is a quick consistency check.
