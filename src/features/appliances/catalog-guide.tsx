"use client";

import { useState } from "react";
import { catalogVersion, categories, referenceGuide, searchAppliances } from "./catalog";

export function CatalogGuide() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const matches = searchAppliances(query, category);
  return (
    <section className="catalog-guide" aria-labelledby="wattage-table">
      <h2 id="wattage-table">Starting wattages</h2>
      <p className="help">
        Catalog version {catalogVersion}. Illustrative ranges and duty cycles are editable planning
        assumptions. Model-specific ratings link to the manufacturer.
      </p>
      <div className="field-grid catalog-search">
        <label className="form-field">
          Search the wattage guide
          <input
            type="search"
            maxLength={90}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <label className="form-field">
          Filter by category
          <select value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">All categories</option>
            {categories.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
      </div>
      {!matches.length ? <p className="help">No appliances match these filters.</p> : null}
      <div
        className="table-scroll"
        tabIndex={0}
        role="region"
        aria-label="Scrollable appliance wattage table"
      >
        <table className="data-table">
          <caption className="sr-only">Appliance planning defaults and source notes</caption>
          <thead>
            <tr>
              <th scope="col">Appliance</th>
              <th scope="col">Default</th>
              <th scope="col">Range or source</th>
            </tr>
          </thead>
          <tbody>
            {matches.map((entry) => (
              <tr key={entry.id}>
                <th scope="row">
                  {entry.name}
                  <small>{entry.category}</small>
                </th>
                <td>
                  {entry.watts} W {entry.output.toUpperCase()}
                  {entry.duty ? <small>{entry.duty}% duty assumption</small> : null}
                </td>
                <td>
                  {entry.source ? (
                    <a className="text-link" href={entry.source.href}>
                      {entry.source.label}
                    </a>
                  ) : (
                    <span>{entry.range?.join("–")} W · illustrative</span>
                  )}
                  <small>{entry.note}</small>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <a className="text-link" href={referenceGuide}>
        U.S. Department of Energy guidance on measuring appliance energy use
      </a>
    </section>
  );
}
