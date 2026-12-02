import Link from "next/link";

const practices = [
  {
    title: "Stream responses",
    body: "Stream long completions to the client so users see output early, and handle a dropped stream by retrying or showing the partial text.",
  },
  {
    title: "Make retries idempotent",
    body: "Retry only transient failures (timeouts, rate limits, 5xx). Attach your own request ID so a retried call that already succeeded does not repeat a side effect such as a write or an email.",
  },
  {
    title: "Add evals and regression tests",
    body: "Keep a small fixed set of real prompts with expected properties. Run it on every prompt or model change so a silent quality drop shows up before users see it.",
  },
  {
    title: "Log requests and cost",
    body: "Record model, token counts, latency and a request ID per call, without logging secrets or personal data, so you can debug failures and track spend.",
  },
];

export function OpenAiApiBestPractices() {
  return (
    <section data-seo-block="openai-api-best-practices">
      <h2>OpenAI API best practices beyond the basics</h2>
      <p>
        <strong>Short answer:</strong> for a production OpenAI API integration, stream responses,
        make retries idempotent, run evals on every prompt or model change, and log cost per
        request. These sit on top of the key handling, function calling and caching practices
        covered above.
      </p>
      <ul>
        {practices.map((p) => (
          <li key={p.title}>
            <strong>{p.title}.</strong> {p.body}
          </li>
        ))}
      </ul>

      <h3>Related</h3>
      <p>
        Wiring the API into a workflow? See{" "}
        <Link href="/tech/articles/n8n-workflow-automation">n8n workflow automation</Link> or{" "}
        <Link href="/tech/articles/claude-code-setup">setting up Claude Code</Link>. To get help
        with your build, browse the <Link href="/services">services</Link>.
      </p>
    </section>
  );
}
