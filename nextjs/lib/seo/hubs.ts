/**
 * seo-p1-2026-11 H007: hub pages that link to every keyword landing page.
 * Site-scope flag: seo_h007. The hub 404s and drops out of sitemap and footer when the flag is off.
 */
import { buyerPages } from "@/lib/seo/buyer-pages";

export interface HubPage {
  path: string;
  title: string;
  description: string;
  h1: string;
  /** 40-60 words, answer first. */
  answer: string;
  /** Slugs of the buyer pages the hub links to, in display order. */
  slugs: string[];
}

export const hubPages: HubPage[] = [
  {
    path: "/services",
    title: "AI Automation Services",
    description:
      "AI automation services from one remote engineer: n8n workflows, small business automation, consulting, and answer engine optimization. Pick the one that fits.",
    h1: "AI Automation Services",
    answer:
      "I offer four AI automation services: n8n workflow development, automation for small businesses, hands-on consulting, and answer engine optimization. Each one has its own page with deliverables, process, and questions. Start with the one closest to your problem, or send me the workflow and I will point you to the right one.",
    slugs: [
      "hire-n8n-developer",
      "ai-automation-for-small-business",
      "hire-ai-automation-consultant",
      "aeo-consulting-services",
    ],
  },
];

export function hubLinks(hub: HubPage) {
  return hub.slugs.map((slug) => {
    const page = buyerPages.find((p) => p.slug === slug);
    if (!page) throw new Error(`Hub ${hub.path} links to unknown buyer page: ${slug}`);
    return page;
  });
}
