# Agent-text inventory

Base commit f7c6091 (tag `pre-agent-text-audit-2026-12-07`). Scope: the 28 agent-facing instruction files, 66,941 bytes.
Out of scope (not auto-loaded instructions, listed so the boundary is explicit): `.claude/agents/*`, `.claude/commands/*`,
`.claude/plugins/**`, `docs/**`, root `*.md` reports and plans.

Classes: RESTATES (code, config or global rules already say it, or the text points at things absent from this repo),
ENFORCEABLE (a check can own it), JUDGMENT (irreducible, kept if concise).

| File(s) | Bytes | Class | Disposition |
|---|---:|---|---|
| `.claude/CLAUDE.md` | 9,172 | 7,921 RESTATES, 419 ENFORCEABLE, 832 JUDGMENT | Deleted. Copied from another workstation: paths, tools (bird, peekaboo, Sparkle) and rules that are not in this repo or repeat the owner's global rules. Enforceable lines (Conventional Commits, 500 LOC, run the gate, CI green) are covered by the CI "Build and test" job except Conventional Commits, which has no hook and stays as one line in `agents.md`. Judgment lines (root cause, regression test) condensed to one line. |
| 15 x scoped `CLAUDE.md` (`nextjs/**`, `public/`) | 8,096 | RESTATES | Deleted. Auto-generated claude-mem activity tables ("Recent Activity", dated Feb 2026). Rule: `check-agent-text` fails if `<claude-mem-context>` is committed. |
| `agents.md`, `claude.md` | 76 | RESTATES | Both held a path to a file outside the repo. Replaced by a 7-line domain `agents.md`; `claude.md` is `@agents.md`. |
| `.codex/skills/cloudflare-pages-release` | 673 | RESTATES | Deleted with its script. Says what `package.json` scripts and `.github/workflows` already run. |
| `.codex/skills/ui-regression-scanner` | 724 | RESTATES | Deleted with its script. `npm run ui:scan` and `scripts/ui-scan.mjs` are the spec. |
| `.codex/skills/content-cluster-publisher` | 755 | RESTATES | Deleted with its script. `scripts/verify-topic-clusters.mjs` already fails on orphans and slug collisions and runs in CI. |
| `.codex/skills/skill-router` | 934 | RESTATES | Deleted. Reads an index at a path that does not exist here. |
| `.codex/skills/geo-seo-auditor` | 886 | 486 RESTATES, 400 JUDGMENT | Rewritten to the severity scale and files to inspect (656 B). |
| `.codex/skills/geo-seo-implementer` | 1,377 | 477 RESTATES, 900 JUDGMENT | Rewritten; dropped the validate commands (CI), the deleted-`atelier` history, the absolute path (818 B). |
| `.codex/skills/gsc-validation-runbook` | 747 | JUDGMENT | Kept; absolute path made repo-relative (708 B). |
| `.codex/skills/{figma,figma-implement-design,imagegen,playwright,screenshot,cloudflare-deploy}` | 43,501 | JUDGMENT (generic, third-party) | Kept in Step 2. Their fate is decided by the ablation rule, not by me. |

## Bytes per class (base)

| Class | Bytes |
|---|---:|
| RESTATES | 20,142 |
| ENFORCEABLE | 419 |
| JUDGMENT | 46,380 |
| Total | 66,941 |

After Step 2: 46,223 bytes in the same scope (agents.md 529, claude.md 11, 3 domain skills 2,182, 6 generic skills 43,501).

## Enforceable rules converted to checks

`nextjs/scripts/check-agent-text.mjs` (`npm run check:agent-text`, part of `verify:predeploy`, so CI runs it):

1. No committed `<claude-mem-context>` blocks (replaces 15 files).
2. No absolute `/Users/...` paths in `CLAUDE.md`, `agents.md`, `SKILL.md`.
3. SKILL.md frontmatter `name` equals its directory and `description` is non-empty.
4. Every repo path a SKILL.md names in backticks exists.

Proof that each check fails on a violation and passes on the current tree: `docs/agent-text-audit/check-proof.txt`.
