# Reverting the agent-text audit

- Base commit: `f7c6091a80d3ddce468cdeb8b31c224e3bc61a92`
- Tag (pushed): `pre-agent-text-audit-2026-12-07`

## Commits on `chore/agent-text-audit`

| # | SHA | What |
|---|---|---|
| 1 | `33c0dc5` | add `check-agent-text` script and npm entry |
| 2 | `f8b12f1` | delete restating agent prose, add `agents.md`, wire the check into `verify:predeploy` |
| 2b | `7bed9b7` | accept quoted skill names in the check (fix) |
| 3 | `a685cab` | this file |
| 2c | `3039a7d` | rule checks (`check-repo-rules`, settings ask rule, CI step), `rules-to-checks.md` |
| 2d | `07de5ed` | trim agents.md and geo-seo-implementer to rules no check owns | REVERT.md, inventory, proof |
| 4 | added after the ablation | deletions the pre-registered rule demands (see `scorecard.md`) |

## Revert one commit

    git revert <sha>

Revert in reverse order (4, 2d, 2c, 3, 2b, 2, 1). Reverting 2 alone restores every deleted file and removes the gate wiring.

## Restore all agent text from the tag

    git checkout pre-agent-text-audit-2026-12-07 -- .claude/CLAUDE.md .codex agents.md claude.md nextjs/app nextjs/components nextjs/config nextjs/lib nextjs/public nextjs/styles public

Then remove the wiring if the restored text should not be checked:

    git checkout pre-agent-text-audit-2026-12-07 -- nextjs/package.json
