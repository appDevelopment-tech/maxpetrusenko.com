# Rules to checks

Every rule that was in repo-specific agent prose at the start of Step 2b, with the deterministic check that now owns it.
Checks live in `nextjs/scripts/check-agent-text.mjs`, `nextjs/scripts/check-repo-rules.mjs` (tests: `nextjs/scripts/check-repo-rules.test.mjs`)
and `nextjs/lib/seo/answer-first.test.mjs`. Proof (fail on violation, pass on current tree): `check-proof.txt` in this directory for the
agent-text rules; for the repo rules, each `check*` function has a violating and a passing case in the node:test file, and
`node scripts/check-repo-rules.mjs` passes on the current tree.

The root files are `AGENTS.md` and `CLAUDE.md` (renamed from lowercase so case-sensitive systems load them).

A row marked "proxy" checks an observable stand-in for a taste rule, not the rule itself. No prose has been deleted in this step.

## Rules

| # | Rule | Where it was | Check | Status |
|---|---|---|---|---|
| 1 | Do not edit `mindfold/` unless asked | agents.md, geo-seo-implementer | `.claude/settings.json` `permissions.ask` for `Edit/Write/MultiEdit(mindfold/**)`; asserted by `checkMindfoldAsk`. Bash bypasses the ask rule, so a PR touching `mindfold/` also needs a `Mindfold-OK: <who asked>` commit trailer (`checkMindfoldTouched`, CI) | converted |
| 2 | A page behind a site-scope flag 404s when the flag is off | agents.md | `checkFlagGatedPages` (a page that reads `isSiteFlagOn(` must call `notFound()`) | converted |
| 3 | No em or en dashes in page copy | agents.md | `checkNoDashes` over `lib/seo/{buyer-pages,comparison-pages,hubs,home-faq}.ts`, comments ignored | converted |
| 4 | Answer-first paragraphs | agents.md | `lib/seo/answer-first.test.mjs`: every buyer, comparison and hub page has a 40 to 60 word `answer` field (the field the pages render first) | proxy |
| 5 | Never commit env values | agents.md | `checkEnvFiles` (no tracked `.env*` except `.example`; `.env` is ignored) | converted |
| 6 | Conventional Commits | agents.md | `checkSubjects`, run in CI on PRs (`--pr origin/<base>`) | converted |
| 7 | Add or update a test with each behavior change | agents.md | `checkTestsWithChange`: a PR changing `nextjs/lib/**` source must change a `*.test.*` file, unless a commit body has a `No-test: <reason>` trailer (refactors, type-only edits); `.d.ts` files are exempt | converted (lib only) |
| 8 | Skill pointers cannot go stale | agents.md | `check-agent-text.mjs`: backticked paths and `@` imports in agents.md and claude.md must exist | converted |
| 9 | Skill frontmatter name equals directory, description present | all skills | `check-agent-text.mjs` | converted |
| 10 | Files a skill names exist | geo-seo-auditor, geo-seo-implementer | `check-agent-text.mjs` backticked-path check | converted |
| 11 | GSC report has deploy context, validation requests, priority URLs, findings, follow-ups | gsc-validation-runbook | `check-agent-text.mjs` asserts `references/report-template.md` has each section | converted |
| 12 | Keep structured data consistent | geo-seo-implementer | existing `npm run sd:contract` in `verify:predeploy` | already enforced |
| 13 | Update sitemap and robots when a route is added | geo-seo-implementer | `app/sitemap.ts` derives hub, buyer and comparison pages from their data modules | already enforced by construction |
| 14 | Reuse the existing metadata and canonical helpers | geo-seo-implementer | `checkCanonicalHelper`: no `page.tsx` or `layout.tsx` hard-codes a canonical string literal (comments ignored) | proxy |
| 15 | Prefer visible factual content, no hidden keyword blocks | geo-seo-implementer | `checkNoHiddenText`: no inline-hidden element holding 15 or more words of literal prose (hidden inputs, modals and drawers are not flagged; demo pages under `app/explore/` are exempt) | proxy |
| 16 | Record status in `GEO_SEO_TODO.md` with dated checkboxes | geo-seo-implementer | `checkTodoDated` (file has a dated entry) and, on PRs, `checkTodoAdded` (every checkbox line the PR adds carries a date) | proxy |
| 17 | Update `llms.txt` when a route is added or removed | geo-seo-implementer | none | NOT-CHECKABLE: `llms.txt` is hand-written prose with no machine mapping to routes, and not every route belongs in it |

Count: 17 rules, 1 NOT-CHECKABLE (6%), 4 proxies (rows 4, 14, 15, 16), 12 converted or already enforced. Target was 20% or less.

## NOT-A-RULE (outside the ratio)

Facts and output preferences. They constrain nothing a check could test, so they are kept as information and not counted.

| Item | Where | Why it is not a rule |
|---|---|---|
| The live site is `nextjs/` (Next.js app router, Cloudflare Pages); `mindfold/` is a separate subdomain | agents.md | Fact about the repo layout |
| Secrets come from Doppler | agents.md | Fact about where secrets live; the enforceable half is rule 5 |
| Report findings by severity: critical, high, medium, low, with a file reference | geo-seo-auditor | Output format the reader asked for; no repo artifact to test |
| Third-party tool manuals (figma, figma-implement-design, imagegen, playwright, screenshot, cloudflare-deploy) | `.codex/skills` | Documentation of external tools, not rules for this repo; the ablation rule decides them |
