"use client";

import { useState } from "react";
import type { CalculatorMode } from "../../content/public-pages";
import { CatalogPicker } from "../appliances/catalog-picker";
import { emptyLoad, loadLimit, type LoadDraft } from "./draft";

type TextKey = Exclude<keyof LoadDraft, "output" | "powerKind" | "scheduled" | "extraWindows">;
function loadValue(load: LoadDraft, patch: Partial<LoadDraft>) {
  return { ...load, ...patch };
}

export function LoadsEditor({
  loads,
  mode,
  advanced,
  invalid,
  onChange,
}: {
  loads: LoadDraft[];
  mode: CalculatorMode;
  advanced: boolean;
  invalid: ReadonlySet<string>;
  onChange: (loads: LoadDraft[]) => void;
}) {
  const pageSize = 12;
  const [page, setPage] = useState(0);
  const pages = Math.ceil(loads.length / pageSize);
  const selectedPage = Math.min(page, Math.max(0, pages - 1));
  const showAll = [...invalid].some((name) => name.startsWith("load-"));
  const offset = showAll ? 0 : selectedPage * pageSize;
  const visible = showAll ? loads : loads.slice(offset, offset + pageSize);
  const canAdd = loads.length < loadLimit;
  const defaultSchedule = mode !== "runtime";
  const add = (load: LoadDraft) => {
    if (canAdd) {
      setPage(Math.floor(loads.length / pageSize));
      onChange([...loads, load]);
    }
  };
  function update(index: number, patch: Partial<LoadDraft>) {
    onChange(loads.map((load, item) => (item === index ? loadValue(load, patch) : load)));
  }
  return (
    <fieldset className="form-section" id="appliances" tabIndex={-1}>
      <legend>Appliances</legend>
      <p className="help">
        Enter the load at its AC or DC connection. Add the powered device and its adapter overhead
        where applicable.
      </p>
      {visible.map((load, position) => {
        const index = offset + position;
        const error = invalid.has("load-" + index);
        const input = (
          key: TextKey,
          title: string,
          type = "number",
          minimum = 0,
          step: number | "any" = "any",
        ) => (
          <label className="form-field">
            {title}
            <input
              type={type}
              min={minimum}
              step={step}
              maxLength={type === "text" ? 96 : undefined}
              value={load[key]}
              onChange={(event) => update(index, { [key]: event.target.value })}
            />
          </label>
        );
        return (
          <fieldset
            className="load-row"
            key={index}
            id={"load-" + index}
            tabIndex={-1}
            aria-describedby={error ? "calculator-errors" : undefined}
          >
            <legend>Appliance {index + 1}</legend>
            <div className="field-grid">
              {input("name", "Appliance name", "text")}
              {input(
                "watts",
                load.powerKind === "average" ? "Average power (W)" : "Appliance power (W)",
              )}
              <label className="form-field">
                Power connection
                <select
                  value={load.output}
                  onChange={(event) =>
                    update(index, { output: event.target.value === "dc" ? "dc" : "ac" })
                  }
                >
                  <option value="ac">AC</option>
                  <option value="dc">DC</option>
                </select>
              </label>
              {input("quantity", "Quantity", "number", 1, 1)}
              {advanced ? (
                <>
                  <label className="form-field">
                    Power measurement
                    <select
                      value={load.powerKind}
                      onChange={(event) =>
                        update(index, {
                          powerKind: event.target.value === "average" ? "average" : "rated",
                        })
                      }
                    >
                      <option value="rated">Rated or running power</option>
                      <option value="average">Measured average</option>
                    </select>
                  </label>
                  {load.powerKind === "rated" ? input("duty", "Duty cycle (%)") : null}
                  {input("running", "Maximum running power (W)")}
                  {input("surge", "Startup surge (W)")}
                </>
              ) : null}
              {advanced || defaultSchedule ? (
                <label className="checkbox-field field-wide">
                  <input
                    type="checkbox"
                    checked={load.scheduled}
                    onChange={(event) => update(index, { scheduled: event.target.checked })}
                  />{" "}
                  Set operating hours
                </label>
              ) : null}
              {load.scheduled && (advanced || defaultSchedule) ? (
                <>
                  {input("start", "Starts at", "time")}
                  {input("end", "Ends at", "time")}
                  {advanced
                    ? (load.extraWindows ?? []).map((window, slot) => (
                        <div key={slot} className="field-grid field-wide secondary-window">
                          {(["start", "end"] as const).map((key) => (
                            <label key={key} className="form-field">
                              {key === "start" ? "Additional start" : "Additional end"} {slot + 1}
                              <input
                                type="time"
                                value={window[key]}
                                onChange={(event) =>
                                  update(index, {
                                    extraWindows: (load.extraWindows ?? []).map((item, position) =>
                                      position === slot
                                        ? { ...item, [key]: event.target.value }
                                        : item,
                                    ),
                                  })
                                }
                              />
                            </label>
                          ))}
                          <button
                            type="button"
                            className="button danger field-wide"
                            onClick={() =>
                              update(index, {
                                extraWindows: (load.extraWindows ?? []).filter(
                                  (_, position) => position !== slot,
                                ),
                              })
                            }
                          >
                            Remove operating window {slot + 2}
                          </button>
                        </div>
                      ))
                    : null}
                  {advanced && (load.extraWindows?.length ?? 0) < 11 ? (
                    <button
                      type="button"
                      className="button field-wide"
                      onClick={() =>
                        update(index, {
                          extraWindows: [
                            ...(load.extraWindows ?? []),
                            { start: "08:00", end: "09:00" },
                          ],
                        })
                      }
                    >
                      Add operating window
                    </button>
                  ) : null}
                </>
              ) : null}
            </div>
            <div className="action-row load-actions">
              <button
                className="button"
                type="button"
                disabled={!canAdd}
                onClick={() => add({ ...load })}
              >
                Duplicate appliance {index + 1}
              </button>
              <button
                className="button danger"
                type="button"
                onClick={() => onChange(loads.filter((_, item) => item !== index))}
              >
                Remove appliance {index + 1}
              </button>
            </div>
          </fieldset>
        );
      })}
      {pages > 1 && !showAll ? (
        <nav className="action-row appliance-pages" aria-label="Appliance pages">
          <button
            className="button"
            type="button"
            disabled={selectedPage === 0}
            onClick={() => setPage(selectedPage - 1)}
          >
            Previous appliances
          </button>
          <p className="help" role="status">
            {offset + 1}–{Math.min(offset + pageSize, loads.length)} of {loads.length}
          </p>
          <button
            className="button"
            type="button"
            disabled={selectedPage + 1 === pages}
            onClick={() => setPage(selectedPage + 1)}
          >
            Next appliances
          </button>
        </nav>
      ) : null}
      <div className="action-row">
        <button
          type="button"
          className="button"
          disabled={!canAdd}
          onClick={() => add({ ...emptyLoad, scheduled: defaultSchedule })}
        >
          Add custom appliance
        </button>
      </div>
      <CatalogPicker
        disabled={!canAdd}
        onPick={(entry) =>
          add({
            ...emptyLoad,
            name: entry.name,
            output: entry.output,
            watts: String(entry.watts),
            duty: String(entry.duty ?? 100),
            scheduled: defaultSchedule,
          })
        }
      />
      {!canAdd ? (
        <p className="help">This calculation supports up to {loadLimit} appliance rows.</p>
      ) : null}
    </fieldset>
  );
}
