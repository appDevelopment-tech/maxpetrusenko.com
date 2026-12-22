// Deterministic checks for repo rules that used to live in agents.md and the SEO skills.
// Usage: node scripts/check-repo-rules.mjs [--pr <baseRef>]
//   always: flag-gated pages 404, copy has no em/en dashes, no committed env files,
//           mindfold edits require confirmation, canonicals built with absoluteUrl(),
//           no inline hidden text, GEO_SEO_TODO.md has a dated entry
//   --pr:   Conventional Commit subjects, tests change with lib code (No-test: trailer opts out),
//           mindfold/ edits need a Mindfold-OK: trailer, added TODO checkboxes carry a date
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const nextRoot = path.resolve(here, "..");
const repoRoot = path.resolve(nextRoot, "..");

const COPY_MODULES = ["buyer-pages.ts", "comparison-pages.ts", "local-pages.ts", "entity-pages.ts", "hubs.ts", "home-faq.ts"];
const CONVENTIONAL = /^(feat|fix|refactor|build|ci|chore|docs|style|perf|test|content|seo|medium)(\([^)]+\))?!?: \S/;

// String-aware comment stripper: removes /* */ and // comments (whole-line and trailing) but leaves string
// and template literals alone, so a glob such as "a/*" or a URL in a string is not mistaken for a comment.
// Quote strings end at a newline (JSX text can hold a bare apostrophe); `//` right after `:` is a URL, not a comment.
export function stripComments(text) {
  let out = "";
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    const n = text[i + 1];
    if (c === "/" && n === "*") {
      const end = text.indexOf("*/", i + 2);
      i = end === -1 ? text.length : end + 2;
    } else if (c === "/" && n === "/" && text[i - 1] !== ":") {
      while (i < text.length && text[i] !== "\n") i++;
    } else if (c === '"' || c === "'" || c === "`") {
      let j = i + 1;
      while (j < text.length && text[j] !== c && (c === "`" || text[j] !== "\n")) j += text[j] === "\\" ? 2 : 1;
      out += text.slice(i, j + 1);
      i = j + 1;
    } else {
      out += c;
      i++;
    }
  }
  return out;
}

export function checkFlagGatedPages(pages) {
  return pages
    .map(({ file, text }) => ({ file, text: stripComments(text) }))
    .filter(({ text }) => text.includes("isSiteFlagOn(") && !/\bnotFound\(\)/.test(text))
    .map(({ file }) => `${file}: reads a site flag but never calls notFound()`);
}

export function checkNoDashes(modules) {
  return modules.filter(({ text }) => /[\u2013\u2014]/.test(stripComments(text))).map(({ file }) => `${file}: em or en dash in page copy`);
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
    .filter(({ text }) => /canonical:\s*["'`]/.test(stripComments(text)))
    .map(({ file }) => `${file}: canonical is not built with absoluteUrl()`);
}

// Hidden-keyword proxy: an element that is inline-hidden AND carries a block of literal prose.
// Hidden inputs, modals and drawers have little or no literal text and are not flagged.
const HIDDEN_PROSE_WORDS = 15;
export function checkNoHiddenText(files) {
  const re = /<(\w+)\b[^>]*style=\{\{[^}]*(?:display:\s*["']?none|visibility:\s*["']?hidden)[^}]*\}\}[^>]*>([^<{]*)/g;
  return files
    .filter(({ file }) => !file.startsWith("nextjs/app/explore/"))
    .filter(({ text }) => [...stripComments(text).matchAll(re)].some((m) => m[2].trim().split(/\s+/).filter(Boolean).length >= HIDDEN_PROSE_WORDS))
    .map(({ file }) => `${file}: inline-hidden element holding ${HIDDEN_PROSE_WORDS}+ words of prose (hidden-keyword proxy)`);
}

// Always: the file has at least one dated entry. On a PR: every checkbox line the PR adds carries a date.
export function checkTodoDated(text) {
  return /20\d{2}-\d{2}-\d{2}/.test(text) ? [] : ["GEO_SEO_TODO.md: no dated entry"];
}

export function checkTodoAdded(addedLines) {
  return addedLines
    .filter((l) => /^\s*- \[[ xX]\]/.test(l) && !/20\d{2}-\d{2}-\d{2}/.test(l))
    .map((l) => `GEO_SEO_TODO.md: added checkbox without a date: "${l.trim()}"`);
}

// Bash can bypass the permissions.ask rule, so a PR touching mindfold/ needs an explicit trailer.
export function checkMindfoldTouched(files, bodies) {
  const touched = files.some((f) => f.startsWith("mindfold/"));
  return touched && !bodies.some((b) => /^Mindfold-OK:\s*\S/m.test(b)) ? ["mindfold/ changed without a `Mindfold-OK: <who asked>` trailer in a commit body"] : [];
}

export function checkSubjects(subjects) {
  return subjects.filter((s) => s && !/^(Merge|Revert) /.test(s) && !CONVENTIONAL.test(s)).map((s) => `commit subject is not a Conventional Commit: "${s}"`);
}

// Pure refactors and type-only edits opt out with a `No-test: <reason>` trailer in a commit body.
export function checkTestsWithChange(files, bodies = []) {
  const isTest = (f) => /\.test\.(mjs|ts|tsx)$/.test(f);
  const touchesLib = files.some((f) => /^nextjs\/lib\/.+\.(ts|tsx|mjs)$/.test(f) && !isTest(f) && !f.endsWith(".d.ts"));
  if (!touchesLib || files.some(isTest) || bodies.some((b) => /^No-test:\s*\S/m.test(b))) return [];
  return ["nextjs/lib changed without any *.test.* change (refactor or type-only: add a `No-test: <reason>` trailer)"];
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
  errors.push(...checkCanonicalHelper([...pages, ...walk(path.join(nextRoot, "app"), (p) => p.endsWith("/layout.tsx")).map(read)]));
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
    const changed = git("diff", "--name-only", `${base}...HEAD`);
    const bodies = execFileSync("git", ["log", "--format=%B%x00", `${base}..HEAD`], { cwd: repoRoot, encoding: "utf8" }).split("\0");
    errors.push(...checkTestsWithChange(changed, bodies));
    errors.push(...checkMindfoldTouched(changed, bodies));
    errors.push(...checkTodoAdded(git("diff", "-U0", `${base}...HEAD`, "--", "GEO_SEO_TODO.md").filter((l) => l.startsWith("+") && !l.startsWith("+++")).map((l) => l.slice(1))));
  }
  if (errors.length) {
    console.error(`check-repo-rules: ${errors.length} problem(s)\n` + errors.map((e) => `  - ${e}`).join("\n"));
    process.exit(1);
  }
  console.log("check-repo-rules: ok");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) run();
