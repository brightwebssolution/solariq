"use client";

import type { CalculatorMode } from "../../content/public-pages";
import { useEffect, useState } from "react";
import { energy } from "./report-content";
import { profileLimit, type Field, type Fields } from "./draft";

type Choice = readonly [value: string, label: string];
type State = {
  mode: CalculatorMode;
  fields: Fields;
  initialEnergy?: readonly [number | null, number | null];
  advanced: boolean;
  invalid: ReadonlySet<string>;
  change: (field: Field, value: string) => void;
};
type NumberSpec = readonly [
  key: Field,
  label: string,
  attributes?: {
    min?: number;
    max?: number;
    step?: number | "any";
    placeholder?: string;
    type?: "time";
  },
];
const batteryChemistry = [
  ["portable", "Portable power station"],
  ["lifepo4", "LiFePO₄"],
  ["lithium-ion", "Lithium-ion"],
  ["lead-acid", "Lead-acid"],
  ["agm", "AGM"],
  ["custom", "Custom"],
] as const;

function errorProps(state: State, field: Field) {
  const id = "field-" + field;
  return state.invalid.has(id)
    ? { id, "aria-invalid": true as const, "aria-describedby": "calculator-errors" }
    : { id };
}

function NumberField({ state, spec }: { state: State; spec: NumberSpec }) {
  const [key, label, attributes] = spec;
  return (
    <label className="form-field">
      {label}
      <input
        type={attributes?.type ?? "number"}
        step="any"
        {...attributes}
        {...errorProps(state, key)}
        value={state.fields[key]}
        onChange={(event) => state.change(key, event.target.value)}
      />
    </label>
  );
}
function Group({ state, inputs }: { state: State; inputs: readonly NumberSpec[] }) {
  return (
    <>
      {inputs.map((spec) => (
        <NumberField key={spec[0]} spec={spec} state={state} />
      ))}
    </>
  );
}
function SelectField({
  state,
  field,
  label,
  entries,
}: {
  state: State;
  field: Field;
  label: string;
  entries: readonly Choice[];
}) {
  return (
    <label className="form-field">
      {label}
      <select
        {...errorProps(state, field)}
        value={state.fields[field]}
        onChange={(event) => state.change(field, event.target.value)}
      >
        {entries.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}
const optionalPower = { min: 0, placeholder: "Unknown" };
const percent = { min: 0, max: 100 };
const solarPresets: Record<string, readonly [string, string]> = {
  cloudy: ["2.5", "65"],
  default: ["4.5", "75"],
  sunny: ["6", "80"],
};

function AvailableEnergy({
  fields,
  compare,
  initialEnergy,
}: Pick<State, "fields" | "initialEnergy"> & { compare: boolean }) {
  const [preview, setPreview] = useState<typeof import("./orchestration").previewBattery>();
  useEffect(() => {
    if (initialEnergy) return;
    let active = true;
    void import("./orchestration")
      .then(({ previewBattery }) => {
        if (active) setPreview(() => previewBattery);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [initialEnergy]);
  const primary = initialEnergy ? initialEnergy[0] : preview?.(fields);
  const secondary = initialEnergy ? initialEnergy[1] : compare ? preview?.(fields, true) : null;
  return (
    <p className="help">
      Available battery energy{compare ? " · System A" : ""}:{" "}
      {primary == null ? "—" : energy(primary)}
      {secondary == null ? null : " · System B: " + energy(secondary)}
    </p>
  );
}

function BatteryFields(state: State) {
  const sizing = state.mode === "sizing";
  const { fields, advanced } = state;
  return (
    <fieldset className="form-section">
      <legend>
        {sizing
          ? "Battery and backup target"
          : state.mode === "compare"
            ? "Battery configurations"
            : "Battery"}
      </legend>
      <div className="field-grid">
        {sizing ? (
          <NumberField state={state} spec={["backupHours", "Desired backup (hours)", { min: 0 }]} />
        ) : (
          <>
            <SelectField
              state={state}
              field="batteryUnit"
              label="Capacity unit"
              entries={[
                ["Wh", "Watt-hours (Wh)"],
                ["kWh", "Kilowatt-hours (kWh)"],
                ["V_Ah", "Voltage and amp-hours"],
              ]}
            />
            {fields.batteryUnit === "V_Ah" ? (
              <Group
                state={state}
                inputs={[
                  ["voltage", "Battery voltage (V)", { min: 0 }],
                  ["ampHours", "Battery capacity (Ah)", { min: 0 }],
                ]}
              />
            ) : (
              <NumberField
                state={state}
                spec={[
                  "batteryWh",
                  (state.mode === "compare" ? "System A capacity" : "Battery capacity") +
                    (fields.batteryUnit === "kWh" ? " (kWh)" : " (Wh)"),
                  { min: 0 },
                ]}
              />
            )}
            {state.mode === "compare" ? (
              <NumberField
                state={state}
                spec={["secondBatteryWh", "System B capacity (Wh)", { min: 0 }]}
              />
            ) : null}
            <NumberField state={state} spec={["soc", "Starting charge (%)", percent]} />
          </>
        )}
        <SelectField
          state={state}
          field="chemistry"
          label="Battery chemistry"
          entries={batteryChemistry}
        />
        {!sizing ? (
          <SelectField
            state={state}
            field="batteryBasis"
            label="Capacity basis"
            entries={[
              ["nominal", "Nominal capacity"],
              ["declared-usable", "Declared usable capacity"],
            ]}
          />
        ) : null}
        {fields.chemistry === "custom" ? (
          <NumberField
            state={state}
            spec={["customUsable", "Custom usable discharge (%)", percent]}
          />
        ) : null}
        {advanced ? (
          <Group
            state={state}
            inputs={[
              ["reserve", "Additional reserve (%)", percent],
              ["capacityFactor", "Capacity factor (%)", percent],
              [
                "manufacturerUsable",
                "Manufacturer usable discharge (%)",
                { ...percent, placeholder: "Chemistry default" },
              ],
              ...(!sizing
                ? ([
                    ["batteryDischarge", "Battery discharge limit (W)", optionalPower],
                    ["chargerInput", "Charger input limit (W)", optionalPower],
                    ["storedCharge", "Stored-side charge limit (W)", optionalPower],
                  ] as const)
                : []),
            ]}
          />
        ) : null}
      </div>
      <p className="help">
        Use the declared usable setting when the manufacturer quotes usable capacity. The engine
        avoids applying the chemistry reserve twice.
      </p>
      {!sizing ? (
        <AvailableEnergy
          fields={fields}
          compare={state.mode === "compare"}
          initialEnergy={state.initialEnergy}
        />
      ) : null}
    </fieldset>
  );
}

function SolarFields(state: State) {
  const { mode, fields: f, advanced, change } = state;
  const simulation = mode === "simulation" || mode === "compare";
  const rated = f.solarKind === "rated" || mode === "compare" || mode === "sizing";
  const measured = !rated && f.solarKind === "measured";
  return (
    <fieldset className="form-section">
      <legend>{mode === "sizing" ? "Solar conditions" : "Solar input"}</legend>
      <div className="field-grid">
        {mode !== "compare" && mode !== "sizing" ? (
          <SelectField
            state={state}
            field="solarKind"
            label="Solar input type"
            entries={[
              ["rated", "Rated panel capacity"],
              ["measured", simulation ? "Measured 24-hour profile" : "Measured solar power"],
              ["daily", "Known daily energy"],
            ]}
          />
        ) : null}
        {rated && mode !== "sizing" ? (
          <Group
            state={state}
            inputs={[
              [
                "panelWatts",
                mode === "compare" ? "System A watts per panel" : "Watts per panel",
                { min: 0 },
              ],
              [
                "panels",
                mode === "compare" ? "System A panel count" : "Panel count",
                { min: 1, max: 1000, step: 1 },
              ],
              ...(mode === "compare"
                ? ([["secondArrayWatts", "System B array rating (W)", { min: 0 }]] as const)
                : []),
            ]}
          />
        ) : null}
        {rated ? (
          <>
            <label className="form-field">
              Illustrative solar conditions
              <select
                value={
                  f.peakSun === "2.5" && f.derating === "65"
                    ? "cloudy"
                    : f.peakSun === "4.5" && f.derating === "75"
                      ? "default"
                      : f.peakSun === "6" && f.derating === "80"
                        ? "sunny"
                        : "custom"
                }
                onChange={(event) => {
                  const preset = solarPresets[event.target.value];
                  if (preset) {
                    change("peakSun", preset[0]);
                    change("derating", preset[1]);
                  }
                }}
              >
                <option value="default">Typical example · 4.5 h / 75%</option>
                <option value="cloudy">Cloudier example · 2.5 h / 65%</option>
                <option value="sunny">Sunnier example · 6 h / 80%</option>
                <option value="custom" disabled>
                  Custom assumptions
                </option>
              </select>
            </label>
            <NumberField state={state} spec={["peakSun", "Peak sun hours", { min: 0, max: 24 }]} />
            {advanced ? (
              <NumberField
                state={state}
                spec={["derating", "Solar generation factor (%)", percent]}
              />
            ) : null}
          </>
        ) : (
          <>
            <SelectField
              state={state}
              field="solarBoundary"
              label="Measurement point"
              entries={
                simulation
                  ? [
                      ["dc-bus", "Controller output / DC bus"],
                      ["panel", "Panel side"],
                    ]
                  : [
                      ["dc-bus", "Controller output / DC bus"],
                      ["panel", "Panel side"],
                      ["battery", "Stored battery energy"],
                    ]
              }
            />
            {!measured ? (
              <NumberField
                state={state}
                spec={["dailyWh", "Known daily generation (Wh)", { min: 0 }]}
              />
            ) : !simulation ? (
              <NumberField state={state} spec={["measuredW", "Measured power (W)", { min: 0 }]} />
            ) : (
              <NumberField
                state={state}
                spec={["sampleMinutes", "Sample interval (minutes)", { min: 1, max: 60, step: 1 }]}
              />
            )}
            {f.solarBoundary === "panel" ? (
              <NumberField
                state={state}
                spec={["panelEfficiency", "Panel-to-bus efficiency (%)", percent]}
              />
            ) : null}
          </>
        )}
        {simulation && (!measured || advanced) ? (
          <Group
            state={state}
            inputs={[
              ...(!measured
                ? ([
                    ["daylightStart", "Daylight start", { type: "time" }],
                    ["daylightEnd", "Daylight end", { type: "time" }],
                  ] as const)
                : []),
              ...(advanced ? ([["startTime", "Simulation start", { type: "time" }]] as const) : []),
            ]}
          />
        ) : null}
        {advanced ? (
          <Group
            state={state}
            inputs={[
              ...(mode !== "sizing"
                ? ([["controllerCap", "Controller output limit (W)", optionalPower]] as const)
                : []),
              ...(mode !== "solar"
                ? ([["chargeEfficiency", "Battery charging efficiency (%)", percent]] as const)
                : []),
              ...(mode === "sizing"
                ? ([
                    [
                      "batteryShare",
                      "Daily load served by battery (%)",
                      { ...percent, placeholder: "100 (assumed)" },
                    ],
                  ] as const)
                : []),
            ]}
          />
        ) : null}
        {simulation && measured ? (
          <label className="form-field field-wide">
            24-hour measured samples (W)
            <textarea
              maxLength={profileLimit}
              rows={4}
              {...errorProps(state, "profile")}
              value={f.profile}
              placeholder="Separate each sample with a comma, space or new line"
              onChange={(event) => change("profile", event.target.value)}
            />
          </label>
        ) : null}
      </div>
      <p className="help">
        {simulation && measured
          ? "Start at midnight and enter one interval-average reading per sample period across 24 hours."
          : simulation
            ? "Generation is spread across the selected daylight window. The solar conditions are illustrative."
            : "Peak sun hours are equivalent full-sun hours. These inputs use a manually selected estimate."}
      </p>
    </fieldset>
  );
}

function ConversionFields(state: State) {
  return (
    <fieldset className="form-section">
      <legend>Conversion and equipment limits</legend>
      <div className="field-grid">
        <SelectField
          state={state}
          field="inverterKind"
          label="Inverter type"
          entries={[
            ["portable", "Portable station"],
            ["standalone", "Standalone"],
          ]}
        />
        <SelectField
          state={state}
          field="inverterState"
          label="Inverter operating mode"
          entries={[
            ["auto", "Automatic for AC loads"],
            ["on", "Always on"],
            ["off", "Off"],
          ]}
        />
        <SelectField
          state={state}
          field="efficiencyBasis"
          label="AC efficiency basis"
          entries={[
            ["incremental", "Conversion only"],
            ["overall", "Overall, includes active idle"],
          ]}
        />
        <Group
          state={state}
          inputs={[
            ["acEfficiency", "AC efficiency (%)", percent],
            ["dcEfficiency", "DC efficiency (%)", percent],
            [
              "inverterIdle",
              "Inverter idle draw (W)",
              { min: 0, placeholder: "Equipment default" },
            ],
            ["dcIdle", "DC overhead (W)", { min: 0 }],
            ["inverterMaximum", "Inverter continuous limit (W)", optionalPower],
            ...(state.mode === "compare"
              ? ([
                  ["secondInverterMaximum", "System B continuous AC limit (W)", optionalPower],
                ] as const)
              : []),
            ["inverterSurge", "Inverter surge limit (W)", optionalPower],
            ...(state.mode === "runtime"
              ? ([
                  ["lowerAcEfficiency", "Conservative AC efficiency (%)", percent],
                  ["higherAcEfficiency", "Optimistic AC efficiency (%)", percent],
                ] as const)
              : []),
            ...(state.mode === "sizing"
              ? ([
                  ["inverterHeadroom", "Inverter headroom (%)", { min: 0, max: 400 }],
                  ["batteryHeadroom", "Battery headroom (%)", { min: 0, max: 400 }],
                  ["solarHeadroom", "Solar headroom (%)", { min: 0, max: 400 }],
                ] as const)
              : []),
          ]}
        />
        <label className="form-field">
          AC planning scenario
          <select
            value={
              ["85", "90", "95"].includes(state.fields.acEfficiency)
                ? state.fields.acEfficiency
                : ""
            }
            onChange={(event) => {
              if (event.target.value) state.change("acEfficiency", event.target.value);
              else document.getElementById("field-acEfficiency")?.focus();
            }}
          >
            <option value="">Custom efficiency</option>
            <option value="95">Optimistic · 95%</option>
            <option value="90">Typical · 90%</option>
            <option value="85">Conservative · 85%</option>
          </select>
        </label>
      </div>
      <p className="help">
        Use overall efficiency only when the manufacturer’s figure already includes active inverter
        overhead. Planning scenarios illustrate possible conversion efficiencies. Actual efficiency
        varies with equipment and load.
      </p>
    </fieldset>
  );
}

export function SystemFields(state: State) {
  return (
    <>
      {state.mode !== "solar" ? <BatteryFields {...state} /> : null}
      {state.mode !== "runtime" ? <SolarFields {...state} /> : null}
      {state.advanced && state.mode !== "solar" ? <ConversionFields {...state} /> : null}
    </>
  );
}
