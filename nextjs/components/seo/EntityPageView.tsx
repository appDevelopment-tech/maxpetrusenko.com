import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/seo/JsonLd";
import { generateBreadcrumbSchema, generateWebPageSchema } from "@/lib/seo/structured-data";
import { absoluteUrl, generateMetadata as buildMetadata } from "@/lib/seo/metadata";
import { FLAG, isSiteFlagOn } from "@/lib/seo/flags";
import { getEntityPage } from "@/lib/seo/entity-pages";

/** Metadata for an entity page; the page 404s when seo_h020 is off. */
export function entityMetadata(slug: string) {
  const page = getEntityPage(slug);
  return buildMetadata({
    title: page.title,
    description: page.description,
    ogType: "website",
    canonical: absoluteUrl(page.path),
  });
}

export function EntityPageView({ slug }: { slug: string }) {
  if (!isSiteFlagOn(FLAG.entity)) notFound();
  const page = getEntityPage(slug);
  // The Person node is emitted once, site-wide, by the root layout. Pages here only reference it by name.
  const webPage = generateWebPageSchema({ title: page.title, description: page.description, url: page.path });
  const typed = page.kind === "founder" ? { ...webPage, "@type": "ProfilePage" } : webPage;

  return (
    <>
      <JsonLd type="WebPage" data={typed} />
      <JsonLd
        type="BreadcrumbList"
        data={generateBreadcrumbSchema([
          { name: "Home", url: "/" },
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

        <div className="mt-12 space-y-8">
          {page.sections.map((s) => (
            <section key={s.heading}>
              <h2 className="font-serif text-2xl font-semibold text-[var(--ink)]">{s.heading}</h2>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-[var(--ink-soft)]">
                {s.items.map((item) => (
                  <li key={item}>{item}</li>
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
