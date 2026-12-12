import { describe, expect, it } from "vitest";
import { calculateEnergy, ENERGY_TOLERANCE, type RequestFor, type SimulationResult } from "./index";

type Input = RequestFor<"simulation">;
const base = {
  mode: "simulation",
  battery: {
    capacity: { unit: "Wh", wattHours: 1000 },
    basis: "declared-usable",
    chemistry: "lifepo4",
    initialSoc: 0.5,
  },
  appliances: [],
  overrides: { dcEfficiency: 1 },
} satisfies Input;

function simulate(overrides: Partial<Omit<Input, "mode">>) {
  const result = calculateEnergy({ ...base, ...overrides });
  if (!result.ok || result.mode !== "simulation") throw new Error(JSON.stringify(result));
  return result;
}

const hourly = (watts: number[]): Extract<NonNullable<Input["source"]>, { kind: "measured" }> => ({
  kind: "measured",
  boundary: "dc-bus",
  measurement: {
    kind: "profile",
    sampleMinutes: 60,
    samplesW: Array.from({ length: 24 }, (_, index) => watts[index] ?? 0),
  },
});

const dc = (
  ratedW: number,
  startMinute: number,
  endMinute: number,
): Input["appliances"][number] => ({
  output: "dc",
  power: { kind: "rated", ratedW },
  schedule: [{ startMinute, endMinute }],
});

function balanced(left: number, right: number) {
  const tolerance =
    ENERGY_TOLERANCE.absoluteWh +
    ENERGY_TOLERANCE.relative * Math.max(Math.abs(left), Math.abs(right));
  expect(Math.abs(left - right), left + " vs " + right).toBeLessThanOrEqual(tolerance);
}

function verifyBalance(
  energy: SimulationResult["totals"],
  startStoredWh: number,
  endStoredWh: number,
) {
  const servedBusWh =
    energy.servedAcApplianceWh +
    energy.servedDcApplianceWh +
    energy.acLossWh +
    energy.dcLossWh +
    energy.inverterIdleWh +
    energy.dcIdleWh;
  balanced(energy.requestedLoadBusWh, servedBusWh + energy.unmetLoadBusWh);
  balanced(
    energy.solarBusWh + energy.dischargedWh,
    servedBusWh + energy.storedChargeWh + energy.chargingLossWh + energy.curtailedSolarBusWh,
  );
  balanced(endStoredWh, startStoredWh + energy.storedChargeWh - energy.dischargedWh);
  balanced(
    energy.requestedAcApplianceWh + energy.requestedDcApplianceWh,
    energy.servedAcApplianceWh + energy.servedDcApplianceWh + energy.unmetApplianceWh,
  );
}

