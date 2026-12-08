# Reverting the agent-text audit

- Base commit: `f7c6091a80d3ddce468cdeb8b31c224e3bc61a92`
- Tag (pushed): `pre-agent-text-audit-2026-12-07`

## Commits on `chore/agent-text-audit`

Checks are in 1, 4, 6 and 9; prose deletions are in 2 and 7 (revert those two to bring the deleted text back).

| # | SHA | What |
|---|---|---|
| 1 | `33c0dc5` | add the `check-agent-text` script and npm entry |
| 2 | `f8b12f1` | delete restating agent prose, add `agents.md`, wire the check into `verify:predeploy` |
| 3 | `a685cab` | add this file |
| 4 | `7bed9b7` | accept quoted skill names in the check (fix) |
| 5 | `0336a29` | list commits in this file |
| 6 | `3039a7d` | rule checks (`check-repo-rules`, mindfold ask rule, CI step), `rules-to-checks.md` |
| 7 | `07de5ed` | trim `agents.md` and `geo-seo-implementer` to rules no check owns |
| 8 | `0a178ab` | computed byte figures in the inventory |
| 9 | `6c687e7` | proxy checks, NOT-A-RULE section |
| 10 | the last commit of this PR | scorecard, proof, this file. No ablation-driven deletions (see `scorecard.md`) |

## Revert one commit

    git revert <sha>

Revert newest first. Reverting 2 alone restores the deleted files; reverting 7 restores the longer `agents.md` and skill text.

## Restore all agent text from the tag

    git checkout pre-agent-text-audit-2026-12-07 -- .claude/CLAUDE.md .codex agents.md claude.md nextjs/app nextjs/components nextjs/config nextjs/lib nextjs/public nextjs/styles public

Then remove the wiring if the restored text should not be checked:

    git checkout pre-agent-text-audit-2026-12-07 -- nextjs/package.json
