"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Draft } from "../calculators/draft";
import { mergeCatalog } from "./catalog";
import { applyEquipment, equipmentModified } from "./presets";
import { starterCatalog } from "./starter";

const cacheKey = "solariq.equipment-catalog.v1";

function useCatalog() {
  const [state, setState] = useState({ catalog: starterCatalog, stale: false });
  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      let cached = starterCatalog;
      try {
        const raw = localStorage.getItem(cacheKey);
        if (raw && raw.length <= 262144) {
          const entry = JSON.parse(raw);
          cached = mergeCatalog(starterCatalog, entry.snapshot);
          if (cached !== starterCatalog) setState({ catalog: cached, stale: true });
        }
      } catch {
        // The starter catalog remains available when storage is disabled.
      }
      try {
        const response = await fetch("/api/equipment-catalog", {
          signal: controller.signal,
          credentials: "omit",
        });
        if (!response.ok || response.status === 204) return;
        const text = await response.text();
        if (text.length > 262144 || controller.signal.aborted) return;
        const snapshot: unknown = JSON.parse(text);
        const catalog = mergeCatalog(starterCatalog, snapshot);
        if (catalog === starterCatalog || catalog.version < cached.version) return;
        setState({ catalog, stale: false });
        localStorage.setItem(cacheKey, JSON.stringify({ snapshot }));
      } catch {
        // The existing catalog is still usable offline.
      }
    })();
    return () => controller.abort();
  }, []);
  return state;
}

export function EquipmentPicker({
  draft,
  side,
  change,
}: {
  draft: Draft;
  side: "primary" | "secondary";
  change: (draft: Draft) => void;
}) {
  const [search, setSearch] = useState("");
  const { catalog, stale } = useCatalog();
  const reference = draft.equipment?.[side];
  const current = catalog.records.find((record) => record.id === reference?.id);
  const matching = catalog.records.filter(
    (record) =>
      record.id === current?.id ||
      search
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .every((term) =>
          [record.manufacturer, record.series, record.model, record.modelNumber]
            .join(" ")
            .toLowerCase()
            .includes(term),
        ),
  );
  const matchesReference =
    current &&
    reference &&
    current.specVersion === reference.specVersion &&
    current.capacityWh === reference.capacityWh &&
    current.continuousAcW === reference.continuousAcW;
  const selected = matchesReference ? current.id : reference ? "saved" : "";
  return (
    <fieldset className="form-section">
      <legend>
        {draft.mode === "compare"
          ? side === "primary"
            ? "System A equipment"
            : "System B equipment"
          : "Equipment"}
      </legend>
      <div className="field-grid">
        <label className="form-field">
          Search manufacturer, series or model
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
        </label>
        <label className="form-field">
          Equipment model
          <select
            value={selected}
            onChange={(event) => {
              const record = catalog.records.find(({ id }) => id === event.target.value) ?? null;
              change(applyEquipment(draft, side, record, catalog.version));
            }}
          >
            <option value="">Custom battery and inverter</option>
            {selected === "saved" ? (
              <option value="saved" disabled>
                Saved specification · {reference?.capacityWh} Wh rated / {reference?.continuousAcW}{" "}
                W continuous AC
              </option>
            ) : null}
            {matching.map((record) => (
              <option key={record.id} value={record.id}>
                {record.manufacturer} {record.model} · {record.capacityWh} Wh rated /{" "}
                {record.continuousAcW} W continuous AC
              </option>
            ))}
          </select>
        </label>
      </div>
      {stale ? (
        <p className="help">
          Showing a previously downloaded catalog. Ratings may have been updated.
        </p>
      ) : null}
      {matching.length === 0 ? (
        <p className="help">No verified model matches. Enter your equipment manually.</p>
      ) : null}
      {side === "primary" && (
        <Link href="/equipment-request" prefetch={false}>
          Request missing equipment
        </Link>
      )}
      {reference ? (
        <p className="help">
          {equipmentModified(draft, side) ? "Modified specification. " : ""}
          {selected === "saved" ? "Saved specification. " : "Manufacturer rating. "}
          {reference.capacityWh} Wh rated battery capacity and {reference.continuousAcW} W
          continuous AC output.
          {selected !== "saved" && current ? (
            <>
              {" "}
              <a href={current.sources[0]}>Manufacturer source</a>
            </>
          ) : null}
        </p>
      ) : null}
    </fieldset>
  );
}