describe("simulation fixtures and event timing", () => {
  it("keeps demand constant between appliance boundaries across midnight", () => {
    const { result } = simulate({
      startMinute: 23 * 60 + 58,
      stepMinutes: 1,
      appliances: [dc(60, 23 * 60 + 59, 2)],
    });
    expect(result.intervals.slice(0, 5).map(({ energy }) => energy.requestedDcApplianceWh)).toEqual(
      [0, 1, 1, 1, 0],
    );
    expect(result.totals.requestedDcApplianceWh).toBe(3);
  });

  it("matches the one-hour charge fixture and each of its five-minute steps", () => {
    const { result } = simulate({
      appliances: [dc(100, 0, 60)],
      battery: { ...base.battery, maxChargeInputW: 150 },
      source: hourly([300]),
    });
    expect(result.intervals).toHaveLength(288);
    expect(result.totals.storedChargeWh).toBeCloseTo(142.5, 10);
    expect(result.totals.curtailedSolarBusWh).toBeCloseTo(50, 10);
    expect(result.totals.chargingLossWh).toBeCloseTo(7.5, 10);
    const first = result.intervals[0].energy;
    expect(first.directSolarToLoadBusWh).toBeCloseTo(8.33333333333333, 10);
    expect(first.storedChargeWh).toBeCloseTo(11.875, 10);
    expect(first.chargingLossWh).toBeCloseTo(0.625, 10);
    expect(first.curtailedSolarBusWh).toBeCloseTo(4.16666666666667, 10);
    verifyBalance(result.totals, result.battery.initialStoredWh, result.finalStoredWh);
  });

  it("matches the one-hour 40 Wh discharge and 60 Wh unmet fixture", () => {
    const { result } = simulate({
      appliances: [dc(100, 0, 60)],
      battery: { ...base.battery, initialSoc: 0.04 },
    });
    expect(result.totals.dischargedWh).toBeCloseTo(40, 10);
    expect(result.totals.unmetLoadBusWh).toBeCloseTo(60, 10);
    expect(result.totals.unmetApplianceWh).toBeCloseTo(60, 10);
    expect(result.firstReserve.elapsedMinutes).toBeCloseTo(24, 10);
    expect(result.firstUnmet.elapsedMinutes).toBeCloseTo(24, 10);
    expect(result.finalStoredWh).toBe(0);
  });

  it("curtails the full battery's excess and only counts losses on actual charge", () => {
    const full = simulate({
      battery: { ...base.battery, initialSoc: 1 },
      appliances: [dc(100, 0, 5)],
      source: hourly([300]),
    }).result;
    expect(full.firstFull).toEqual({ state: "at_start", elapsedMinutes: 0 });
    expect(full.intervals[0].energy.curtailedSolarBusWh).toBeCloseTo(16.66666666666667, 10);
    expect(full.intervals[0].energy.storedChargeWh).toBe(0);
    expect(full.intervals[0].energy.chargingLossWh).toBe(0);

    const almostFull = simulate({
      battery: { ...base.battery, initialSoc: 0.995 },
      appliances: [dc(100, 0, 5)],
      source: hourly([300]),
    }).result;
    expect(almostFull.firstFull.elapsedMinutes).toBeCloseTo((60 * 5) / (200 * 0.95), 10);
    expect(almostFull.intervals[0].energy.storedChargeWh).toBe(5);
    expect(almostFull.intervals[0].energy.chargingLossWh).toBeCloseTo(0.2631578947368425, 10);
    expect(almostFull.intervals[0].energy.curtailedSolarBusWh).toBeCloseTo(11.40350877192982, 10);
    expect(almostFull.finalStoredWh).toBe(1000);
  });

  it("records a minute-three reserve event within a five-minute step and later restores service", () => {
    const { result } = simulate({
      battery: { ...base.battery, initialSoc: 0.105, userReserveFraction: 0.1 },
      appliances: [dc(100, 0, 5), dc(100, 60, 65)],
      source: hourly([0, 300]),
    });
    expect(result.firstReserve).toEqual({ state: "reached", elapsedMinutes: 3 });
    expect(result.firstUnmet).toEqual({ state: "reached", elapsedMinutes: 3 });
    expect(result.intervals[0].energy.dischargedWh).toBe(5);
    expect(result.intervals[0].energy.unmetApplianceWh).toBeCloseTo(3.33333333333333, 10);
    expect(result.intervals[12].energy.unmetLoadBusWh).toBe(0);
    expect(result.intervals[12].endStoredWh).toBeGreaterThan(100);
  });

  it("leaves batteries below reserve at their actual opening state", () => {
    const { result } = simulate({
      battery: { ...base.battery, initialSoc: 0.08, userReserveFraction: 0.1 },
      source: hourly([100]),
    });
    expect(result.firstReserve).toEqual({ state: "at_start", elapsedMinutes: 0 });
    expect(result.intervals[0].startStoredWh).toBe(80);
    expect(result.intervals[0].endStoredWh).toBeCloseTo(87.91666666666667, 10);
  });

  it("registers unmet load above reserve when discharge power is insufficient", () => {
    const { result } = simulate({
      battery: { ...base.battery, maxDischargeW: 30 },
      appliances: [dc(100, 0, 5)],
    });
    expect(result.firstReserve).toEqual({ state: "not_reached", elapsedMinutes: null });
    expect(result.firstUnmet).toEqual({ state: "at_start", elapsedMinutes: 0 });
    expect(result.intervals[0].energy.dischargedWh).toBe(2.5);
    expect(result.intervals[0].energy.unmetApplianceWh).toBeCloseTo(5.83333333333333, 10);
  });

  it("splits loads and measured changes across partial steps and midnight", () => {
    const { result } = simulate({
      startMinute: 1436,
      stepMinutes: 10,
      appliances: [dc(60, 1438, 3)],
      source: hourly([60]),
    });
    expect(result.intervals[0].clockStartMinute).toBe(1436);
    expect(result.intervals[0].energy.requestedDcApplianceWh).toBeCloseTo(5, 10);
    expect(result.intervals[0].energy.directSolarToLoadBusWh).toBeCloseTo(3, 10);
    expect(result.intervals[0].energy.dischargedWh).toBeCloseTo(2, 10);
  });

  it("tracks disabled AC without reporting unsupported appliances as served", () => {
    const { result } = simulate({
      inverter: { state: "off" },
      appliances: [
        {
          output: "ac",
          power: { kind: "rated", ratedW: 60 },
          schedule: [{ startMinute: 3, endMinute: 5 }],
        },
      ],
    });
    expect(result.firstUnmet.elapsedMinutes).toBe(3);
    expect(result.intervals[0].energy).toMatchObject({
      requestedAcApplianceWh: 2,
      servedAcApplianceWh: 0,
      unmetApplianceWh: 2,
      requestedLoadBusWh: 0,
      inverterIdleWh: 0,
    });
  });

  it("supports exact schedule endpoints and no-load, no-solar operation", () => {
    const { result } = simulate({
      startMinute: 1000,
      stepMinutes: 60,
      appliances: [{ output: "dc", power: { kind: "rated", ratedW: 60 }, schedule: [] }],
    });
    expect(result.intervals).toHaveLength(24);
    expect(result.firstUnmet.state).toBe("not_reached");
    expect(result.finalStoredWh).toBe(500);
    expect(result.totals.solarBusWh).toBe(0);
    expect(result.totals.requestedLoadBusWh).toBe(0);
  });

  it("accounts separately for modeled controller clipping and a zero charger cap", () => {
    const { result } = simulate({
      battery: { ...base.battery, maxChargeInputW: 0 },
      source: {
        kind: "rated",
        arrayW: 400,
        controllerMaxW: 100,
        profile: { kind: "uniform-daylight" },
      },
    });
    expect(result.totals.solarBusWh).toBeCloseTo(1200, 9);
    expect(result.totals.upstreamCurtailedWh).toBeCloseTo(150, 9);
    expect(result.totals.curtailedSolarBusWh).toBeCloseTo(1200, 9);
    expect(result.totals.storedChargeWh).toBe(0);
    expect(result.finalStoredWh).toBe(500);
  });

  it("applies a manufacturer stored-side charge cap at the correct boundary", () => {
    const { result } = simulate({
      overrides: { chargeEfficiency: 0.8 },
      battery: { ...base.battery, maxChargeInputW: 110, maxStoredChargeW: 80 },
      source: hourly([200]),
    });
    expect(result.totals.storedChargeWh).toBeCloseTo(80, 10);
    expect(result.totals.chargingLossWh).toBeCloseTo(20, 10);
    expect(result.totals.curtailedSolarBusWh).toBeCloseTo(100, 10);
    verifyBalance(result.totals, result.battery.initialStoredWh, result.finalStoredWh);
  });

  it("discloses a daily-energy model without deriving an hourly profile implicitly", () => {
    const source = { kind: "daily", boundary: "dc-bus", dailyWh: 1200 } as const;
    const { result, warnings } = simulate({
      source: { ...source, profile: { kind: "uniform-daylight" } },
    });
    expect(result.totals.solarBusWh).toBeCloseTo(1200, 9);
    expect(result.solar?.provenance).toBe("reported-daily");
    expect(warnings).toContain("solar_profile_modeled");
  });
});

