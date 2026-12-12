import { PublicContent } from "../../components/layout/public-content";
import { pages, type tools } from "../../content/public-pages";
import { publicMetadata } from "../../lib/seo/public-metadata";
import { readAuthConfig } from "../authentication/config";
import { Calculator } from "./calculator";
import { createDraft } from "./draft";
import { previewBattery } from "./orchestration";

type CalculatorSlug = (typeof tools)[number]["slug"];
function defaultBatteryEnergy(mode: Parameters<typeof createDraft>[0]) {
  if (mode === "solar" || mode === "sizing") return undefined;
  const { fields } = createDraft(mode);
  return [
    previewBattery(fields),
    mode === "compare" ? previewBattery(fields, true) : null,
  ] as const;
}

export function calculatorMetadata(slug: CalculatorSlug) {
  return publicMetadata("/" + slug, pages[slug].title, pages[slug].description);
}
export function CalculatorPage({ slug }: { slug: CalculatorSlug }) {
  const page = pages[slug];
  return (
    <PublicContent page={page} slug={slug} app>
      <Calculator
        mode={page.mode}
        accountPath={readAuthConfig() ? "/" + slug : undefined}
        initialEnergy={defaultBatteryEnergy(page.mode)}
      />
    </PublicContent>
  );
}
