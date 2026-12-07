/**
 * seo-p1-2026-11 H008: honest "X vs Y" and "alternatives to X" pages.
 * Site-scope flag: seo_h008. Pages 404 and leave the sitemap when the flag is off.
 * `title` is the core title; the root template adds " | Max Petrusenko", keep <= 43 chars.
 * Build order should follow Search Console: filter queries with COMPARISON_QUERY_REGEX, build the highest impression pages first.
 */
export const COMPARISON_QUERY_REGEX = "\\b(vs|versus|alternatives?|compared? to|comparison|instead of|better than)\\b";

export interface ComparisonPage {
  slug: string;
  path: string;
  keyword: string;
  title: string;
  description: string;
  h1: string;
  /** 40-60 words, answer first, keyword in the first sentence. */
  answer: string;
  table: { headers: string[]; rows: string[][] };
  /** Short honest guidance blocks: when each option is the right call. */
  choose: Array<{ heading: string; points: string[] }>;
  faq: Array<{ q: string; a: string }>;
  related: Array<{ href: string; anchor: string }>;
}

function page(p: Omit<ComparisonPage, "path">): ComparisonPage {
  return { ...p, path: `/${p.slug}` };
}

export const comparisonPages: ComparisonPage[] = [
  page({
    slug: "n8n-vs-zapier",
    keyword: "n8n vs Zapier",
    title: "n8n vs Zapier: Which Fits Your Team",
    description:
      "n8n vs Zapier compared by an engineer who builds on both: hosting, pricing model, integrations, error handling, and when each one is the better call.",
    h1: "n8n vs Zapier",
    answer:
      "n8n vs Zapier comes down to control versus convenience. Zapier is the faster start for non-technical teams with common apps. n8n suits workflows that need branching, code, self-hosting, or tighter cost control at volume. I build on both, so this is a fit guide, not a pitch for one.",
    table: {
      headers: ["", "n8n", "Zapier"],
      rows: [
        ["Hosting", "Self-host or use n8n Cloud", "Hosted only"],
        ["Pricing model", "Cloud plans count executions; self-hosting is your own server cost", "Plans count tasks, so cost grows with step count and volume"],
        ["Integrations", "Large library plus an HTTP node and custom nodes for any API", "Very large library of ready-made app connections"],
        ["Logic and code", "Branching, loops, sub-workflows, JavaScript and Python nodes", "Paths, filters, and code steps, with a simpler editor"],
        ["Setup effort", "More to learn, more you can do", "Quick for common app-to-app tasks"],
        ["Data control", "Data can stay on your own infrastructure", "Data passes through Zapier's cloud"],
      ],
    },
    choose: [
      {
        heading: "Pick Zapier when",
        points: [
          "Your apps all have native Zapier connections and the flows are short",
          "Nobody on the team wants to run or update a server",
          "You need something live this afternoon",
        ],
      },
      {
        heading: "Pick n8n when",
        points: [
          "Workflows branch, loop, or call APIs that have no ready-made connector",
          "Volume makes per-task pricing a concern",
          "Data has to stay on infrastructure you control",
        ],
      },
    ],
    faq: [
      { q: "Is n8n cheaper than Zapier?", a: "Often at higher volume, because self-hosting removes per-task fees. You then pay for the server and the time to maintain it. Check current pricing on both sites before deciding." },
      { q: "Can I move from Zapier to n8n?", a: "Yes, but there is no one-click import. Workflows are rebuilt node by node, which is also a chance to drop steps you no longer need." },
      { q: "Do you only build on n8n?", a: "No. I pick the smallest tool that holds up in production, and sometimes that is Zapier or Make." },
    ],
    related: [
      { href: "/hire-n8n-developer", anchor: "Hire an n8n developer" },
      { href: "/n8n-automation", anchor: "n8n automation consulting overview" },
      { href: "/zapier-alternatives", anchor: "Zapier alternatives" },
    ],
  }),
  page({
    slug: "zapier-alternatives",
    keyword: "Zapier alternatives",
    title: "Zapier Alternatives for Automation Teams",
    description:
      "Zapier alternatives worth a look: n8n, Make, custom code, and a hired builder. Who each one suits, what it costs you in effort, and where it falls short.",
    h1: "Zapier Alternatives",
    answer:
      "Zapier alternatives fall into four groups: n8n for self-hosting and complex logic, Make for visual multi-step scenarios, custom code for full control, and hiring a builder when no one on your team has the time. The right one depends on your volume, your team, and how often the workflow changes.",
    table: {
      headers: ["Option", "Best for", "Trade-off"],
      rows: [
        ["n8n", "Branching workflows, self-hosting, custom API calls", "Steeper learning curve; you maintain it if self-hosted"],
        ["Make", "Visual multi-step scenarios with data mapping", "Another hosted tool with its own pricing model and limits"],
        ["Custom code", "Unusual logic, high volume, strict data rules", "Needs a developer and ongoing upkeep"],
        ["Hire a builder", "Teams that want it working and documented", "Costs money up front; scope must be clear"],
        ["Stay on Zapier", "Short flows between common apps", "Costs grow with task volume"],
      ],
    },
    choose: [
      {
        heading: "Staying put is a fair answer",
        points: [
          "If your Zaps are short, stable, and the bill is fine, switching costs more than it saves",
          "Move only when you hit a real limit: price, logic, or data control",
        ],
      },
      {
        heading: "Look elsewhere when",
        points: [
          "You keep adding steps to work around the editor",
          "The task count on your plan is the main reason you are searching",
          "A workflow touches data you would rather not send through a third-party cloud",
        ],
      },
    ],
    faq: [
      { q: "What is the closest free alternative to Zapier?", a: "Self-hosted n8n is the usual answer. The software is free to run yourself, but you pay for the server and your own time." },
      { q: "Is Make better than Zapier?", a: "Make is often preferred for visual, multi-step data handling. Zapier is often preferred for speed on common apps. Test your actual workflow on both free tiers." },
      { q: "Can you help me switch?", a: "Yes. I audit your current Zaps, rebuild the ones worth keeping, and retire the rest." },
    ],
    related: [
      { href: "/n8n-vs-zapier", anchor: "n8n vs Zapier" },
      { href: "/hire-n8n-developer", anchor: "Hire an n8n developer" },
      { href: "/ai-automation-for-small-business", anchor: "AI automation for small business" },
    ],
  }),
  page({
    slug: "max-petrusenko-alternatives",
    keyword: "Max Petrusenko alternatives",
    title: "Max Petrusenko Alternatives: Other Options",
    description:
      "Alternatives to hiring Max Petrusenko for AI automation: an agency, an in-house hire, a marketplace freelancer, or doing it yourself. Honest trade-offs.",
    h1: "Max Petrusenko Alternatives",
    answer:
      "Max Petrusenko alternatives for AI automation work include an agency, an in-house hire, a marketplace freelancer, and building it yourself. I am one remote engineer, which suits clear, bounded projects. Larger programs, round-the-clock support, or work that needs a whole team are often better served elsewhere.",
    table: {
      headers: ["Option", "Best for", "Trade-off"],
      rows: [
        ["Max Petrusenko", "Bounded builds with one accountable engineer, documented handoff", "One person, so limited capacity and no 24/7 coverage"],
        ["Agency", "Large programs needing design, project management, and several roles", "Higher cost and more layers between you and the builder"],
        ["In-house hire", "Ongoing automation work across the company", "Slow to hire; fixed salary whether or not there is work"],
        ["Marketplace freelancer", "Small, well-defined tasks at a low entry price", "Quality varies; you vet the person yourself"],
        ["Do it yourself", "Simple flows and a team that likes to learn the tools", "Your time, and mistakes land in production"],
      ],
    },
    choose: [
      {
        heading: "I am a good fit when",
        points: [
          "You can describe the process and share access to the tools",
          "You want a working handoff, not a long dependency",
          "A single remote engineer can cover the scope",
        ],
      },
      {
        heading: "Choose another route when",
        points: [
          "You need a team, on-call support, or compliance paperwork I do not offer",
          "The work is a full platform migration",
          "You already have a developer who can build it in a few days",
        ],
      },
    ],
    faq: [
      { q: "Why publish a page that sends people elsewhere?", a: "Because a wrong-fit project wastes your money and my time. A clear list of who I suit and who I do not saves both." },
      { q: "What should I ask any builder before hiring?", a: "Ask for a written scope, a timeline, who owns the accounts, how errors are surfaced, and what documentation you get at handoff." },
      { q: "Where do I see what I build?", a: "The AI automation page lists each offer, and the case studies show finished work." },
    ],
    related: [
      { href: "/tech/ai-automation", anchor: "AI automation services" },
      { href: "/hire-ai-automation-consultant", anchor: "Hire an AI automation consultant" },
      { href: "/tech/case-studies", anchor: "Automation case studies" },
    ],
  }),
];

export function getComparisonPage(slug: string): ComparisonPage {
  const found = comparisonPages.find((p) => p.slug === slug);
  if (!found) throw new Error(`Unknown comparison page: ${slug}`);
  return found;
}
