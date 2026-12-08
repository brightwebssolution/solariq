import { describe, expect, it } from "vitest";
import {
  ampHoursToWattHours,
  calculateEnergy,
  compareScenarios,
  ENGINE_VERSION,
  minutesToHours,
  percentToFraction,
  wattsToWattHours,
  type RequestFor,
} from "./index";

const runtime = (input: Omit<RequestFor<"runtime">, "mode">) => {
  const calculation = calculateEnergy({ mode: "runtime", ...input });
  if (!calculation.ok || calculation.mode !== "runtime")
    throw new Error(JSON.stringify(calculation));
  return calculation;
};

const solar = (input: Omit<RequestFor<"solar">, "mode">) => {
  const calculation = calculateEnergy({ mode: "solar", ...input });
  if (!calculation.ok || calculation.mode !== "solar") throw new Error(JSON.stringify(calculation));
  return calculation;
};

const battery = {
  chemistry: "portable",
  basis: "nominal",
  capacity: { unit: "Wh", wattHours: 960 },
} as const;
const ac100 = { output: "ac", power: { kind: "rated", ratedW: 100 } } as const;

describe("battery runtime and demand", () => {
  it("converts common units once without rounding", () => {
    expect(ampHoursToWattHours(12, 200)).toBe(2400);
    expect(wattsToWattHours(400, 4.5)).toBe(1800);
    expect(minutesToHours(90)).toBe(1.5);
    expect(percentToFraction(85)).toBe(0.85);
  });

  it("retains both approved 960 Wh runtime fixtures", () => {
    const input = { appliances: [ac100], inverter: { kind: "portable" } } as const;
    const noReserve = runtime({
      ...input,
      appliances: [...input.appliances],
      battery: { ...battery, manufacturerUsableFraction: 1 },
    });
    const fivePercent = runtime({ ...input, appliances: [...input.appliances], battery });
    expect(noReserve.result.runtimeHours).toBeCloseTo(7.9266055045871555, 12);
    expect(fivePercent.result.runtimeHours).toBeCloseTo(7.530275229357798, 12);
    expect(fivePercent.result.battery.availableDischargeWh).toBeCloseTo(912, 10);
  });

  it("uses the more restrictive reserve without summing it", () => {
    const base = {
      ...battery,
      chemistry: "lead-acid",
      capacity: { unit: "V_Ah", voltageV: 12, capacityAh: 200 },
    } as const;
    const lessRestrictive = runtime({
      battery: { ...base, userReserveFraction: 0.2 },
      appliances: [],
    });
    const moreRestrictive = runtime({
      battery: { ...base, userReserveFraction: 0.6 },
      appliances: [],
    });
    expect(lessRestrictive.result.battery.declaredCapacityWh).toBe(2400);
    expect(lessRestrictive.result.battery.availableDischargeWh).toBe(1200);
    expect(moreRestrictive.result.battery.availableDischargeWh).toBe(960);
  });

  it("honors a manufacturer override and a separate user floor", () => {
    const calculation = runtime({
      battery: {
        ...battery,
        chemistry: "agm",
        manufacturerUsableFraction: 0.8,
        userReserveFraction: 0.25,
        initialSoc: 0.55,
        capacityFactor: 0.8,
      },
      appliances: [ac100],
    });
    expect(calculation.result.battery.effectiveCapacityWh).toBe(768);
    expect(calculation.result.battery.effectiveReserveFraction).toBe(0.25);
    expect(calculation.result.battery.availableDischargeWh).toBeCloseTo(230.4, 10);
  });

  it("interprets declared usable capacity in its own charge window", () => {
    const base = {
      ...battery,
      basis: "declared-usable",
      chemistry: "lead-acid",
      initialSoc: 0.5,
    } as const;
    expect(runtime({ battery: base, appliances: [] }).result.battery.availableDischargeWh).toBe(
      480,
    );
    const margin = runtime({ battery: { ...base, userReserveFraction: 0.1 }, appliances: [ac100] });
    expect(margin.result.battery.chemistryUsableFraction).toBeNull();
    expect(margin.result.battery.availableDischargeWh).toBe(384);
  });

  it("adds AC inverter overhead once in a mixed 210 W load", () => {
    const result = runtime({
      battery,
      inverter: { kind: "portable" },
      appliances: [
        { output: "ac", power: { kind: "rated", ratedW: 90 } },
        { output: "dc", power: { kind: "rated", ratedW: 95 } },
      ],
    }).result;
    expect(result.demand.totalW).toBe(210);
    expect(result.demand).toMatchObject({ acLossW: 10, dcLossW: 5, inverterIdleW: 10 });
  });

  it("uses the reported overall AC efficiency without piling on active idle", () => {
    const overall = { state: "on", kind: "portable", acEfficiencyBasis: "overall" } as const;
    const active = runtime({ battery, inverter: overall, appliances: [ac100] });
    expect(active.result.demand.totalW).toBeCloseTo(100 / 0.9, 10);
    expect(active.result.demand.inverterIdleW).toBe(0);
    expect(active.warnings).toContain("ac_overall_efficiency_includes_overhead");
    expect(runtime({ battery, inverter: overall, appliances: [] }).result.demand.totalW).toBe(10);
  });

  it("applies duty to rated power and schedules to daily energy", () => {
    const result = runtime({
      battery,
      appliances: [
        {
          output: "dc",
          power: { kind: "rated", ratedW: 150, dutyFraction: 0.3 },
          schedule: [{ startMinute: 1320, endMinute: 120 }],
        },
        {
          output: "dc",
          power: { kind: "average", averageW: 20 },
          quantity: 2,
          schedule: [{ startMinute: 120, endMinute: 180 }],
        },
      ],
      atMinute: 30,
    }).result;
    expect(result.applianceDemand.dcW).toBe(45);
    expect(result.applianceDemand.dcRunningLowerBoundW).toBe(150);
    expect(result.dailyApplianceWh).toBe(220);
    expect(result.demand.inverterIdleW).toBe(0);
  });

  it("distinguishes no-discharge, empty, reserve, and disconnected inverter", () => {
    expect(runtime({ battery, appliances: [] }).result).toMatchObject({
      status: "no_discharge",
      runtimeHours: null,
    });
    for (const initialSoc of [0, 0.05, 0.1]) {
      const result = runtime({
        battery: { ...battery, initialSoc, userReserveFraction: 0.1 },
        appliances: [ac100],
      }).result;
      expect(result).toMatchObject({ status: "at_or_below_reserve", runtimeHours: 0 });
    }
    expect(
      runtime({ battery, appliances: [ac100], inverter: { state: "off" } }).result,
    ).toMatchObject({ status: "unsupported", runtimeHours: null });
    expect(
      runtime({ battery, appliances: [], inverter: { state: "on" } }).result.demand.totalW,
    ).toBe(25);
  });

  it("keeps theoretical runtime separate from inverter and battery limits", () => {
    const result = runtime({
      battery: { ...battery, maxDischargeW: 96 },
      appliances: [{ ...ac100, maximumRunningW: 120, startupSurgeW: 180 }],
      inverter: { maxContinuousOutputW: 110, maxSurgeOutputW: 150 },
    });
    expect(result.result.compatibility).toBe("exceeds_known_limit");
    expect(result.result.runtimeHours).toBeGreaterThan(0);
    expect(result.warnings).toEqual(
      expect.arrayContaining([
        "inverter_continuous_overload",
        "inverter_surge_overload",
        "battery_discharge_overload",
      ]),
    );
    expect(runtime({ battery, appliances: [ac100] }).warnings).toContain(
      "appliance_startup_surge_unknown",
    );
  });

  it("replays versioned explicit assumptions and compares equal modes", () => {
    const base = { mode: "runtime", battery, appliances: [ac100] } as const;
    const candidates = [
      { name: "conservative", input: { ...base, overrides: { acEfficiency: 0.8 } } },
      { name: "expected", input: base },
      { name: "optimistic", input: { ...base, overrides: { acEfficiency: 1 } } },
    ];
    const results = compareScenarios(candidates);
    if (!results.ok) throw new Error(JSON.stringify(results));
    expect(results.scenarios[0].calculation.engineVersion).toBe(ENGINE_VERSION);
    for (const { calculation } of results.scenarios) {
      expect(calculateEnergy(JSON.parse(JSON.stringify(calculation.input)))).toEqual(calculation);
    }
    const hours = results.scenarios.map(({ calculation }) =>
      calculation.mode === "runtime" ? calculation.result.runtimeHours : null,
    );
    expect(hours[1]).toBeGreaterThan(Number(hours[0]));
    expect(hours[2]).toBeGreaterThan(Number(hours[1]));
  });

  it("generated capacity and load inputs preserve monotonic runtime", () => {
    for (let index = 1; index <= 64; index++) {
      const baseline = (capacityWh: number, powerW: number) =>
        runtime({
          battery: { ...battery, capacity: { unit: "Wh", wattHours: capacityWh } },
          appliances: [{ output: "dc", power: { kind: "average", averageW: powerW } }],
        }).result.runtimeHours;
      expect(baseline(index * 150, index * 4)).toBeGreaterThanOrEqual(
        Number(baseline(index * 100, index * 4)),
      );
      expect(baseline(index * 100, index * 5)).toBeLessThanOrEqual(
        Number(baseline(index * 100, index * 4)),
      );
    }
  });
});

