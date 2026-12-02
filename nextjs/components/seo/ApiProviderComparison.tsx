import Link from "next/link";

/*
 * Sources, checked 2026-12-02 from each vendor's own public docs:
 * OpenAI: https://platform.openai.com/docs/guides/production-best-practices
 *   (org spend alerts and hard spend limits, API keys in env vars or a secret manager,
 *   key expiration and rotation, project service accounts, streaming, batching;
 *   docs nav lists Batch, Prompt caching, Latency optimization, Cost optimization,
 *   Evaluation best practices, Safety best practices, Rate limits, Error codes, Function calling)
 * Anthropic: https://docs.anthropic.com/en/docs/build-with-claude/overview
 *   (Structured outputs constrained to a JSON schema, Streaming, Batch processing "at half
 *   the standard price", Prompt caching, Tool use, Embeddings page in the docs nav)
 * Google: https://ai.google.dev/gemini-api/docs
 *   (Function calling, Structured outputs with JSON Schema, Context caching, Streaming;
 *   no Batch entry seen on the docs home page)
 * No prices, ratings or usage numbers are stated here on purpose.
 */

type Row = { attribute: string; openai: string; anthropic: string; google: string };

const rows: Row[] = [
  {
    attribute: "Streaming responses",
    openai: "Yes, set stream: true",
    anthropic: "Yes, documented",
    google: "Yes, documented",
  },
  {
    attribute: "Tool or function calling",
    openai: "Function calling guide",
    anthropic: "Tool use section",
    google: "Function calling",
  },
  {
    attribute: "Schema-constrained output",
    openai: "Structured output guide",
    anthropic: "Structured outputs (JSON schema)",
    google: "Structured outputs (JSON Schema)",
  },
  {
    attribute: "Prompt or context caching",
    openai: "Prompt caching",
    anthropic: "Prompt caching",
    google: "Context caching",
  },
  {
    attribute: "Batch processing",
    openai: "Batch guide",
    anthropic: "Batch processing, listed at half the standard price",
    google: "Not on the docs home page we checked",
  },
  {
    attribute: "Production guidance",
    openai: "Production best practices, cost and latency optimization, evaluation, safety, rate limits, error codes",
    anthropic: "Best practices link in the docs header",
    google: "Not checked in this run",
  },
];

export function ApiProviderComparison() {
  return (
    <section data-seo-block="api-comparison">
      <h2>OpenAI API Best Practices vs the Claude and Gemini APIs</h2>
      <p>
        <strong>Short answer:</strong> the practices in this guide (keep keys on the server,
        stream long replies, validate tool arguments, cache stable prompt prefixes, retry with
        backoff) carry over to every major provider. The OpenAI API is a sound default if your
        team already uses it. Pick Claude or Gemini when a specific feature below matters more
        than staying on one vendor.
      </p>

      <div style={{ overflowX: "auto" }}>
        <table>
          <caption>Features each vendor documents publicly, checked on 2 December 2026</caption>
          <thead>
            <tr>
              <th scope="col">Attribute</th>
              <th scope="col">OpenAI API</th>
              <th scope="col">Claude API (Anthropic)</th>
              <th scope="col">Gemini API (Google)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.attribute}>
                <th scope="row">{r.attribute}</th>
                <td>{r.openai}</td>
                <td>{r.anthropic}</td>
                <td>{r.google}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Sources:{" "}
        <a href="https://platform.openai.com/docs/guides/production-best-practices" rel="noopener noreferrer">OpenAI production best practices</a>,{" "}
        <a href="https://docs.anthropic.com/en/docs/build-with-claude/overview" rel="noopener noreferrer">Anthropic features overview</a>,{" "}
        <a href="https://ai.google.dev/gemini-api/docs" rel="noopener noreferrer">Gemini API docs</a>.
        A blank or "not checked" cell means we did not confirm it, not that the feature is missing.
        Check current pricing and limits on each vendor's site.
      </p>

      <h3>Who each option suits</h3>
      <ul>
        <li>
          <strong>OpenAI API:</strong> teams that want one vendor guide covering org setup, spend
          limits, key rotation, latency, cost, evaluation and safety in one place.
        </li>
        <li>
          <strong>Claude API:</strong> teams that want schema-constrained output and a batch
          endpoint with the discount stated in the docs.
        </li>
        <li>
          <strong>Gemini API:</strong> teams already on Google tooling that want function calling,
          schema output and context caching from one API.
        </li>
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
