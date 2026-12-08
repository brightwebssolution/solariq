import Link from "next/link";
import type { ReactNode } from "react";
import { tools, type PublicSlug } from "../../content/public-pages";
import { allowsIndexing, publicOrigin } from "../../lib/seo/public-metadata";

function StructuredData({
  path,
  title,
  description,
  app,
}: {
  path: string;
  title: string;
  description: string;
  app: boolean;
}) {
  if (!allowsIndexing || !publicOrigin) return null;
  const url = new URL(path, publicOrigin).href;
  const graph = [
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: publicOrigin + "/" },
        { "@type": "ListItem", position: 2, name: title, item: url },
      ],
    },
    ...(app
      ? [
          {
            "@type": "WebApplication",
            name: title,
            description,
            url,
            applicationCategory: "UtilitiesApplication",
            operatingSystem: "Web browser",
            isAccessibleForFree: true,
            publisher: { "@type": "Organization", name: "Bright Webs" },
          },
        ]
      : []),
  ];
  const json = JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(
    /</g,
    "\\u003c",
  );
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}

export function PublicContent({
  slug,
  page,
  app = false,
  children,
}: {
  slug: PublicSlug;
  app?: boolean;
  children?: ReactNode;
  page: { title: string; description: string; sections: readonly (readonly [string, string])[] };
}) {
  const related = tools.filter((tool) => tool.slug !== slug).slice(0, 3);
  return (
    <div className="page-width">
      <StructuredData
        path={"/" + slug}
        title={page.title}
        description={page.description}
        app={app}
      />
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link href="/" prefetch={false}>
          Home
        </Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{page.title}</span>
      </nav>
      <header className="page-intro">
        <h1>{page.title}</h1>
        <p>{page.description}</p>
      </header>
      {children}
      <div className="editorial">
        {page.sections.map(([title, copy]) => (
          <section key={title}>
            <h2>{title}</h2>
            <p>{copy}</p>
          </section>
        ))}
        <nav className="related-links" aria-label="Related resources">
          {related.map((tool) => (
            <Link className="text-link" key={tool.slug} href={"/" + tool.slug} prefetch={false}>
              {tool.title}
            </Link>
          ))}
          {slug !== "how-it-works" ? (
            <Link className="text-link" href="/how-it-works" prefetch={false}>
              Calculation methodology
            </Link>
          ) : null}
        </nav>
      </div>
    </div>
  );
}