describe("solar and sizing", () => {
  it("retains 1,350 Wh rated solar potential prior to charging", () => {
    const result = solar({ source: { kind: "rated", arrayW: 400 } }).result;
    expect(result).toMatchObject({ sourceDailyWh: 1800, busPotentialWh: 1350, busDailyWh: null });
  });

  it("clips modeled bus power and discloses the illustrative profile", () => {
    const result = solar({
      source: {
        kind: "rated",
        arrayW: 400,
        controllerMaxW: 100,
        profile: { kind: "uniform-daylight" },
      },
    });
    expect(result.result).toMatchObject({
      busPotentialWh: 1350,
      busDailyWh: 1200,
      upstreamCurtailedWh: 150,
    });
    expect(result.warnings).toContain("solar_profile_modeled");
  });

  it("preserves a controller measurement and zero without reapplying panel derate", () => {
    const source = { kind: "measured", boundary: "dc-bus", controllerMaxW: 50 } as const;
    expect(
      solar({ source: { ...source, measurement: { kind: "instant", powerW: 130 } } }).result,
    ).toMatchObject({ busPowerW: 130, busDailyWh: null });
    expect(
      solar({ source: { ...source, measurement: { kind: "instant", powerW: 0 } } }).result,
    ).toMatchObject({ sourcePowerW: 0, busPowerW: 0, sourceDailyWh: null });
  });

  it("only converts panel measurements using explicitly provided efficiency", () => {
    const source = {
      kind: "measured",
      boundary: "panel",
      measurement: { kind: "instant", powerW: 200 },
    } as const;
    expect(solar({ source }).result.busPowerW).toBeNull();
    expect(
      solar({ source: { ...source, panelToBusEfficiency: 0.8, controllerMaxW: 150 } }).result
        .busPowerW,
    ).toBe(150);
    expect(
      solar({ source: { kind: "daily", boundary: "battery", dailyWh: 900 } }).result,
    ).toMatchObject({ sourceDailyWh: 900, busDailyWh: null, profileKind: null });
  });

  const sizing = (overrides?: RequestFor<"sizing">["overrides"]) => {
    const input = {
      mode: "sizing",
      batteryPolicy: { chemistry: "lifepo4", userReserveFraction: 0.2 },
      targetBackupHours: 5,
      appliances: [{ output: "dc", power: { kind: "average", averageW: 56.25 } }],
      overrides: { dcEfficiency: 1, ...overrides },
    };
    const result = calculateEnergy(input);
    if (!result.ok || result.mode !== "sizing") throw Error(JSON.stringify(result));
    return result;
  };

  it("sizes nominal and usable capacity and accounts for only the battery-served solar share", () => {
    const half = sizing({ batteryServedShare: 0.5 });
    const all = sizing();
    expect(half.result.dailyBusWh).toBe(1350);
    expect(half.result.solarArrayW).toBeCloseTo(410.52631578947364, 10);
    expect(all.result.solarArrayW).toBeCloseTo(421.05263157894734, 10);
    expect(all.result.requiredDischargeWh).toBe(281.25);
    expect(all.result.requiredNominalWh).toBe(351.5625);
    expect(all.result.requiredDeclaredUsableWh).toBe(351.5625);
    expect(all.warnings).toContain("battery_share_assumed");
  });

  it("uses scheduled concurrency, headroom and separate simultaneous surge", () => {
    const result = calculateEnergy({
      mode: "sizing",
      batteryPolicy: { chemistry: "lead-acid" },
      targetBackupHours: 2,
      overrides: { peakSunHours: 0, inverterHeadroom: 0.5 },
      appliances: [
        { ...ac100, startupSurgeW: 200, schedule: [{ startMinute: 0, endMinute: 60 }] },
        {
          output: "ac",
          power: { kind: "rated", ratedW: 200 },
          startupSurgeW: 300,
          schedule: [{ startMinute: 60, endMinute: 120 }],
        },
      ],
    });
    if (!result.ok || result.mode !== "sizing") throw Error(JSON.stringify(result));
    expect(result.result).toMatchObject({
      dailyApplianceWh: 300,
      inverterContinuousMinimumW: 300,
      inverterSimultaneousSurgeMinimumW: 300,
      solarArrayW: null,
      status: "partial_estimate",
    });
    expect(result.result.requiredNominalWh).toBeCloseTo(
      Number(result.result.requiredDeclaredUsableWh) * 2,
      10,
    );
  });

  it("leaves nominal sizing unavailable if usable chemistry capacity is zero", () => {
    const result = sizing({ chemistryUsable: { lifepo4: 0 } });
    expect(result.result.requiredNominalWh).toBeNull();
    expect(result.result.requiredDeclaredUsableWh).toBeGreaterThan(0);
    expect(result.warnings).toContain("battery_capacity_unavailable");
  });
});
