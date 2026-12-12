import { PublicContent } from "../../components/layout/public-content";
import { pages, type tools } from "../../content/public-pages";
import { publicMetadata } from "../../lib/seo/public-metadata";
import { readAuthConfig } from "../authentication/config";
import { Calculator } from "./calculator";

type CalculatorSlug = (typeof tools)[number]["slug"];
export function calculatorMetadata(slug: CalculatorSlug) {
  return publicMetadata("/" + slug, pages[slug].title, pages[slug].description);
}
export function CalculatorPage({ slug }: { slug: CalculatorSlug }) {
  const page = pages[slug];
  return (
    <PublicContent page={page} slug={slug} app>
      <Calculator mode={page.mode} accountPath={readAuthConfig() ? "/" + slug : undefined} />
    </PublicContent>
  );
}
