"use client";

import { useEffect, useState } from "react";
import { tools } from "../../content/public-pages";
import { calculatorLabels } from "./draft";

export function ShareLanding() {
  const [error, setError] = useState("");
  const [target, setTarget] = useState<{ label: string; href: string } | null>(null);
  useEffect(() => {
    let active = true;
    if (!location.hash.startsWith("#config=")) {
      setError("This share link is invalid or too large.");
      return;
    }
    void import("./transfers")
      .then(async ({ decodeShare }) => {
        if (!active) return;
        const fragment = location.hash;
        const result = decodeShare(fragment);
        if (!result.ok) {
          setError(result.message);
          return;
        }
        const { calculateDraft } = await import("./orchestration");
        if (!active) return;
        const checked = calculateDraft(result.draft);
        if (!checked.ok) {
          setError("This configuration failed the calculator checks.");
          return;
        }
        const tool = tools.find(({ mode }) => mode === result.draft.mode);
        if (!tool) {
          setError("The calculator for this link is unavailable.");
          return;
        }
        setTarget({ label: calculatorLabels[result.draft.mode], href: "/" + tool.slug + fragment });
      })
      .catch(() => {
        if (active) setError("The shared configuration could not load.");
      });
    return () => {
      active = false;
    };
  }, []);
  if (error)
    return (
      <p className="form-errors" role="alert">
        {error}
      </p>
    );
  if (!target) return <p role="status">Checking the shared configuration…</p>;
  return (
    <button type="button" className="button primary" onClick={() => location.assign(target.href)}>
      Open {target.label}
    </button>
  );
}
