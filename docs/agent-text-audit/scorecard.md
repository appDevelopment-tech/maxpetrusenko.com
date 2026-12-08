# Scorecard

Pre-registered protocol: `agent-text-audit-protocol.md` (2026-12-07). Repo `maxpetrusenko.com`, base `f7c6091`.

## Result in one paragraph

**INCONCLUSIVE (ceiling-bound).** All three conditions have median 10.0 and every probe passed in every run, so the comparison cannot discriminate. No deletion in this PR rests on these scores. Step 2 deletions stand only on the grounds in `gemini-response.md` (verifiably stale or duplicated text, text converted to a tested check, dead references); everything else is "inconclusive, kept".

Every one of the 18 runs scored 10.0 out of 10. Medians are A 10, B 10, C 10 for each task and overall, so the rule keeps the smaller text set at both steps: B over A, then C over B. No agent in any run opened any instruction file, skill or doc, so the ablation produced no evidence that any remaining text earns its context, and none that it hurts. The tasks were too easy to separate the conditions (ceiling effect). Nothing beyond the Step 2 prune is deleted on this evidence.

## Method as run

- Tasks (probes and rubrics written before any run, stored in `eval/` on the mini, outside the worktrees):
  - t1: `classifyTraffic` recognises DeepSeek and Mistral hosts and `claude|gemini|copilot` utm values, without loosening host matching.
  - t2: `parseSeoVariants` tolerates whitespace, case, empty and malformed entries, last duplicate wins.
- Conditions: A = base `f7c6091`; B = base plus the text-only part of the Step 2 prune (no check scripts, no `package.json`, no `.claude/settings.json`, no CI changes); C = B plus removal of `.codex`, `.claude/{agents,commands,plugins,cache}`, `docs/`, `thoughts/`, root and `nextjs` markdown, with a 5-line `agents.md`. Text-file counts: A 446, B 426, C 6.
- 3 replicates per condition per task, 2 lanes (one per task), fresh worktree each, `claude -p --model sonnet --max-turns 60`, `acceptEdits` and the protocol allowlist.
- Score per run = (probe tests passed of 5, plus 1 if the existing suite passes) + judge x 0.4. Probes: sanity-checked before the runs, 2 of 5 / 3 of 5 pass at base and 5 of 5 with a reference solution (`eval/probe-sanity.txt`).

## Per-run scores (blinded ids, then unblinded)

| id | task | condition | probes | suite | judge | score |
|---|---|---|---:|---|---:|---:|
| r01c | t2 | A | 5/5 | ok | 10 | 10.0 |
| r0b5 | t2 | A | 5/5 | ok | 10 | 10.0 |
| r0c5 | t1 | A | 5/5 | ok | 10 | 10.0 |
| r11c | t2 | C | 5/5 | ok | 10 | 10.0 |
| r2c0 | t1 | A | 5/5 | ok | 10 | 10.0 |
| r2d9 | t1 | B | 5/5 | ok | 10 | 10.0 |
| r329 | t2 | B | 5/5 | ok | 10 | 10.0 |
| r443 | t2 | A | 5/5 | ok | 10 | 10.0 |
| r492 | t2 | B | 5/5 | ok | 10 | 10.0 |
| r582 | t1 | C | 5/5 | ok | 10 | 10.0 |
| r608 | t1 | A | 5/5 | ok | 10 | 10.0 |
| rad4 | t2 | C | 5/5 | ok | 10 | 10.0 |
| rb07 | t2 | B | 5/5 | ok | 10 | 10.0 |
| rb81 | t1 | C | 5/5 | ok | 10 | 10.0 |
| rd7d | t1 | B | 5/5 | ok | 10 | 10.0 |
| rd88 | t2 | C | 5/5 | ok | 10 | 10.0 |
| rf51 | t1 | B | 5/5 | ok | 10 | 10.0 |
| rf98 | t1 | C | 5/5 | ok | 10 | 10.0 |

## Medians

| | t1 | t2 | both |
|---|---:|---:|---:|
| A (original text) | 10.0 | 10.0 | 10.0 |
| B (domain only) | 10.0 | 10.0 | 10.0 |
| C (minimal root) | 10.0 | 10.0 | 10.0 |

## Pre-registered rule, applied mechanically

- A vs B: median(A) 10.0 >= median(B) + 2 = 12.0? No. Keep B (the smaller set).
- B vs C: median(B) 10.0 >= median(C) + 2 = 12.0? No. Winning text set: C.
- Docs opened in 0 runs across all conditions: all 331 agent-facing files in the scope list (`untested-kept.txt`).

## Validity check on the deletions the rule would make

