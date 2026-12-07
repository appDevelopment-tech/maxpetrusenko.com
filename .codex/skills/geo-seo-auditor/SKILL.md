---
name: geo-seo-auditor
description: Use when auditing GEO/SEO quality and regressions in this repo; scans robots/sitemap/llms/schema consistency and reports actionable issues.
---

# GEO SEO Auditor

Check `nextjs/app/robots.ts`, `nextjs/app/sitemap.ts` and `nextjs/public/llms.txt` for coverage, then spot-check schema and metadata on changed pages. `scripts/run_audit.sh` runs the baseline.

Report findings ordered by severity, each with a file reference:

- `critical`: breaks crawl/indexing/incorrect canonicals
- `high`: schema mismatch, missing route coverage
- `medium`: stale TODO/reporting mismatches
- `low`: optional hardening opportunities
