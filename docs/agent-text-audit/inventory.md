# Agent-text inventory

Base commit f7c6091 (tag `pre-agent-text-audit-2026-12-07`). Scope: the 28 agent-facing instruction files (bytes below).
Out of scope (not auto-loaded instructions, listed so the boundary is explicit): `.claude/agents/*`, `.claude/commands/*`,
`.claude/plugins/**`, `docs/**`, root `*.md` reports and plans.

Classes: RESTATES (code, config or global rules already say it, or the text points at things absent from this repo),
ENFORCEABLE (a check can own it), JUDGMENT (irreducible, kept if concise).

| File(s) | Class | Disposition |
|---|---|---|
| `.claude/CLAUDE.md` | mostly RESTATES, a few ENFORCEABLE and JUDGMENT lines | Deleted. Copied from another workstation: paths, tools (bird, peekaboo, Sparkle) and rules that are not in this repo or repeat the owner's global rules. Enforceable lines (Conventional Commits, 500 LOC, run the gate, CI green) are covered by the CI "Build and test" job except Conventional Commits, which has no hook and stays as one line in `agents.md`. Judgment lines (root cause, regression test) condensed to one line. |
| 15 x scoped `CLAUDE.md` (`nextjs/**`, `public/`) | RESTATES | Deleted. Auto-generated claude-mem activity tables ("Recent Activity", dated Feb 2026). Rule: `check-agent-text` fails if `<claude-mem-context>` is committed. |
| `agents.md`, `claude.md` (now `AGENTS.md`, `CLAUDE.md`) | RESTATES | Both held a path to a file outside the repo. Replaced by a short domain `agents.md`; `claude.md` is `@agents.md`. |
| `.codex/skills/cloudflare-pages-release` | JUDGMENT | Restored after review: `scripts/release.sh` holds production smoke checks that no `package.json` script or workflow runs. |
| `.codex/skills/ui-regression-scanner` | RESTATES | Restored after review (its `scripts/run_ui_scan.sh` is executable code and is never deleted by this audit). The prose still restates `npm run ui:scan`. |
| `.codex/skills/content-cluster-publisher` | RESTATES | Restored after review (script is executable code). The prose still restates `scripts/verify-topic-clusters.mjs`. |
| `.codex/skills/skill-router` | RESTATES | Restored unchanged after review (scope guard: executable skill material is not deleted). It reads an index outside the repo; follow-up for Max in `gemini-response.md`. |
| `.codex/skills/geo-seo-auditor` | part RESTATES, part JUDGMENT | Rewritten to the severity scale and files to inspect. |
| `.codex/skills/geo-seo-implementer` | part RESTATES, part JUDGMENT | Rewritten; dropped the validate commands (CI), the deleted-`atelier` history, the absolute path. |
| `.codex/skills/gsc-validation-runbook` | JUDGMENT | Kept; absolute path made repo-relative. |
| `.codex/skills/{figma,figma-implement-design,imagegen,playwright,screenshot,cloudflare-deploy}` | JUDGMENT (generic, third-party) | Kept in Step 2. Their fate is decided by the ablation rule, not by me. |

## Bytes (computed)

Output of `~/agent-text-audit/bytes.sh . pre-agent-text-audit-2026-12-07 HEAD <the 28 scope files>` (HEAD = end of Step 2b):

```
path                                                         pre-agent-text-audit-2026-12-07       HEAD
AGENTS.md                                                             0        244
CLAUDE.md                                                             0         11
agents.md                                                            38          0
claude.md                                                            38          0
.claude/CLAUDE.md                                                  9172          0
.codex/skills/cloudflare-deploy/SKILL.md                           7377       7377
.codex/skills/cloudflare-pages-release/SKILL.md                     673        673
.codex/skills/content-cluster-publisher/SKILL.md                    755        755
.codex/skills/figma-implement-design/SKILL.md                     11513      11513
.codex/skills/figma/SKILL.md                                       3170       3170
.codex/skills/geo-seo-auditor/SKILL.md                              886        656
.codex/skills/geo-seo-implementer/SKILL.md                         1377        642
.codex/skills/gsc-validation-runbook/SKILL.md                       747        708
.codex/skills/imagegen/SKILL.md                                    9916       9916
.codex/skills/playwright/SKILL.md                                  3771       3771
.codex/skills/screenshot/SKILL.md                                  7754       7754
.codex/skills/skill-router/SKILL.md                                 934        934
.codex/skills/ui-regression-scanner/SKILL.md                        724        724
nextjs/app/CLAUDE.md                                                336          0
nextjs/app/ai-workflow-automation/CLAUDE.md                         746          0
nextjs/app/api/lead-magnet/CLAUDE.md                                303          0
nextjs/app/blog/[slug]/CLAUDE.md                                    651          0
nextjs/app/blog/tag/[tag]/CLAUDE.md                                 447          0
nextjs/app/somatic/CLAUDE.md                                        312          0
nextjs/app/tech/CLAUDE.md                                          1040          0
nextjs/app/tech/articles/generative-engine-optimization-geo/CLAUDE.md        330          0
nextjs/components/forms/CLAUDE.md                                   669          0
nextjs/components/layout/CLAUDE.md                                  438          0
nextjs/config/CLAUDE.md                                             325          0
nextjs/lib/seo/CLAUDE.md                                            325          0
nextjs/public/CLAUDE.md                                             549          0
nextjs/styles/CLAUDE.md                                            1300          0
public/CLAUDE.md                                                    325          0
TOTAL                                                             66941      48848
```

Computed from the block above:

```
fully deleted files: 20354 bytes at base
kept or rewritten files: 46587 bytes at base, 45762 at HEAD
```

The class of each file is in the table above; the three mixed files were split per line by script at the base ref.

## Enforceable rules converted to checks

`nextjs/scripts/check-agent-text.mjs` (`npm run check:agent-text`, part of `verify:predeploy`, so CI runs it):

1. No committed `<claude-mem-context>` blocks (replaces 15 files).
2. No absolute `/Users/...` paths in `CLAUDE.md`, `agents.md`, `SKILL.md`.
3. SKILL.md frontmatter `name` equals its directory and `description` is non-empty.
4. Every repo path a SKILL.md names in backticks exists.

Proof that each check fails on a violation and passes on the current tree: `docs/agent-text-audit/check-proof.txt`.
