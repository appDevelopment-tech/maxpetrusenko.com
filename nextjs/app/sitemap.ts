import { MetadataRoute } from "next";
import { promises as fs } from "node:fs";
import path from "node:path";
import { siteConfig } from "@/config/site";
import { fetchArticles } from "@/lib/cms/articles";
import { shouldIndexBlogTagPage } from "@/lib/cms/legacy-blog-compat";
import { getProjects } from "@/lib/cms/projects";
import { getCaseStudies } from "@/lib/cms/case-studies";
import { FLAG, isSiteFlagOn } from "@/lib/seo/flags";
import { buyerPages } from "@/lib/seo/buyer-pages";
import { hubPages } from "@/lib/seo/hubs";
import { comparisonPages } from "@/lib/seo/comparison-pages";
import { localPages } from "@/lib/seo/local-pages";
import { entityPages } from "@/lib/seo/entity-pages";

function getValidDate(value?: string | null): Date | null {
  if (!value) return null;

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function getLatestDate(dates: Array<Date | null | undefined>, fallback: Date): Date {
  const validDates = dates.filter((date): date is Date => date instanceof Date && !Number.isNaN(date.getTime()));

  if (validDates.length === 0) return fallback;

  return validDates.reduce((latest, current) => (current > latest ? current : latest));
}

function tagToSlug(tag: string): string {
  return tag.trim().toLowerCase().replace(/\s+/g, "-");
}

async function getFileLastModified(filePath: string): Promise<Date | null> {
  try {
    const stats = await fs.stat(filePath);
    return stats.mtime;
  } catch {
    return null;
  }
}

function routeToPageFile(appDir: string, route: string): string {
  if (route === "/") {
    return path.join(appDir, "page.tsx");
  }

  return path.join(appDir, route.replace(/^\//, ""), "page.tsx");
}

async function getRouteLastModified(
  appDir: string,
  route: string,
  fallback: Date,
  extraFiles: string[] = []
): Promise<Date> {
  const routeFile = routeToPageFile(appDir, route);
  const dates = await Promise.all([
    getFileLastModified(routeFile),
    ...extraFiles.map((file) => getFileLastModified(file)),
  ]);

  return getLatestDate(dates, fallback);
}

/**
 * Dynamic sitemap generation
 *
 * Generates a sitemap with all static pages plus dynamic content:
 * - Static pages (home, links, tech, about, etc.)
 * - Blog archive entries (Medium mirrors)
 * - Project pages
 * - Tag pages
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = siteConfig.url;
  const appDir = path.join(process.cwd(), "app");
  const cmsDir = path.join(process.cwd(), "lib", "cms");

  const fallbackLastModified =
    (await getFileLastModified(path.join(appDir, "sitemap.ts"))) ??
    new Date("2026-01-01T00:00:00.000Z");

  // Dynamic: Blog archive pages (exclude local route-first articles)
  const articles = await fetchArticles();
  const latestArticleDate = getLatestDate(
    articles.map((article) => getValidDate(article.publishedAt)),
    fallbackLastModified
  );
  const canonicalBlogArticles = articles.filter((article) => article.link.startsWith("/blog/"));
  const tagPagesBySlug = new Map<string, { count: number; lastModified: Date }>();

  for (const article of articles) {
    const articleLastModified = getValidDate(article.publishedAt) ?? latestArticleDate;

    // Tag pages are only listed for tags backed by local articles: Medium-only tags come and go with the RSS
    // fetch, and those tag URLs answered 308/503/404 in the sitemap.
    if (!article.link.startsWith("/")) continue;

    for (const tag of article.tags) {
      const slug = tagToSlug(tag);
      if (!slug) continue;

      const existing = tagPagesBySlug.get(slug);
      if (!existing) {
        tagPagesBySlug.set(slug, {
          count: 1,
          lastModified: articleLastModified,
        });
        continue;
      }

      tagPagesBySlug.set(slug, {
        count: existing.count + 1,
        lastModified: getLatestDate([existing.lastModified, articleLastModified], articleLastModified),
      });
    }
  }

  // Static pages
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: await getRouteLastModified(appDir, "/", fallbackLastModified),
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${baseUrl}/links`,
      lastModified: await getRouteLastModified(appDir, "/links", fallbackLastModified),
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/ailab`,
      lastModified: await getRouteLastModified(appDir, "/ailab", fallbackLastModified, [
        path.join(appDir, "ailab", "nadia", "page.tsx"),
        path.join(appDir, "ailab", "six-pendulum-cartpole", "page.tsx"),
      ]),
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${baseUrl}/ailab/six-pendulum-cartpole`,
      lastModified: await getRouteLastModified(appDir, "/ailab/six-pendulum-cartpole", fallbackLastModified, [
        path.join(appDir, "ailab", "six-pendulum-cartpole", "SixPendulumCartpoleLab.tsx"),
      ]),
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${baseUrl}/tech`,
      lastModified: await getRouteLastModified(appDir, "/tech", fallbackLastModified),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/about`,
      lastModified: await getRouteLastModified(appDir, "/about", fallbackLastModified),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/privacy-policy`,
      lastModified: await getRouteLastModified(appDir, "/privacy-policy", fallbackLastModified),
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${baseUrl}/terms-of-service`,
      lastModified: await getRouteLastModified(appDir, "/terms-of-service", fallbackLastModified),
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${baseUrl}/mindfold/events`,
      lastModified: await getRouteLastModified(appDir, "/mindfold/events", fallbackLastModified),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/blog`,
      lastModified: getLatestDate(
        [
          await getRouteLastModified(appDir, "/blog", fallbackLastModified, [path.join(cmsDir, "articles.ts")]),
          latestArticleDate,
        ],
        fallbackLastModified
      ),
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/blog/topics`,
      lastModified: getLatestDate(
        [
          await getRouteLastModified(appDir, "/blog/topics", fallbackLastModified, [
            path.join(cmsDir, "articles.ts"),
            path.join(cmsDir, "article-backlog.ts"),
          ]),
          latestArticleDate,
        ],
        fallbackLastModified
      ),
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/blog/consciousness-tech`,
      lastModified: await getRouteLastModified(appDir, "/blog/consciousness-tech", fallbackLastModified, [
        path.join(cmsDir, "articles.ts"),
        path.join(cmsDir, "article-backlog.ts"),
      ]),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/consciousness-assistant`,
      lastModified: await getRouteLastModified(appDir, "/consciousness-assistant", fallbackLastModified, [
        path.join(appDir, "api", "consciousness", "route.ts"),
      ]),
      changeFrequency: "weekly",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/socialmedia`,
      lastModified: await getRouteLastModified(appDir, "/socialmedia", fallbackLastModified, [
        path.join(appDir, "api", "social-posts", "route.ts"),
      ]),
      changeFrequency: "daily",
      priority: 0.5,
    },
    {
      url: `${baseUrl}/proof`,
      lastModified: await getRouteLastModified(appDir, "/proof", fallbackLastModified),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/identity`,
      lastModified: await getRouteLastModified(appDir, "/identity", fallbackLastModified),
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${baseUrl}/who-is-max-petrusenko`,
      lastModified: await getRouteLastModified(appDir, "/who-is-max-petrusenko", fallbackLastModified),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/max-petrusenko-ai-automation`,
      lastModified: await getRouteLastModified(appDir, "/max-petrusenko-ai-automation", fallbackLastModified),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/max-petrusenko-aeo-geo`,
      lastModified: await getRouteLastModified(appDir, "/max-petrusenko-aeo-geo", fallbackLastModified),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/max-petrusenko-somatic`,
      lastModified: await getRouteLastModified(appDir, "/max-petrusenko-somatic", fallbackLastModified),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/max-petrusenko-mindfold`,
      lastModified: await getRouteLastModified(appDir, "/max-petrusenko-mindfold", fallbackLastModified),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    // /max-petrusenko-reviews is noindex (GSC: crawled, not indexed; thin self-reviewed testimonials), so it stays out of the sitemap.
    {
      url: `${baseUrl}/ai-consulting-reddit`,
      lastModified: await getRouteLastModified(appDir, "/ai-consulting-reddit", fallbackLastModified),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/tech/ai-automation`,
      lastModified: await getRouteLastModified(appDir, "/tech/ai-automation", fallbackLastModified),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/tech/case-studies`,
      lastModified: await getRouteLastModified(appDir, "/tech/case-studies", fallbackLastModified, [
        path.join(cmsDir, "case-studies.ts"),
      ]),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/tech/articles`,
      lastModified: await getRouteLastModified(appDir, "/tech/articles", fallbackLastModified),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/tech/case-studies/claude-code-automation`,
      lastModified: await getRouteLastModified(
        appDir,
        "/tech/case-studies/claude-code-automation",
        fallbackLastModified,
        [path.join(cmsDir, "case-studies.ts")]
      ),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    // Tech articles
    {
      url: `${baseUrl}/tech/articles/claude-code-setup`,
      lastModified: await getRouteLastModified(appDir, "/tech/articles/claude-code-setup", fallbackLastModified),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/tech/articles/bitcoin-as-strong-money`,
      lastModified: await getRouteLastModified(
        appDir,
        "/tech/articles/bitcoin-as-strong-money",
        fallbackLastModified
      ),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/tech/articles/n8n-workflow-automation`,
      lastModified: await getRouteLastModified(
        appDir,
        "/tech/articles/n8n-workflow-automation",
        fallbackLastModified
      ),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/tech/articles/chatgpt-api-integration`,
      lastModified: await getRouteLastModified(
        appDir,
        "/tech/articles/chatgpt-api-integration",
        fallbackLastModified
      ),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/tech/articles/answer-engine-optimization-aeo`,
      lastModified: await getRouteLastModified(
        appDir,
        "/tech/articles/answer-engine-optimization-aeo",
        fallbackLastModified
      ),
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/tech/articles/generative-ai-score-websites`,
      lastModified: await getRouteLastModified(
        appDir,
        "/tech/articles/generative-ai-score-websites",
        fallbackLastModified
      ),
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/tech/articles/seo-is-dead`,
      lastModified: await getRouteLastModified(appDir, "/tech/articles/seo-is-dead", fallbackLastModified),
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/tech/articles/generative-engine-optimization-geo`,
      lastModified: await getRouteLastModified(
        appDir,
        "/tech/articles/generative-engine-optimization-geo",
        fallbackLastModified
      ),
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/tech/articles/openclaw-installation-playbook`,
      lastModified: await getRouteLastModified(
        appDir,
        "/tech/articles/openclaw-installation-playbook",
        fallbackLastModified
      ),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    // Somatic cluster
    {
      url: `${baseUrl}/somatic`,
      lastModified: await getRouteLastModified(appDir, "/somatic", fallbackLastModified),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/somatic/approach`,
      lastModified: await getRouteLastModified(appDir, "/somatic/approach", fallbackLastModified),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/somatic/modalities`,
      lastModified: await getRouteLastModified(appDir, "/somatic/modalities", fallbackLastModified),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/somatic/training`,
      lastModified: await getRouteLastModified(appDir, "/somatic/training", fallbackLastModified),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    // Performance bridge
    {
      url: `${baseUrl}/performance`,
      lastModified: await getRouteLastModified(appDir, "/performance", fallbackLastModified),
      changeFrequency: "weekly",
      priority: 0.8,
    },
  ];

  // seo-p1-2026-11 H021: indexable pages that were missing from the sitemap.
  if (isSiteFlagOn(FLAG.indexing)) {
    for (const route of ["/ai-workflow-automation", "/claude-code-consultant", "/n8n-automation"]) {
      staticPages.push({
        url: `${baseUrl}${route}`,
        lastModified: await getRouteLastModified(appDir, route, fallbackLastModified),
        changeFrequency: "monthly",
        priority: 0.8,
      });
    }
  }

  // seo-p1-2026-11 H006: buyer-intent landing pages exist only while the flag is on.
  if (isSiteFlagOn(FLAG.buyerPages)) {
    for (const page of buyerPages) {
      staticPages.push({
        url: `${baseUrl}${page.path}`,
        lastModified: await getRouteLastModified(appDir, page.path, fallbackLastModified, [
          path.join(process.cwd(), "lib", "seo", "buyer-pages.ts"),
        ]),
        changeFrequency: "monthly",
        priority: 0.8,
      });
    }
  }

  // seo-p1-2026-11 H007: service hub pages exist only while the flag is on.
  if (isSiteFlagOn(FLAG.hubs)) {
    for (const hub of hubPages) {
      staticPages.push({
        url: `${baseUrl}${hub.path}`,
        lastModified: await getRouteLastModified(appDir, hub.path, fallbackLastModified, [
          path.join(process.cwd(), "lib", "seo", "hubs.ts"),
          path.join(process.cwd(), "lib", "seo", "buyer-pages.ts"),
        ]),
        changeFrequency: "monthly",
        priority: 0.8,
      });
    }
  }

  // seo-p1-2026-11 H008: comparison and alternatives pages exist only while the flag is on.
  if (isSiteFlagOn(FLAG.comparisons)) {
    for (const page of comparisonPages) {
      staticPages.push({
        url: `${baseUrl}${page.path}`,
        lastModified: await getRouteLastModified(appDir, page.path, fallbackLastModified, [
          path.join(process.cwd(), "lib", "seo", "comparison-pages.ts"),
        ]),
        changeFrequency: "monthly",
        priority: 0.7,
      });
    }
  }

  // seo-p1-2026-11 H010: service plus city pages exist only while the flag is on.
  if (isSiteFlagOn(FLAG.local)) {
    for (const page of localPages) {
      staticPages.push({
        url: `${baseUrl}${page.path}`,
        lastModified: await getRouteLastModified(appDir, page.path, fallbackLastModified, [
          path.join(process.cwd(), "lib", "seo", "local-pages.ts"),
        ]),
        changeFrequency: "monthly",
        priority: 0.7,
      });
    }
  }

  // seo-p1-2026-11 H020: facts, founder, and help pages exist only while the flag is on.
  if (isSiteFlagOn(FLAG.entity)) {
    for (const page of entityPages) {
      staticPages.push({
        url: `${baseUrl}${page.path}`,
        lastModified: await getRouteLastModified(appDir, page.path, fallbackLastModified, [
          path.join(process.cwd(), "lib", "seo", "entity-pages.ts"),
        ]),
        changeFrequency: "monthly",
        priority: 0.7,
      });
    }
  }

  // Dynamic: Projects
  const projects = await getProjects();
  const projectRouteLastModified = getLatestDate(
    [
      await getFileLastModified(path.join(appDir, "tech", "[slug]", "page.tsx")),
      await getFileLastModified(path.join(cmsDir, "projects.ts")),
    ],
    fallbackLastModified
  );

  const projectPages: MetadataRoute.Sitemap = projects.map((project) => ({
    url: `${baseUrl}/tech/${project.slug}`,
    lastModified: projectRouteLastModified,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  // Dynamic: Case Studies (individual pages)
  const caseStudies = getCaseStudies();
  const caseStudyRouteLastModified = getLatestDate(
    [
      await getFileLastModified(path.join(appDir, "tech", "case-studies", "[id]", "page.tsx")),
      await getFileLastModified(path.join(cmsDir, "case-studies.ts")),
    ],
    fallbackLastModified
  );

  const caseStudyPages: MetadataRoute.Sitemap = caseStudies.map((cs) => ({
    url: `${baseUrl}/tech/case-studies/${cs.id}`,
    lastModified: caseStudyRouteLastModified,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  const blogArticlePages: MetadataRoute.Sitemap = canonicalBlogArticles.map((article) => ({
    url: `${baseUrl}${article.link}`,
    lastModified: getValidDate(article.publishedAt) ?? latestArticleDate,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  const blogTagPages: MetadataRoute.Sitemap = Array.from(tagPagesBySlug.entries())
    .filter(([, entry]) => shouldIndexBlogTagPage(entry.count))
    .map(([tagSlug, entry]) => ({
      url: `${baseUrl}/blog/tag/${tagSlug}`,
      lastModified: entry.lastModified,
      changeFrequency: "weekly" as const,
      priority: 0.5,
    }));

  const normalizeUrl = (url: string) =>
    url.endsWith("/") && url !== baseUrl ? url.slice(0, -1) : url;

  const seen = new Set<string>();
  const allPages = [...staticPages, ...blogArticlePages, ...blogTagPages, ...projectPages, ...caseStudyPages];

  return allPages.reduce<MetadataRoute.Sitemap>((acc, page) => {
    const normalizedUrl = normalizeUrl(page.url);
    if (seen.has(normalizedUrl)) {
      return acc;
    }
    seen.add(normalizedUrl);
    acc.push({ ...page, url: normalizedUrl });
    return acc;
  }, []);
}
