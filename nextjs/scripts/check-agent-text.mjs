// Structural checks for agent-facing text (CLAUDE.md, agents.md, SKILL.md).
// Each rule replaces prose that used to live in those files.
//   1. no auto-generated claude-mem activity logs committed as CLAUDE.md
//   2. no absolute machine paths (/Users/...) in agent text
//   3. every skill: frontmatter name == directory, non-empty description
//   4. every repo path a SKILL.md, agents.md or claude.md names in backticks exists
//   5. the GSC report template contains every section the runbook requires
// Usage: node scripts/check-agent-text.mjs [repoRoot]
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

// Files kept unchanged under the audit scope guard that still name an outside path.
// skill-router reads an index outside the repo; follow-up for the owner, see gemini-response.md.
const ABSOLUTE_PATH_ALLOW = new Set([".codex/skills/skill-router/SKILL.md"]);

const GSC_SECTIONS = ["deploy context", "validation requests", "priority urls", "findings", "follow-up"];
const GSC_TEMPLATE = ".codex/skills/gsc-validation-runbook/references/report-template.md";

export function checkAgentText(root) {
  // tracked plus untracked-not-ignored, so a new file is checked before it is committed
  const listed = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: root, encoding: "utf8" })
    .split("\0")
    .filter(Boolean)
    .filter((f) => !f.startsWith(".claude/plugins/") && !f.startsWith(".claude/cache/"));
  const isAgentText = (f) => /(^|\/)(claude|agents)\.md$/i.test(f) || /(^|\/)SKILL\.md$/.test(f);
  const files = [...new Set(listed)].filter(isAgentText).filter((f) => fs.existsSync(path.join(root, f)));
  const errors = [];
  const read = (f) => fs.readFileSync(path.join(root, f), "utf8").replace(/\r\n/g, "\n");

  for (const f of files) {
    const text = read(f);
    if (text.includes("<claude-mem-context>")) errors.push(`${f}: auto-generated claude-mem activity log; do not commit it`);
    const abs = text.match(/\/Users\/[\w.-]+\/[^\s`"')]*/);
    if (abs && !ABSOLUTE_PATH_ALLOW.has(f)) errors.push(`${f}: absolute machine path ${abs[0]}; use a repo-relative path`);
  }

  if (fs.existsSync(path.join(root, GSC_TEMPLATE))) {
    const t = read(GSC_TEMPLATE).toLowerCase();
    for (const sec of GSC_SECTIONS) if (!t.includes(sec)) errors.push(`${GSC_TEMPLATE}: missing required section "${sec}"`);
  }

  for (const f of files) {
    const dir = path.dirname(f);
    const text = read(f);
    // an import is a line that is only @<path>; a lone @handle is not
    for (const [, imp] of text.matchAll(/^@(\S+)$/gm)) {
      if (!/[./]/.test(imp)) continue;
      if (!fs.existsSync(path.join(root, dir, imp))) errors.push(`${f}: imports @${imp} which does not exist`);
    }
    if (!f.endsWith("SKILL.md")) {
      for (const [, token] of text.matchAll(/`([^`\s]+)`/g)) {
        if (!/^(nextjs|mindfold|\.codex|\.github|\.claude)\/[\w./\[\]-]+$/.test(token) || /[*<$]/.test(token)) continue;
        if (!fs.existsSync(path.join(root, token))) errors.push(`${f}: names \`${token}\` which does not exist`);
      }
      continue;
    }
    const fm = text.match(/^---\n([\s\S]*?)\n---/);
    const name = fm?.[1].match(/^name:\s*(.+)$/m)?.[1].trim().replace(/^["']|["']$/g, "");
    const desc = fm?.[1].match(/^description:\s*(.+)$/m)?.[1].trim();
    if (!fm) errors.push(`${f}: missing frontmatter`);
    else {
      if (name !== path.basename(dir)) errors.push(`${f}: frontmatter name "${name}" != directory "${path.basename(dir)}"`);
      if (!desc) errors.push(`${f}: empty description`);
    }
    for (const [, token] of text.matchAll(/`([^`\s]+)`/g)) {
      if (!/^(nextjs|scripts|references|agents|assets|mindfold|docs)\/[\w./\[\]-]+$/.test(token)) continue;
      if (/[*<$]/.test(token)) continue;
      const candidates = [path.join(root, dir, token), path.join(root, token)];
      if (!candidates.some((c) => fs.existsSync(c))) errors.push(`${f}: names \`${token}\` which does not exist`);
    }
  }
  return { files, errors };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(process.argv[2] ?? path.join(here, "..", ".."));
  const { files, errors } = checkAgentText(root);
  if (errors.length) {
    console.error(`check-agent-text: ${errors.length} problem(s)\n` + errors.map((e) => `  - ${e}`).join("\n"));
    process.exit(1);
  }
  console.log(`check-agent-text: ${files.length} agent text files ok`);
}