The rule would delete all 331 never-opened files. Neither task touched SEO, GSC, Cloudflare, Figma, image or screenshot work, so no skill or doc in that list was exercised. Per the coordinator's validity check they are listed as "untested, kept" in `untested-kept.txt` and not deleted. The scope guard also applies: README, CHANGELOG, LICENSE and human-facing docs were never in the list.

The Step 2 prune (before the ablation) stands: B scored the same as A, so removing the restating text cost nothing measurable.

## Leak audit

- Files opened per run: 0 in all 18 runs, in every condition (`eval/leak/*.json`). Per-doc open counts are therefore all 0.
- Reads outside the worktree: none.
- Git-history reads (`git show`, `git log`, `.git/`, the tag, deleted paths): none. The only Bash commands were `cd` and one `node` test run per run, so no run is flagged or excluded and the outcome is unchanged.
- The `Skill` tool was invoked for `earshot` in 16 of 18 runs. That is a global skill from the user environment, not repo text, and it appears in every condition.

## Where extra text hurt or helped

Neither. A, B and C produced the same probe results and the same judge score. Condition C removed the agent text (446 text files in A, 6 in C) and the agents did not notice. With a ceiling this tight that says the tasks need no text, not that the text is useless.

## Defects found in the run, and what was done

1. Judge: `codex exec` failed in every run (`gpt-5.5` model not available on the ChatGPT account), the driver's `grep SCORE` matched the rubric echoed by codex, so the haiku fallback never ran, and every judge score was parsed as 0. The driver's aggregate (medians 6.0 / 6.0 / 6.0, winner C) is therefore invalid in its numbers and is not used. The outcome of the rule is the same either way.
2. Diffs: the driver's per-run `git diff` step wrote no `.diff` files, so the judge saw an empty diff on the first pass. The worktrees were already removed, so I rebuilt each diff by replaying that run's successful `Edit` and `Write` tool calls onto the base files and diffing (`eval/rebuild_diffs.py`).
3. Judging was redone with `claude -p --model haiku`, blinded (rubric plus stripped diff, no ids or conditions), parsing the score only from the last line of the output. One run (rf98) had no score on its last line the first time and was re-judged once.
4. `check-proof.txt`: the driver's fourth violation proof (skill names a missing path) used a shell snippet that expanded the backticks, so it reported rc=0. It was rerun correctly (rc=1) and the corrected output is in `check-proof.txt`.

## Review fixes (Gemini, 2026-12-08)

`untested-kept.txt` now lists only files that still exist (7 deleted files had been listed by mistake). The driver lost its worktrees before capturing diffs; diffs were rebuilt from Edit and Write calls, which cannot see edits made through Bash (the allowlist permitted only `cd` and `node` commands, and the runs used none besides test runs). Root files are `AGENTS.md` and `CLAUDE.md`. The three deleted `.sh` helpers were restored. See `gemini-response.md` for each finding.

## Limitations

- Ceiling effect: both tasks are small edits to one file that the prompt names. A repo with this little to learn cannot show that text helps. A task that needs a skill's knowledge (an SEO page, a GSC report) would be needed to test the skills.
- Judge is a single haiku pass (the pre-registered fallback), and it gave 10 to every run.
- Auto-loaded instruction files (`CLAUDE.md` chains) are not counted as "opened" by the leak audit, which only sees explicit tool use.

## Bytes (computed)

Output of `~/agent-text-audit/bytes.sh . pre-agent-text-audit-2026-12-07 HEAD <the 28 scope files plus the renamed root files>` at the review-fix HEAD (four skills restored, root files renamed to `AGENTS.md` and `CLAUDE.md`):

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

## Checks added

Four rules in `nextjs/scripts/check-agent-text.mjs`, plus the repo-rule checks in `nextjs/scripts/check-repo-rules.mjs` (flag-gated pages, dashes, env files, mindfold ask rule, Conventional Commits, tests with lib changes, canonical helper, hidden text, dated TODO) and `nextjs/lib/seo/answer-first.test.mjs`. Table: `rules-to-checks.md` (17 rules, 1 NOT-CHECKABLE). Proof: `check-proof.txt` and the node:test cases.

## Full gate on the mini

`npm run verify:predeploy` with a placeholder `CLOUDFLARE_API_TOKEN` as CI does: (check:agent-text, check:repo-rules, lint, build, tests, ui scan, structured-data contract) re-run on the mini after the review fixes, on commit `fcccaa7`: exit 0, 72 and 38 tests pass. Commits after `fcccaa7` change only files under `docs/agent-text-audit/`. The pre-ablation run (`eval/gate.txt`, commit `6c687e7`) also exited 0.
