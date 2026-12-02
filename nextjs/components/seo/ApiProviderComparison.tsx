import Link from "next/link";

const practices = [
  "Keep API keys on the server, never in client code.",
  "Stream long replies so users see output early.",
  "Validate tool or function call arguments before acting on them.",
  "Cache stable prompt prefixes where your provider supports it.",
  "Retry failed calls with backoff and set spend limits.",
];

export function ApiProviderComparison() {
  return (
    <section data-seo-block="api-comparison">
      <h2>Applying these practices to other model APIs</h2>
      <p>
        <strong>Short answer:</strong> the practices in this guide carry over to other model
        providers. Check each vendor&apos;s current documentation for feature support and pricing
        before you choose.
      </p>
      <ul>
        {practices.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>

      <h3>Next steps</h3>
      <p>
        Budgeting an AI build? Read{" "}
        <Link href="/blog/generative-engine-optimization-cost-roi">how to think about cost and ROI</Link>.
        New to research-heavy AI work? Start with the{" "}
        <Link href="/blog/ai-research-biology-beginner-roadmap">beginner roadmap</Link>.
        To talk about your integration, see <Link href="/about">about Max Petrusenko</Link> or the{" "}
        <Link href="/">home page</Link>.
      </p>
    </section>
  );
}
