import { notFound } from "next/navigation";
import { PublicContent } from "../../../components/layout/public-content";
import { pages, isPublicSlug } from "../../../content/public-pages";
import { CatalogGuide } from "../../../features/appliances/catalog-guide";
import { publicMetadata } from "../../../lib/seo/public-metadata";

export const dynamicParams = false;
type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return Object.keys(pages)
    .filter((slug) => isPublicSlug(slug) && !("mode" in pages[slug]))
    .map((slug) => ({ slug }));
}
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  if (!isPublicSlug(slug)) return {};
  const page = pages[slug];
  return publicMetadata("/" + slug, page.title, page.description);
}
export default async function EditorialPage({ params }: Props) {
  const { slug } = await params;
  if (!isPublicSlug(slug) || "mode" in pages[slug]) notFound();
  return (
    <PublicContent slug={slug} page={pages[slug]}>
      {slug === "appliance-wattage-guide" ? <CatalogGuide /> : null}
    </PublicContent>
  );
}
