import { describe, expect, it } from "vitest";
import { calculateEnergy, compareScenarios, ENERGY_LIMITS, type RequestFor } from "./index";

const load = { output: "dc", power: { kind: "rated", ratedW: 90 } } as const;
const runtime = {
  mode: "runtime",
  battery: { basis: "nominal", chemistry: "lifepo4", capacity: { unit: "Wh", wattHours: 960 } },
  appliances: [load],
} satisfies RequestFor<"runtime">;
const simulation = { ...runtime, mode: "simulation" } as const;

function issues(request: unknown) {
  const result = calculateEnergy(request);
  if (result.ok) throw Error("Expected a structured validation failure.");
  return result.issues;
}

describe("untrusted and inconsistent calculation inputs", () => {
  it.each([NaN, Infinity, -Infinity, 0, -20, 1e-20, 2e8])(
    "rejects invalid capacity %s",
    (wattHours) => {
      const errors = issues({
        ...runtime,
        battery: { ...runtime.battery, capacity: { unit: "Wh", wattHours } },
      });
      expect(errors[0].path).toContain("capacity");
    },
  );

  it.each([0, -0.001, 1.01, "0.95", NaN, 1e-9])(
    "rejects invalid conversion efficiency %s",
    (dcEfficiency) => {
      expect(issues({ ...runtime, overrides: { dcEfficiency } })[0].path).toEqual([
        "overrides",
        "dcEfficiency",
      ]);
    },
  );

  it("bounds the capacity product and does not assume a custom nominal discharge limit", () => {
    expect(
      issues({
        ...runtime,
        battery: {
          ...runtime.battery,
          capacity: {
            unit: "V_Ah",
            voltageV: 1500,
            capacityAh: 1e6,
          },
        },
      })[0].path,
    ).toEqual(["battery", "capacity"]);
    expect(
      issues({ ...runtime, battery: { ...runtime.battery, chemistry: "custom" } })[0].path,
    ).toEqual(["battery", "customUsableFraction"]);
  });

  it("rejects duplicate schedules, equal endpoints and incompatible load fields", () => {
    const badLoads = [
      { ...load, quantity: -1 },
      { ...load, quantity: 1.5 },
      { ...load, maximumRunningW: 70 },
      { ...load, startupSurgeW: 80 },
      { ...load, power: { kind: "average", averageW: 30, dutyFraction: 0.5 } },
      { ...load, schedule: [{ startMinute: 5, endMinute: 5 }] },
      {
        ...load,
        schedule: [
          { startMinute: 1380, endMinute: 30 },
          { startMinute: 10, endMinute: 45 },
        ],
      },
    ];
    for (const appliance of badLoads) {
      expect(issues({ ...runtime, appliances: [appliance] })[0].path[0]).toBe("appliances");
    }
  });

  it("rejects oversized lists, non-finite quantities, invalid resolutions and unknown fields", () => {
    expect(
      issues({ ...runtime, appliances: Array(ENERGY_LIMITS.appliances + 1).fill(load) })[0].path,
    ).toEqual(["appliances"]);
    expect(issues({ ...runtime, appliances: [{ ...load, quantity: Infinity }] })[0].path).toEqual([
      "appliances",
      0,
      "quantity",
    ]);
    expect(issues({ ...simulation, stepMinutes: 7 })[0].path).toEqual(["stepMinutes"]);
    const oversized = issues({ ...simulation, appliances: Array(1_000_000) });
    expect(oversized[0].code).toBe("input_limit");
    expect(issues({ ...runtime, extra: "unspecified field" })[0].message).toBe(
      "Unexpected input field.",
    );
  });

  it("rejects non-serializable data and does not invoke property getters", () => {
    const request = {
      ...runtime,
      get overrides() {
        throw new Error("getter executed");
      },
    };
    expect(issues(request)[0].code).toBe("input_limit");
    expect(
      issues({ ...runtime, battery: { ...runtime.battery, initialSoc: undefined } })[0].code,
    ).toBe("input_limit");
  });

  it("returns explicit unsupported-version and scenario errors", () => {
    expect(issues({ ...runtime, assumptionsVersion: "2.0.0" })[0].code).toBe("unsupported_version");
    expect(issues({ ...runtime, engineVersion: "0.0.0" })[0].code).toBe("unsupported_version");
    const mixedModes = compareScenarios([
      { name: "expected", input: runtime },
      { name: "optimistic", input: simulation },
    ]);
    expect(mixedModes).toMatchObject({ ok: false, issues: [{ code: "scenario_mismatch" }] });
    const invalidCase = compareScenarios([
      { name: "expected", input: runtime },
      { name: "optimistic", input: { ...runtime, appliances: null } },
    ]);
    expect(invalidCase).toMatchObject({
      ok: false,
      issues: [{ path: [1, "input", "appliances"] }],
    });
  });

  it("requires explicit profile or conversion inputs where solar data is insufficient", () => {
    const cases = [
      [{ kind: "daily", dailyWh: 1000, boundary: "dc-bus" }, "profile_required"],
      [
        { kind: "measured", boundary: "dc-bus", measurement: { kind: "instant", powerW: 70 } },
        "profile_required",
      ],
      [{ kind: "daily", dailyWh: 600, boundary: "battery" }, "battery_measurement_not_bus_supply"],
      [{ kind: "daily", dailyWh: 600, boundary: "panel" }, "panel_efficiency_required"],
      [
        {
          kind: "rated",
          arrayW: 400,
          profile: { kind: "uniform-daylight", startMinute: 360, endMinute: 600 },
        },
        "impossible_solar_profile",
      ],
      [
        {
          kind: "measured",
          boundary: "dc-bus",
          measurement: {
            kind: "profile",
            sampleMinutes: 60,
            samplesW: [5],
          },
        },
        "invalid_input",
      ],
    ] as const;
    for (const [source, code] of cases)
      expect(issues({ ...simulation, source })[0].code).toBe(code);
  });

  it("handles boundary validation and valid extreme configurations with finite results", () => {
    const stress = calculateEnergy({
      ...runtime,
      overrides: { dcEfficiency: ENERGY_LIMITS.minimumEfficiency },
      battery: {
        ...runtime.battery,
        capacity: { unit: "Wh", wattHours: ENERGY_LIMITS.capacityWh },
      },
      appliances: Array.from({ length: ENERGY_LIMITS.appliances }, () => ({
        output: "dc",
        power: { kind: "rated", ratedW: ENERGY_LIMITS.powerW },
        quantity: ENERGY_LIMITS.quantity,
      })),
    });
    expect(stress.ok).toBe(true);
    if (!stress.ok || stress.mode !== "runtime") throw new Error("Invalid extreme fixture.");
    expect(Number.isFinite(stress.result.demand.totalW)).toBe(true);
    expect(Number.isFinite(stress.result.runtimeHours)).toBe(true);
    expect(JSON.parse(JSON.stringify(stress))).toEqual(stress);
  });
});
