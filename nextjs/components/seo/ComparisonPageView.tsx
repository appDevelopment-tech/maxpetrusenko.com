import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/seo/JsonLd";
import { generateBreadcrumbSchema, generateWebPageSchema } from "@/lib/seo/structured-data";
import { absoluteUrl, generateMetadata as buildMetadata } from "@/lib/seo/metadata";
import { FLAG, isSiteFlagOn } from "@/lib/seo/flags";
import { getComparisonPage } from "@/lib/seo/comparison-pages";

const EMAIL = "hello@maxpetrusenko.com";

/** Metadata for a comparison page; the page 404s when seo_h008 is off. */
export function comparisonMetadata(slug: string) {
  const page = getComparisonPage(slug);
  return buildMetadata({
    title: page.title,
    description: page.description,
    ogType: "website",
    canonical: absoluteUrl(page.path),
    keywords: [page.keyword],
  });
}

export function ComparisonPageView({ slug }: { slug: string }) {
  if (!isSiteFlagOn(FLAG.comparisons)) notFound();
  const page = getComparisonPage(slug);
  const subject = encodeURIComponent(page.keyword);

  return (
    <>
      <JsonLd
        type="WebPage"
        data={generateWebPageSchema({ title: page.title, description: page.description, url: page.path })}
      />
      <JsonLd
        type="BreadcrumbList"
        data={generateBreadcrumbSchema([
          { name: "Home", url: "/" },
          { name: "Tech", url: "/tech" },
          { name: page.h1, url: page.path },
        ])}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: page.faq.map((item) => ({
              "@type": "Question",
              name: item.q,
              acceptedAnswer: { "@type": "Answer", text: item.a },
            })),
          }),
        }}
      />

      <article className="mx-auto w-full max-w-[760px] px-4 py-28 md:px-6 md:py-32">
        <h1 className="font-serif text-[clamp(2.1rem,4.4vw,3.25rem)] font-bold leading-[1.08] tracking-tight text-[var(--ink)]">
          {page.h1}
        </h1>
        <p className="mt-5 text-[1.05rem] leading-relaxed text-[var(--ink-soft)]">{page.answer}</p>

        <h2 className="mt-14 font-serif text-2xl font-semibold text-[var(--ink)]">Side by side</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-[0.95rem] text-[var(--ink-soft)]">
            <thead>
              <tr>
                {page.table.headers.map((h, i) => (
                  <th key={i} scope="col" className="border-b border-[var(--ink-soft)]/30 px-3 py-2 font-semibold text-[var(--ink)]">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {page.table.rows.map((row) => (
                <tr key={row[0]}>
                  {row.map((cell, i) =>
                    i === 0 ? (
                      <th key={i} scope="row" className="border-b border-[var(--ink-soft)]/15 px-3 py-2 align-top font-semibold text-[var(--ink)]">
                        {cell}
                      </th>
                    ) : (
                      <td key={i} className="border-b border-[var(--ink-soft)]/15 px-3 py-2 align-top">
                        {cell}
                      </td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-14 grid gap-8 sm:grid-cols-2">
          {page.choose.map((block) => (
            <section key={block.heading}>
              <h2 className="font-serif text-xl font-semibold text-[var(--ink)]">{block.heading}</h2>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-[var(--ink-soft)]">
                {block.points.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <h2 className="mt-14 font-serif text-2xl font-semibold text-[var(--ink)]">Questions</h2>
        <dl className="mt-4 space-y-5">
          {page.faq.map((item) => (
            <div key={item.q}>
              <dt className="font-semibold text-[var(--ink)]">{item.q}</dt>
              <dd className="mt-1 text-[var(--ink-soft)]">{item.a}</dd>
            </div>
          ))}
        </dl>

        <p className="mt-10 text-[var(--ink-soft)]">
          Unsure which fits?{" "}
          <a className="text-[var(--accent-tech)] underline" href={`mailto:${EMAIL}?subject=${subject}`}>
            Send me the workflow
          </a>{" "}
          and I will say which route I would take, even if it is not mine.
        </p>

        <nav aria-label="Related" className="mt-14">
          <h2 className="font-serif text-xl font-semibold text-[var(--ink)]">Related</h2>
          <ul className="mt-3 space-y-1">
            {page.related.map((r) => (
              <li key={r.href}>
                <Link className="text-[var(--accent-tech)] underline" href={r.href}>
                  {r.anchor}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </article>
    </>
  );
}
