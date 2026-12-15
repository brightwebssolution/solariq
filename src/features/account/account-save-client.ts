import type { CalculatorMode } from "../../content/public-pages";
import type { Draft } from "../calculators/draft";

export async function saveToAccount(draft: Draft, name: string, kind: "calculation" | "plan") {
  const { serializeEditableDraft } = await import("../calculators/transfers");
  const params = new URLSearchParams({ name, kind });
  const response = await fetch("/account/configurations/save?" + params, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: serializeEditableDraft(draft),
  });
  const { message } = await response.json();
  if (!response.ok) throw new Error(message);
  return message as string;
}

export async function importLocalConfiguration(mode: CalculatorMode, title: string) {
  const { restoreDraft } = await import("../calculators/transfers");
  const saved = restoreDraft(localStorage, mode);
  return saved.ok ? saveToAccount(saved.draft, title, "calculation") : saved.message;
}
