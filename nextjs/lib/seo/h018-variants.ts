/**
 * H018 query mining (flag seo_h018). Long, conversational GSC queries mapped to the pages they
 * land on. Variant adds one question-style H2 with a short answer, phrased like the query.
 * A path absent from this map is control. Pages already in the H001 map are excluded so the
 * two experiments never touch the same page. General guidance only: no stats, no prices,
 * no claims about product behaviour.
 */
export interface MinedQuestion {
  query: string;
  h2: string;
  answer: string;
}

export const minedQuestions: Record<string, MinedQuestion> = {
  "/blog/generative-engine-optimization-beginner-roadmap": {
    query: "what is a practical 90 day roadmap to start generative engine optimization and test what gets cited?",
    h2: "What is a practical 90 day roadmap for generative engine optimization?",
    answer:
      "Spend the first month picking 20 to 30 prompts your buyers ask and recording which sources AI answers cite today. Spend the second month fixing the pages behind those prompts. Spend the third month re-checking the same prompts and keeping the changes that earned citations.",
  },
  "/blog/meditation-neuroscience-architecture": {
    query: "meditation for engineers",
    h2: "Why meditation for engineers?",
    answer:
      "Engineers hold large systems in their heads for hours. A short daily sit trains one skill that carries over: noticing when your attention has drifted and bringing it back on purpose.",
  },
  "/blog/ai-compliance-readiness": {
    query: "ai audit readiness",
    h2: "What does AI audit readiness mean?",
    answer:
      "It means you can show an auditor what your AI system does, what data it touches, who approved changes, and how you review its outputs. Start by writing those four things down for one system.",
  },
  "/blog/bugbot-for-cursor-cost-roi": {
    query: "cursor bugbot pricing",
    h2: "How does Cursor Bugbot pricing work?",
    answer:
      "Check Cursor's pricing page for current plans, because they change. To judge cost, compare the plan price with the review time Bugbot saves your team on pull requests.",
  },
  "/blog/bugbot-for-cursor-fundamentals": {
    query: "cursor bugbot",
    h2: "What is Cursor Bugbot?",
    answer:
      "Cursor Bugbot is a code review tool that reads pull requests and flags likely bugs before a human reviews them. This guide covers how it fits into a review workflow.",
  },
};
