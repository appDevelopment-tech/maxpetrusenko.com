// Deterministic checks for repo rules that used to live in agents.md and the SEO skills.
// Usage: node scripts/check-repo-rules.mjs [--pr <baseRef>]
//   always: flag-gated pages 404, copy has no em/en dashes, no committed env files,
//           mindfold edits require confirmation, canonicals built with absoluteUrl(),
//           no inline hidden text, GEO_SEO_TODO.md has a dated entry
//   --pr:   Conventional Commit subjects, tests change with lib code
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const nextRoot = path.resolve(here, "..");
const repoRoot = path.resolve(nextRoot, "..");

const COPY_MODULES = ["buyer-pages.ts", "comparison-pages.ts", "hubs.ts", "home-faq.ts"];
const CONVENTIONAL = /^(feat|fix|refactor|build|ci|chore|docs|style|perf|test|content|seo|medium)(\([^)]+\))?!?: \S/;

export function checkFlagGatedPages(pages) {
  return pages
    .filter(({ text }) => text.includes("isSiteFlagOn(") && !/\bnotFound\(\)/.test(text))
    .map(({ file }) => `${file}: reads a site flag but never calls notFound()`);
}

export function checkNoDashes(modules) {
  return modules.filter(({ text }) => /[–—]/.test(text)).map(({ file }) => `${file}: em or en dash in page copy`);
}

export function checkEnvFiles(tracked, gitignore) {
  const errs = tracked.filter((f) => /(^|\/)\.env(\.|$)/.test(f) && !f.endsWith(".example")).map((f) => `${f}: env file is tracked`);
  if (!/^\.env$/m.test(gitignore)) errs.push(".gitignore: missing .env");
  return errs;
}

export function checkMindfoldAsk(settings) {
  const ask = settings?.permissions?.ask ?? [];
  return ["Edit", "Write", "MultiEdit"].filter((t) => !ask.includes(`${t}(mindfold/**)`)).map((t) => `.claude/settings.json: ${t}(mindfold/**) is not in permissions.ask`);
}

export function checkCanonicalHelper(pages) {
  return pages
    .filter(({ text }) => /canonical:\s*["'`]/.test(text))
    .map(({ file }) => `${file}: canonical is not built with absoluteUrl()`);
}

export function checkNoHiddenText(files) {
  return files
    .filter(({ file }) => !file.includes("/app/explore/") && !file.startsWith("nextjs/app/explore/"))
    .filter(({ text }) => /display:\s*["']?none|visibility:\s*["']?hidden/.test(text))
    .map(({ file }) => `${file}: inline display:none or visibility:hidden (hidden-content proxy)`);
}

export function checkTodoDated(text) {
  return /20\d{2}-\d{2}-\d{2}/.test(text) ? [] : ["GEO_SEO_TODO.md: no dated entry"];
}

export function checkSubjects(subjects) {
  return subjects.filter((s) => s && !/^(Merge|Revert) /.test(s) && !CONVENTIONAL.test(s)).map((s) => `commit subject is not a Conventional Commit: "${s}"`);
}

export function checkTestsWithChange(files) {
  const isTest = (f) => /\.test\.(mjs|ts|tsx)$/.test(f);
  const touchesLib = files.some((f) => /^nextjs\/lib\/.+\.(ts|tsx|mjs)$/.test(f) && !isTest(f));
  return touchesLib && !files.some(isTest) ? ["nextjs/lib changed without any *.test.* change"] : [];
}

function walk(dir, pred, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name === ".next") continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, pred, out);
    else if (pred(p)) out.push(p);
  }
  return out;
}

function run() {
  const errors = [];
  const rel = (p) => path.relative(repoRoot, p);
  const read = (p) => ({ file: rel(p), text: fs.readFileSync(p, "utf8") });
  errors.push(...checkFlagGatedPages(walk(path.join(nextRoot, "app"), (p) => p.endsWith("/page.tsx")).map(read)));
  const pages = walk(path.join(nextRoot, "app"), (p) => p.endsWith("/page.tsx")).map(read);
  errors.push(...checkCanonicalHelper(pages));
  errors.push(...checkNoHiddenText(walk(path.join(nextRoot, "app"), (p) => p.endsWith(".tsx")).map(read)));
  errors.push(...checkTodoDated(fs.readFileSync(path.join(repoRoot, "GEO_SEO_TODO.md"), "utf8")));
  errors.push(...checkNoDashes(COPY_MODULES.map((m) => read(path.join(nextRoot, "lib/seo", m)))));
  const tracked = execFileSync("git", ["ls-files", "-z"], { cwd: repoRoot, encoding: "utf8" }).split("\0").filter(Boolean);
  errors.push(...checkEnvFiles(tracked, fs.readFileSync(path.join(repoRoot, ".gitignore"), "utf8")));
  errors.push(...checkMindfoldAsk(JSON.parse(fs.readFileSync(path.join(repoRoot, ".claude/settings.json"), "utf8"))));
  const i = process.argv.indexOf("--pr");
  if (i > -1) {
    const base = process.argv[i + 1];
    const git = (...a) => execFileSync("git", a, { cwd: repoRoot, encoding: "utf8" }).split("\n").filter(Boolean);
    errors.push(...checkSubjects(git("log", "--format=%s", `${base}..HEAD`)));
    errors.push(...checkTestsWithChange(git("diff", "--name-only", `${base}...HEAD`)));
  }
  if (errors.length) {
    console.error(`check-repo-rules: ${errors.length} problem(s)\n` + errors.map((e) => `  - ${e}`).join("\n"));
    process.exit(1);
  }
  console.log("check-repo-rules: ok");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) run();
