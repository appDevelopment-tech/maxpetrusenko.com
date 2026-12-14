import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/seo/JsonLd";
import { generateBreadcrumbSchema, generateWebPageSchema } from "@/lib/seo/structured-data";
import { absoluteUrl, generateMetadata as buildMetadata } from "@/lib/seo/metadata";
import { FLAG, isSiteFlagOn } from "@/lib/seo/flags";
import { hubLinks, hubPages } from "@/lib/seo/hubs";
import { localPages } from "@/lib/seo/local-pages";

const hub = hubPages[0];

export const metadata = buildMetadata({
  title: hub.title,
  description: hub.description,
  ogType: "website",
  canonical: absoluteUrl(hub.path),
  keywords: ["ai automation services"],
});

export default function Page() {
  if (!isSiteFlagOn(FLAG.hubs)) notFound();
  const pages = hubLinks(hub);

  return (
    <>
      <JsonLd
        type="WebPage"
        data={generateWebPageSchema({ title: hub.title, description: hub.description, url: hub.path })}
      />
      <JsonLd
        type="BreadcrumbList"
        data={generateBreadcrumbSchema([
          { name: "Home", url: "/" },
          { name: hub.h1, url: hub.path },
        ])}
      />
      <article className="mx-auto w-full max-w-[760px] px-4 py-28 md:px-6 md:py-32">
        <h1 className="font-serif text-[clamp(2.1rem,4.4vw,3.25rem)] font-bold leading-[1.08] tracking-tight text-[var(--ink)]">
          {hub.h1}
        </h1>
        <p className="mt-5 text-[1.05rem] leading-relaxed text-[var(--ink-soft)]">{hub.answer}</p>
        <ul className="mt-10 grid gap-4">
          {pages.map((p) => (
            <li key={p.slug} className="card" style={{ padding: "20px", borderLeft: "4px solid var(--accent-tech)" }}>
              <h2 className="font-serif text-xl font-semibold text-[var(--ink)]">
                <Link href={p.path}>{p.h1}</Link>
              </h2>
              <p className="mt-1 text-[var(--muted)]">{p.buyer}</p>
            </li>
          ))}
        </ul>
        {isSiteFlagOn(FLAG.local) && (
          <section className="mt-12">
            <h2 className="font-serif text-xl font-semibold text-[var(--ink)]">In Miami and South Florida</h2>
            <ul className="mt-3 space-y-1">
              {localPages.map((p) => (
                <li key={p.slug}>
                  <Link className="text-[var(--accent-tech)] underline" href={p.path}>
                    {p.h1}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <p className="mt-10 text-[var(--ink-soft)]">
          Looking for write-ups instead? Browse the <Link className="text-[var(--accent-tech)] underline" href="/blog/topics">blog topics</Link>.
        </p>
      </article>
    </>
  );
}
