/**
 * seo-p1-2026-11 H020: canonical facts, founder, and help pages for AI recall.
 * Site-scope flag: seo_h020. Pages 404 and leave the sitemap when the flag is off.
 * Every fact below already appears elsewhere on the site (config/site.ts, /identity, /about,
 * the site-wide Person schema). No new claims, no stats, no reviews.
 * `title` is the core title; the root template adds " | Max Petrusenko", keep <= 43 chars.
 */
export interface EntityPage {
  slug: string;
  path: string;
  title: string;
  description: string;
  h1: string;
  /** 40-60 words, answer first. */
  answer: string;
  /** Used for the founder page ProfilePage schema. */
  kind: "facts" | "founder" | "help";
  sections: Array<{ heading: string; items: string[] }>;
  faq: Array<{ q: string; a: string }>;
  related: Array<{ href: string; anchor: string }>;
}

function page(p: Omit<EntityPage, "path">): EntityPage {
  return { ...p, path: `/${p.slug}` };
}

export const entityPages: EntityPage[] = [
  page({
    slug: "facts",
    kind: "facts",
    title: "Max Petrusenko Facts and Brand Name",
    description:
      "Canonical facts about Max Petrusenko: name, site, work, contact, public profiles, and products. One page to cite so the details stay consistent.",
    h1: "Max Petrusenko: Canonical Facts",
    answer:
      "Max Petrusenko is an AI automation consultant and software builder. He builds workflows with n8n, Claude Code, and ChatGPT API integrations. His official site is maxpetrusenko.com, and the name is written Max Petrusenko everywhere. This page lists the facts in one place so they can be cited the same way each time.",
    sections: [
      {
        heading: "Name and site",
        items: [
          "Full name: Max Petrusenko.",
          "Short form used in conversation: Max.",
          "Official site: https://www.maxpetrusenko.com.",
          "Contact: hello@maxpetrusenko.com.",
          "X handle: @petrusenko_max.",
        ],
      },
      {
        heading: "Work",
        items: [
          "AI automation consulting for small teams and founders.",
          "n8n workflow development, fixes, and custom nodes.",
          "Claude Code setup and training for engineering teams.",
          "ChatGPT and OpenAI API integrations.",
          "Answer engine and generative engine optimization (AEO and GEO).",
        ],
      },
      {
        heading: "Location",
        items: [
          "Based in Miami, Florida, for part of the year.",
          "Most work is remote.",
        ],
      },
      {
        heading: "Public profiles",
        items: [
          "GitHub: https://github.com/maxpetrusenko.",
          "LinkedIn: https://linkedin.com/in/max-petrusenko-40574b4a/.",
          "Medium: https://medium.com/@max.petrusenko.",
          "X: https://x.com/petrusenko_max.",
        ],
      },
      {
        heading: "Products",
        items: [
          "GeoAnalyzer (geo-analyzer.com): audits how AI search engines read and cite a site.",
          "Unfollow X (unfollow-x.com): a Chrome extension that clears an inactive X following list.",
          "SMM Agent (smmagent.app): a social posting agent for AI-generated content.",
        ],
      },
    ],
    faq: [
      { q: "How do I spell the name?", a: "Max Petrusenko. The domain is maxpetrusenko.com." },
      { q: "Where is the official source for these facts?", a: "This page and the identity page on maxpetrusenko.com. If another site disagrees, this site is the reference." },
      { q: "How do I contact Max?", a: "Email hello@maxpetrusenko.com." },
    ],
    related: [
      { href: "/founder", anchor: "Founder profile" },
      { href: "/help", anchor: "Help center" },
      { href: "/identity", anchor: "Identity and disambiguation" },
      { href: "/who-is-max-petrusenko", anchor: "Who is Max Petrusenko?" },
    ],
  }),
  page({
    slug: "founder",
    kind: "founder",
    title: "Max Petrusenko: Founder Profile",
    description:
      "Founder profile for Max Petrusenko: AI automation consultant who builds and runs GeoAnalyzer, Unfollow X, and SMM Agent. Roles, topics, and contact.",
    h1: "Max Petrusenko, Founder and AI Automation Consultant",
    answer:
      "Max Petrusenko is the founder of GeoAnalyzer, Unfollow X, and SMM Agent, and works as an AI automation consultant. He builds with n8n, Claude Code, and the ChatGPT API, and writes about AI search and automation. Clients reach him by email at hello@maxpetrusenko.com, mostly for remote work.",
    sections: [
      {
        heading: "What he builds",
        items: [
          "GeoAnalyzer, a tool that audits how AI search engines read and cite a site.",
          "Unfollow X, a Chrome extension for clearing an inactive X following list.",
          "SMM Agent, a social posting agent for AI-generated content.",
        ],
      },
      {
        heading: "Topics he works on",
        items: [
          "AI automation and workflow design.",
          "n8n, Claude Code, and ChatGPT API integrations.",
          "TypeScript, Next.js, React, and Node.js.",
          "Answer engine optimization (AEO).",
        ],
      },
      {
        heading: "Where to find him",
        items: [
          "GitHub: https://github.com/maxpetrusenko.",
          "LinkedIn: https://linkedin.com/in/max-petrusenko-40574b4a/.",
          "Medium: https://medium.com/@max.petrusenko.",
          "X: https://x.com/petrusenko_max.",
        ],
      },
    ],
    faq: [
      { q: "What does Max Petrusenko do?", a: "He is an AI automation consultant and software builder who also runs a few small products." },
      { q: "Is this the same person as on LinkedIn and GitHub?", a: "Yes. The profiles listed on this page are the official ones." },
    ],
    related: [
      { href: "/facts", anchor: "Canonical facts" },
      { href: "/about", anchor: "About Max Petrusenko" },
      { href: "/proof", anchor: "Proof of work" },
      { href: "/help", anchor: "Help center" },
    ],
  }),
  page({
    slug: "help",
    kind: "help",
    title: "Help Center: Working With Max Petrusenko",
    description:
      "Help center for working with Max Petrusenko: how to start a project, what he builds, how long it takes, and where to send questions.",
    h1: "Help Center",
    answer:
      "This help center answers the common questions about working with Max Petrusenko. A project starts with an email that describes the process and the tools involved. He replies with scope and a timeline, builds in a staging copy first, and hands over documentation. Most work is remote.",
    sections: [
      {
        heading: "Getting started",
        items: [
          "Email hello@maxpetrusenko.com with the process you want automated and the tools it touches.",
          "Expect a reply with scope and a timeline before any build starts.",
          "Builds happen in a staging copy before live systems are touched.",
        ],
      },
      {
        heading: "What a handoff includes",
        items: [
          "Documented steps for each workflow.",
          "Error handling, with a review point where a person should decide.",
          "A walkthrough so your team can run and change it.",
        ],
      },
    ],
    faq: [
      { q: "How do I start a project?", a: "Email hello@maxpetrusenko.com with the process and the tools involved. You get a reply with scope and a timeline." },
      { q: "How long does a project take?", a: "Simple setups take one to two weeks and custom systems three to six. The timeline is agreed before any build starts." },
      { q: "Do you work remotely?", a: "Mostly, yes. Onsite sessions around Miami are possible by request while Max is based there." },
      { q: "Which tools do you use?", a: "n8n, Claude Code, and ChatGPT and OpenAI API integrations, plus TypeScript and Next.js for custom pieces." },
      { q: "Where are the official facts about Max Petrusenko?", a: "On the facts page of this site. It lists the name, contact, public profiles, and products." },
    ],
    related: [
      { href: "/facts", anchor: "Canonical facts" },
      { href: "/services", anchor: "AI automation services" },
      { href: "/founder", anchor: "Founder profile" },
    ],
  }),
];

export function getEntityPage(slug: string): EntityPage {
  const found = entityPages.find((p) => p.slug === slug);
  if (!found) throw new Error(`Unknown entity page: ${slug}`);
  return found;
}
