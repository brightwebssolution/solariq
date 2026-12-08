"use client";

import { useState } from "react";
import { categories, searchAppliances, type ApplianceEntry } from "./catalog";

export function CatalogPicker({
  onPick,
  disabled,
}: {
  onPick: (entry: ApplianceEntry) => void;
  disabled: boolean;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const matches = searchAppliances(query, category);
  return (
    <details className="catalog-picker">
      <summary>Find an appliance</summary>
      <div className="field-grid">
        <label className="form-field">
          Search appliances
          <input
            type="search"
            maxLength={90}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.preventDefault();
            }}
          />
        </label>
        <label className="form-field">
          Category
          <select value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">All categories</option>
            {categories.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
      </div>
      {matches.length ? (
        <ul className="catalog-options">
          {matches.map((entry) => (
            <li key={entry.id}>
              <button
                type="button"
                className="button"
                disabled={disabled}
                onClick={() => onPick(entry)}
              >
                Add {entry.name}{" "}
                <span>
                  {entry.watts} W {entry.output.toUpperCase()}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="help">No matches. You can add a custom appliance.</p>
      )}
    </details>
  );
}
