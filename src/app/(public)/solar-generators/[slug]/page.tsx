import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { publicEquipmentPages } from "../../../../features/equipment/public-equipment";
import { allowsIndexing, publicOrigin } from "../../../../lib/seo/public-metadata";
import { createDraft } from "../../../../features/calculators/draft";
import { encodeShare } from "../../../../features/calculators/transfers";
import { applyEquipment } from "../../../../features/equipment/presets";

type Props = { params: Promise<{ slug: string }> };
async function equipment(params: Props["params"]) {
  const { slug } = await params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 96) return null;
  return (await publicEquipmentPages(slug))[0] ?? null;
}
export async function generateMetadata({ params }: Props) {
  const record = await equipment(params);
  if (!record) return { title: "Equipment not found", robots: { index: false } };
  const index = allowsIndexing && record.editorial.index;
  return {
    title: record.editorial.title,
    description: record.editorial.description,
    alternates: index
      ? { canonical: new URL("/solar-generators/" + record.slug, publicOrigin) }
      : undefined,
    robots: { index, follow: index },
  };
}
export default async function EquipmentPage({ params }: Props) {
  const record = await equipment(params);
  if (!record) notFound();
  const { specification: spec, editorial } = record;
  const draft = applyEquipment(createDraft("runtime"), "primary", spec, record.publication_version);
  const token = encodeShare(draft);
  const structured = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Product",
    name: spec.model,
    brand: { "@type": "Brand", name: spec.manufacturer },
    description: editorial.description,
    ...(spec.modelNumber ? { mpn: spec.modelNumber } : {}),
  }).replace(/</g, "\\u003c");
  return (
    <article className="page-width">
      <h1>{editorial.title}</h1>
      <p>{editorial.description}</p>
      {record.has_image && (
        <Image
          src={"/api/equipment-media/" + record.slug}
          width={480}
          height={480}
          sizes="(max-width: 520px) 90vw, 480px"
          alt={spec.manufacturer + " " + spec.model}
          unoptimized
          className="equipment-product-image"
        />
      )}
      <h2>Verified Nigerian specifications</h2>
      <dl>
        <dt>Nominal battery capacity</dt>
        <dd>{spec.capacityWh} Wh</dd>
        <dt>Continuous AC output</dt>
        <dd>{spec.continuousAcW} W</dd>
        <dt>Verified</dt>
        <dd>
          <time dateTime={spec.verifiedOn}>{spec.verifiedOn}</time>
        </dd>
      </dl>
      {spec.sources.map((source) => (
        <p key={source}>
          <a href={source}>Manufacturer specification</a>
        </p>
      ))}
      <h2>Planning guidance</h2>
      {editorial.guide.split(/\n\s*\n/).map((paragraph, index) => (
        <p key={index}>{paragraph}</p>
      ))}
      {token && (
        <Link className="button" href={"/battery-runtime-calculator#config=" + token}>
          Estimate runtime with this model
        </Link>
      )}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structured }} />
    </article>
  );
}
