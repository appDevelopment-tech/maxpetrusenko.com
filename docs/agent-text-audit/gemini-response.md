# Response to the Gemini review (2026-12-08)

Findings 10, 25 and 27 of `REVIEW.md` for PR #49.

## Ceiling rule

The ablation is ceiling-bound (medians 10/10/10, probes 5/5 in all 18 runs), so its score result is INCONCLUSIVE and no deletion rests on it. None did: every deletion happened in Step 2 before any run. Those that remain are valid without scores:

- (a) stale or duplicated, with the code cited: 15 claude-mem logs (auto-generated activity tables, dated Feb 2026, rejected by `check-agent-text`); `.claude/CLAUDE.md` (a copy from another workstation naming `docs/subagent.md`, `~/Projects/agent-scripts`, Sparkle keys and tools absent from this repo); 
- (b) converted into a tested check: see `rules-to-checks.md`.
- (c) dead references: the absolute paths and the `atelier` note in the two SEO skills.

Restored: four skill directories (`cloudflare-pages-release`, `ui-regression-scanner`, `content-cluster-publisher`, `skill-router`) with their scripts, unchanged. `skill-router` is restored under scope-guard item 4 even though it reads `/Users/maxpetrusenko/Desktop/Gauntlet/Projects/skills/index.md`, outside the repo; `check-agent-text` carries a one-file allow-list for it (tested). `release.sh` has production smoke checks that no `package.json` script or workflow runs, and executable helpers are never deleted by this audit. `untested-kept.txt` lists the remaining unexercised docs as "inconclusive, kept".

## Finding 10

| Item | Verdict | Evidence |
|---|---|---|
| `checkNoHiddenText` flags hidden inputs, modals, comments | CONFIRMED, fixed | Now flags only an inline-hidden element holding 15 or more words of prose, after stripping comments. Tests: `hidden file input and modal are not flagged; hidden prose block is`, `comments do not satisfy or trip rules` |
| `answer-first.test.mjs` hard-fails outside 40 to 60 words | REBUTTED | The range is the repo's own contract: the `answer` field is documented as "40-60 words, answer first" at `lib/seo/buyer-pages.ts:13` and `lib/seo/comparison-pages.ts:16`, and `lib/seo/hubs.test.mjs` already enforces 40 to 60 for hubs. The new test applies the stated rule to the two other modules. Current data is 45 to 52 words. |
| `checkTestsWithChange` blocks pure refactors | CONFIRMED, fixed | A `No-test: <reason>` commit trailer opts out; `.d.ts` files are exempt. Test: `refactor opts out of tests-with-change with a trailer; type files are exempt` |
| `check-agent-text` uses `git ls-files`, lone `@handle`, CRLF | CONFIRMED, fixed | Scans tracked and untracked files, strips CR, treats only path-like `@` lines as imports. New `scripts/check-agent-text.test.mjs` (6 tests, incl. CRLF skill and `lone @handle line is not an import`) |
| `checkTodoDated` passes forever once any date exists | CONFIRMED, fixed | On PRs `checkTodoAdded` requires a date on every checkbox line the PR adds. Test: `added TODO checkboxes need a date` |
| `mindfold/**` ask rule bypassed by Bash | CONFIRMED, fixed | A PR touching `mindfold/` needs a `Mindfold-OK: <who asked>` trailer (`checkMindfoldTouched`, runs in CI). Test: `mindfold changes need a trailer` |

## Finding 25

- `untested-kept.txt` listed deleted files: CONFIRMED, fixed (regenerated from files that exist).
- Ablation marked INCONCLUSIVE: done, top of `scorecard.md`.
- Lowercase `claude.md` on case-sensitive Linux: CONFIRMED, fixed. Root files are now `AGENTS.md` and `CLAUDE.md`; `CLAUDE.md` imports `@AGENTS.md`, and `check-agent-text` fails on an import of a missing file.
- Diffs reconstructed from Edit/Write, blind to Bash edits: CONFIRMED as a limitation, recorded in the scorecard. The runs' Bash commands were only `cd` and `node` test runs (checked in the jsonl), so no edit was missed.
- `verify:predeploy` not re-run on HEAD: re-run on the mini, result in the PR comment.
- Codex judge failure and the manual `rf98` re-judge: already documented in the scorecard; the judge is a single same-family haiku pass, which is another reason the result is inconclusive.

## Finding 27

- Deleted `.sh` helpers: CONFIRMED, restored. No cron or runbook outside the repo calls them as far as this repo shows, but `release.sh` has unique smoke checks.
- `checkFlagGatedPages` satisfied by a `notFound()` in a comment, `checkNoDashes` flagging comments, `checkCanonicalHelper` missing `layout.tsx`: CONFIRMED, fixed. Tests: `comments do not satisfy or trip rules`; layout files are now scanned.

## Follow-up for Max

`.codex/skills/skill-router/SKILL.md` points at an index file outside this repo that does not exist on a fresh clone. Decide whether to fix its path or retire it; this audit does not delete it.

## Round 2 (REVIEW-v2)

- Finding 12 (`stripComments` blind to trailing comments and string globs): CONFIRMED, fixed. `stripComments` is now a string-aware scanner. Tests: `stripComments is string-aware and handles trailing comments`, `trailing comments no longer satisfy or trip rules`.
- Finding 13 (REVERT restore command clobbers code in `nextjs/app`, `nextjs/lib`, ...): CONFIRMED, fixed. The restore step now derives the list from `--diff-filter=D`, so only deleted files return. Both documented procedures (revert everything; restore deleted files) were run in throwaway worktrees on the mini: the first exits 0 and yields a tree identical to the tag; the second restores 16 files and changes nothing else.
- Finding 26 (counts and stale gate SHA): CONFIRMED, fixed. 4 proxies and 12 converted in `rules-to-checks.md`; the scorecard cites the re-run gate at `fcccaa7`.
