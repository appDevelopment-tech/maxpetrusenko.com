# Rules to checks

Every rule that was in repo-specific agent prose at the start of Step 2b, with the deterministic check that now owns it.
Checks live in `nextjs/scripts/check-agent-text.mjs` and `nextjs/scripts/check-repo-rules.mjs` (tests: `nextjs/scripts/check-repo-rules.test.mjs`).
Proof (fail on violation, pass on current tree): `check-proof.txt` in this directory for the agent-text rules, and the node:test cases
(each `check*` function has a violating and a passing case) for the repo rules.

| Rule | Where it was | Check | Status |
|---|---|---|---|
| Do not edit `mindfold/` unless asked | agents.md, geo-seo-implementer | `.claude/settings.json` `permissions.ask` for `Edit/Write/MultiEdit(mindfold/**)`; asserted by `check-repo-rules.mjs:checkMindfoldAsk` | converted, prose reduced to a pointer sentence |
| A page behind a site-scope flag 404s when the flag is off | agents.md | `check-repo-rules.mjs:checkFlagGatedPages` (page that reads `isSiteFlagOn(` must call `notFound()`) | converted, prose deleted |
| No em or en dashes in page copy | agents.md | `check-repo-rules.mjs:checkNoDashes` over `lib/seo/{buyer-pages,comparison-pages,hubs,home-faq}.ts` | converted, prose deleted |
| Answer-first paragraphs | agents.md | none | NOT-CHECKABLE: needs human taste; hubs word count (40 to 60) is already tested in `lib/seo/hubs.test.mjs` for one module only |
| Secrets come from Doppler; never commit env values | agents.md | `check-repo-rules.mjs:checkEnvFiles` (no tracked `.env*` except `.example`, `.env` ignored) | converted for the committed-file half; the "use Doppler" half stays as one line (no artifact to observe) |
| Conventional Commits | agents.md | `check-repo-rules.mjs:checkSubjects`, run in CI on PRs (`--pr origin/<base>`) | converted, prose deleted |
| Add or update a test with each behavior change | agents.md | `check-repo-rules.mjs:checkTestsWithChange`: a PR changing `nextjs/lib/**` source must change a `*.test.*` file | converted (lib only), prose deleted |
| Use the skills in `.codex/skills/` | agents.md | `check-agent-text.mjs`: backticked paths in agents.md must exist | converted (pointer cannot go stale) |
| Skill files exist, frontmatter name equals directory, description present | all skills | `check-agent-text.mjs` | converted |
| Files a skill names exist (`robots.ts`, `sitemap.ts`, `llms.txt`, scripts) | geo-seo-auditor, geo-seo-implementer | `check-agent-text.mjs` backticked-path check | converted |
| GSC report has deploy context, validation requests, priority URLs, findings, follow-ups | gsc-validation-runbook | `check-agent-text.mjs` asserts `references/report-template.md` contains each section | converted; the runbook prose stays for the procedure |
| Keep structured data consistent (WebPage, Person, ProfessionalService, FAQPage) | geo-seo-implementer | existing `npm run sd:contract` (`lib/seo/structured-data.contract.test.mjs`) in `verify:predeploy` | already enforced, prose deleted |
| Update sitemap and robots when a route is added | geo-seo-implementer | `app/sitemap.ts` derives hub, buyer and comparison pages from their data modules | RESTATES, prose deleted |
| Reuse existing metadata and canonical helpers | geo-seo-implementer | none | NOT-CHECKABLE: whether a helper "should" have been reused has no observable artifact |
| Update `llms.txt` when a route is added or removed | geo-seo-implementer | none | NOT-CHECKABLE: `llms.txt` is hand-written prose with no machine mapping to routes |
| Record status in `GEO_SEO_TODO.md` with dated checkboxes | geo-seo-implementer | none | NOT-CHECKABLE: no trigger artifact says a change is SEO-relevant |
| Prefer visible factual content, no hidden keyword blocks | geo-seo-implementer | none | NOT-CHECKABLE: needs human taste about what counts as a keyword block |
| Findings reported by severity (critical/high/medium/low) | geo-seo-auditor | none | NOT-CHECKABLE: output format of a report, no repo artifact |

Count: 18 rules, 6 NOT-CHECKABLE (33%), above the 20% target. The six are taste or report-format rules with no observable artifact.
The third-party tool manuals (figma, figma-implement-design, imagegen, playwright, screenshot, cloudflare-deploy) are not repo rules; the ablation rule decides them.