function finiteTree(input: unknown): boolean {
  if (typeof input === "number") return Number.isFinite(input);
  if (!input || typeof input !== "object") return true;
  return Object.values(input).every(finiteTree);
}

function generatedCases() {
  let state = 0x60f2b10a;
  const random = (maximum: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 2 ** 32) * maximum);
  };

  return Array.from({ length: 48 }, (_, run) => {
    const start = random(1440);
    const variation: Partial<Input> = {
      startMinute: start,
      stepMinutes: [1, 5, 16, 60][run % 4],
      battery: {
        ...base.battery,
        initialSoc: random(101) / 100,
        userReserveFraction: random(65) / 100,
        maxChargeInputW: random(400),
        maxDischargeW: random(550),
      },
      inverter: { state: run % 2 === 0 ? "on" : "auto" },
      source: hourly(Array.from({ length: 24 }, () => random(800))),
      appliances: [
        dc(random(300), 1325, 94),
        { ...dc(random(300), 336, 802), output: "ac" },
        { output: "ac", power: { kind: "rated", ratedW: 90, dutyFraction: 0.42 } },
      ],
      overrides: {
        acEfficiency: 0.81 + random(20) / 100,
        dcEfficiency: 0.94,
        chargeEfficiency: 0.7 + random(30) / 100,
        dcIdleW: 3,
      },
    };
    return { caseNumber: run + 1, start, variation };
  });
}

it.each(generatedCases())(
  "preserves generated conservation in case $caseNumber",
  ({ start, variation }) => {
    const calculation = simulate(variation);
    const { result } = calculation;
    expect(result.intervals[0].clockStartMinute).toBe(start);
    expect(calculation).toEqual(calculateEnergy(JSON.parse(JSON.stringify(calculation.input))));
    expect(finiteTree(calculation)).toBe(true);
    verifyBalance(result.totals, result.battery.initialStoredWh, result.finalStoredWh);
    let stored = result.battery.initialStoredWh;
    for (const interval of result.intervals) {
      expect(interval.startStoredWh).toBe(stored);
      expect(interval.endStoredWh).toBeGreaterThanOrEqual(0);
      expect(interval.endStoredWh).toBeLessThanOrEqual(result.battery.effectiveCapacityWh);
      verifyBalance(interval.energy, interval.startStoredWh, interval.endStoredWh);
      stored = interval.endStoredWh;
    }
  },
);

it("conserves energy at the supported scale of 100 simultaneous high-power inputs", () => {
  const { result } = simulate({
    battery: { ...base.battery, capacity: { unit: "Wh", wattHours: 100_000_000 } },
    overrides: { dcEfficiency: 0.000001 },
    appliances: Array.from({ length: 100 }, () => ({
      output: "dc",
      quantity: 1000,
      power: { kind: "rated", ratedW: 1_000_000 },
    })),
    source: hourly([1_000_000]),
  });
  expect(finiteTree(result)).toBe(true);
  verifyBalance(result.totals, result.battery.initialStoredWh, result.finalStoredWh);
  for (const step of result.intervals)
    verifyBalance(step.energy, step.startStoredWh, step.endStoredWh);
});
