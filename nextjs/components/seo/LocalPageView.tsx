import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/seo/JsonLd";
import { generateBreadcrumbSchema, generateWebPageSchema } from "@/lib/seo/structured-data";
import { absoluteUrl, generateMetadata as buildMetadata } from "@/lib/seo/metadata";
import { FLAG, isSiteFlagOn } from "@/lib/seo/flags";
import { getLocalPage } from "@/lib/seo/local-pages";

const EMAIL = "hello@maxpetrusenko.com";

/** Metadata for a local page; the page 404s when seo_h010 is off. */
export function localMetadata(slug: string) {
  const page = getLocalPage(slug);
  return buildMetadata({
    title: page.title,
    description: page.description,
    ogType: "website",
    canonical: absoluteUrl(page.path),
    keywords: [page.keyword],
  });
}

export function LocalPageView({ slug }: { slug: string }) {
  if (!isSiteFlagOn(FLAG.local)) notFound();
  const page = getLocalPage(slug);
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
          { name: "Services", url: "/services" },
          { name: page.h1, url: page.path },
        ])}
      />
      {/* No address or rating on purpose: neither is verified on this site. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "ProfessionalService",
            name: "Max Petrusenko - AI & Automation Consultant",
            url: absoluteUrl(page.path),
            email: EMAIL,
            serviceType: page.service,
            areaServed: [
              { "@type": "City", name: page.city },
              { "@type": "AdministrativeArea", name: "South Florida" },
            ],
          }),
        }}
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
          {page.details.map((d) => (
            <section key={d.heading}>
              <h2 className="font-serif text-2xl font-semibold text-[var(--ink)]">{d.heading}</h2>
              <p className="mt-2 text-[var(--ink-soft)]">{d.text}</p>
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
          <a className="text-[var(--accent-tech)] underline" href={`mailto:${EMAIL}?subject=${subject}`}>
            Email me what you need
          </a>{" "}
          and I will reply with scope and a timeline.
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
