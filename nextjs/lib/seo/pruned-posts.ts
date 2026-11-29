import { PRUNED_POSTS as pruned } from "@/lib/seo/pruned-posts-data";

/**
 * Thin or old posts removed from the site (see pruned-posts-data.ts). `gone` paths answer
 * HTTP 410, `redirects` answer HTTP 301 to the best related live page. Both lists also
 * drop the posts from the generated article set, sitemap, tag and topic pages.
 */
export type PrunedDecision = { type: "gone" } | { type: "redirect"; to: string };

const GONE = new Set<string>(pruned.gone);
const REDIRECTS = new Map<string, string>(Object.entries(pruned.redirects));

function normalize(pathname: string): string {
  return (pathname.replace(/\/+$/, "") || "/").toLowerCase();
}

export function prunedDecision(pathname: string): PrunedDecision | null {
  const key = normalize(pathname);
  const to = REDIRECTS.get(key);
  if (to) return { type: "redirect", to };
  if (GONE.has(key)) return { type: "gone" };
  return null;
}

export function isPrunedPath(pathname: string): boolean {
  return prunedDecision(pathname) !== null;
}
