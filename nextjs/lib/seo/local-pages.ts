/**
 * seo-p1-2026-11 H010: service plus city landing pages for Miami and South Florida.
 * Site-scope flag: seo_h010. Pages 404 and leave the sitemap and hub when the flag is off.
 * `title` is the core title; the root template adds " | Max Petrusenko", keep <= 43 chars.
 * Only claims the site already makes: remote first, Miami is a seasonal base, onsite work by request.
 * No street address, no ratings: those belong to a verified Google Business Profile, not to this file.
 */
export interface LocalPage {
  slug: string;
  path: string;
  keyword: string;
  city: string;
  title: string;
  description: string;
  h1: string;
  /** 40-60 words, answer first, keyword in the first sentence. */
  answer: string;
  service: string;
  details: Array<{ heading: string; text: string }>;
  faq: Array<{ q: string; a: string }>;
  related: Array<{ href: string; anchor: string }>;
}

const WHERE =
  "Most work is remote and works the same from Miami as from anywhere. I am based in Miami for part of the year, March to June and August to December, so onsite sessions are possible then. Outside those months we meet on video.";

function page(p: Omit<LocalPage, "path">): LocalPage {
  return { ...p, path: `/${p.slug}` };
}

export const localPages: LocalPage[] = [
  page({
    slug: "ai-automation-consultant-miami",
    keyword: "AI automation consultant Miami",
    city: "Miami",
    service: "AI automation consulting",
    title: "AI Automation Consultant Miami",
    description:
      "AI automation consultant in Miami and South Florida: map a repeated process, build it with n8n or Claude Code, and hand it off. Onsite by request.",
    h1: "AI Automation Consultant in Miami",
    answer:
      "An AI automation consultant in Miami can take a repeated business process, write down the steps, build it with n8n, Claude Code, or ChatGPT API integrations, and hand it over documented. I do this remotely for most clients and can meet in person around Miami and South Florida when I am in town.",
    details: [
      { heading: "What I build", text: "Lead routing, follow ups, content scheduling, reporting, and document handling, with error handling and a review point wherever a person should decide." },
      { heading: "Who it suits", text: "Miami and South Florida founders and small teams that want one accountable engineer instead of an agency." },
      { heading: "Where we meet", text: WHERE },
    ],
    faq: [
      { q: "Do you work onsite in Miami?", a: "Yes, by request, during the months I am based in Miami. Discovery and builds are usually remote, with onsite time for kickoff or team training." },
      { q: "How long does a project take?", a: "Simple setups take one to two weeks and custom systems three to six. The timeline is agreed during discovery, before any build starts." },
      { q: "Do you only work with Miami companies?", a: "No. Clients are mostly remote. This page is for people who want a consultant who can also be in the room." },
    ],
    related: [
      { href: "/hire-ai-automation-consultant", anchor: "Hire an AI automation consultant" },
      { href: "/ai-automation-for-small-business", anchor: "AI automation for small business" },
      { href: "/services", anchor: "All AI automation services" },
    ],
  }),
  page({
    slug: "n8n-developer-miami",
    keyword: "n8n developer Miami",
    city: "Miami",
    service: "n8n development",
    title: "n8n Developer in Miami",
    description:
      "n8n developer in Miami and South Florida: new workflows, fixes for broken ones, custom nodes, and a documented handoff. Remote first, onsite by request.",
    h1: "n8n Developer in Miami",
    answer:
      "An n8n developer in Miami builds the workflows that connect your tools, fixes the ones that keep failing, and writes custom nodes when no built-in node fits. I work in your n8n instance, cloud or self-hosted, add retries and alerts, and document the handoff. Remote first, onsite around Miami by request.",
    details: [
      { heading: "What I do in n8n", text: "New workflows, audits of failing runs, TypeScript custom nodes, error branches, and monitoring so the next failure is visible." },
      { heading: "How a job starts", text: "You send the process and the tools involved. I reply with scope and a timeline, then build in a staging copy before touching live workflows." },
      { heading: "Where we meet", text: WHERE },
    ],
    faq: [
      { q: "Can you take over workflows someone else built?", a: "Yes. I start with an audit of recent failed runs and fix causes before adding anything new." },
      { q: "Do I need n8n Cloud or self-hosting?", a: "Either works. I can advise on which fits your data and volume." },
      { q: "Is onsite work possible?", a: "By request, while I am in Miami. Most n8n work does not need it." },
    ],
    related: [
      { href: "/hire-n8n-developer", anchor: "Hire an n8n developer" },
      { href: "/n8n-automation", anchor: "n8n automation consulting overview" },
      { href: "/n8n-vs-zapier", anchor: "n8n vs Zapier" },
    ],
  }),
  page({
    slug: "claude-code-consultant-miami",
    keyword: "Claude Code consultant Miami",
    city: "Miami",
    service: "Claude Code consulting",
    title: "Claude Code Consultant in Miami",
    description:
      "Claude Code consultant in Miami and South Florida: setup, sub-agents, custom skills, and team training for developers. Remote first, onsite by request.",
    h1: "Claude Code Consultant in Miami",
    answer:
      "A Claude Code consultant in Miami sets up Claude Code for your developers: project instructions, sub-agents, custom skills, permissions, and a workflow the whole team can follow. I run setup and training remotely or in person around Miami and South Florida when I am in town.",
    details: [
      { heading: "What setup covers", text: "Repo instructions, sub-agent and skill configuration, permission rules, and how Claude Code fits into your review and test habits." },
      { heading: "Team training", text: "A working session on your own codebase, so the team leaves with tasks they have actually run." },
      { heading: "Where we meet", text: WHERE },
    ],
    faq: [
      { q: "Is this for teams or individuals?", a: "Both. A solo developer usually needs a setup session. A team needs shared conventions and a training session." },
      { q: "Do you train in person?", a: "By request, in Miami and South Florida while I am based here. Video works for everything else." },
      { q: "Do you also build the automations?", a: "Yes. Claude Code setup often leads to n8n or API work, quoted separately." },
    ],
    related: [
      { href: "/claude-code-consultant", anchor: "Claude Code consulting overview" },
      { href: "/hire-ai-automation-consultant", anchor: "Hire an AI automation consultant" },
      { href: "/services", anchor: "All AI automation services" },
    ],
  }),
];

export function getLocalPage(slug: string): LocalPage {
  const found = localPages.find((p) => p.slug === slug);
  if (!found) throw new Error(`Unknown local page: ${slug}`);
  return found;
}
