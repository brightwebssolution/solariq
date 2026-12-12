import {
  calculateEnergy,
  compareScenarios,
  percentToFraction,
  type CalculationFailure,
  type SuccessfulCalculation,
} from "../../core/energy";
import type { CalculatorMode } from "../../content/public-pages";
import type { Draft, Fields, LoadDraft } from "./draft";
import type { EquipmentReference } from "../equipment/catalog";
import { makeBattery } from "../../core/energy/battery";
import { parseRequest, resolveAssumptions } from "../../core/energy/validation";

type RuntimeCalculation = Extract<SuccessfulCalculation, { mode: "runtime" }>;
export type ReportMember = {
  label: string;
  calculation: SuccessfulCalculation;
  batteryOnly?: RuntimeCalculation;
  equipment?: EquipmentReference;
};
export type CalculatorReport = {
  ok: true;
  mode: CalculatorMode;
  members: ReportMember[];
  scenarios: { label: string; hours: number | null }[];
};
export type CalculatorOutcome = CalculatorReport | CalculationFailure;

function number(value: string) {
  return value.trim() === "" ? NaN : Number(value);
}
function ratio(value: string) {
  return percentToFraction(number(value));
}
function minute(value: string) {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) return NaN;
  const [hours, minutes] = value.split(":");
  return Number(hours) * 60 + Number(minutes);
}

function optionalNumber<K extends string>(key: K, value: string): Partial<Record<K, number>> {
  return value.trim() ? ({ [key]: number(value) } as Record<K, number>) : {};
}

function optionalRatio<K extends string>(key: K, value: string): Partial<Record<K, number>> {
  return value.trim() ? ({ [key]: ratio(value) } as Record<K, number>) : {};
}

function readAppliance(load: LoadDraft) {
  return {
    output: load.output,
    quantity: number(load.quantity),
    power:
      load.powerKind === "average"
        ? { kind: "average", averageW: number(load.watts) }
        : { kind: "rated", ratedW: number(load.watts), dutyFraction: ratio(load.duty) },
    ...(load.scheduled
      ? {
          schedule: [{ start: load.start, end: load.end }, ...(load.extraWindows ?? [])].map(
            ({ start, end }) => ({ startMinute: minute(start), endMinute: minute(end) }),
          ),
        }
      : {}),
    ...optionalNumber("maximumRunningW", load.running),
    ...optionalNumber("startupSurgeW", load.surge),
  };
}

function inverter(f: Fields, second = false, independent = false) {
  return {
    kind: f.inverterKind,
    state: f.inverterState,
    acEfficiencyBasis: f.efficiencyBasis,
    ...optionalNumber("idleW", f.inverterIdle),
    ...optionalNumber(
      "maxContinuousOutputW",
      second
        ? f.secondInverterMaximum || (independent ? "" : f.inverterMaximum)
        : f.inverterMaximum,
    ),
    ...optionalNumber(
      "maxSurgeOutputW",
      second && (independent || f.secondInverterMaximum) ? "" : f.inverterSurge,
    ),
  };
}

function policy(f: Fields) {
  return {
    chemistry: f.chemistry,
    userReserveFraction: ratio(f.reserve),
    capacityFactor: ratio(f.capacityFactor),
    ...(f.chemistry === "custom" ? { customUsableFraction: ratio(f.customUsable) } : {}),
    ...optionalRatio("manufacturerUsableFraction", f.manufacturerUsable),
  };
}

function battery(f: Fields, second = false) {
  const capacity =
    !second && f.batteryUnit === "V_Ah"
      ? { unit: "V_Ah", voltageV: number(f.voltage), capacityAh: number(f.ampHours) }
      : {
          unit: "Wh",
          wattHours:
            number(second ? f.secondBatteryWh : f.batteryWh) *
            (!second && f.batteryUnit === "kWh" ? 1000 : 1),
        };
  return {
    ...policy(f),
    basis: f.batteryBasis,
    capacity,
    initialSoc: ratio(f.soc),
    ...optionalNumber("maxDischargeW", f.batteryDischarge),
    ...optionalNumber("maxChargeInputW", f.chargerInput),
    ...optionalNumber("maxStoredChargeW", f.storedCharge),
  };
}

export function previewBattery(fields: Fields, second = false) {
  const parsed = parseRequest({
    mode: "runtime",
    appliances: [],
    battery: battery(fields, second),
  });
  return parsed.ok && parsed.data.mode === "runtime"
    ? makeBattery(parsed.data.battery, resolveAssumptions(parsed.data.overrides))
        .availableDischargeWh
    : null;
}

function makeSource(f: Fields, simulated: boolean, second = false, comparison = false) {
  const limits = optionalNumber("controllerMaxW", f.controllerCap);
  const profile = simulated
    ? {
        profile: {
          kind: "uniform-daylight",
          startMinute: minute(f.daylightStart),
          endMinute: minute(f.daylightEnd),
        },
      }
    : {};
  if (f.solarKind === "rated" || comparison) {
    const count = number(f.panels);
    const nameplate = number(f.panelWatts);
    const arrayW = second
      ? number(f.secondArrayWatts)
      : Number.isInteger(count) && count >= 1 && count <= 1000 && nameplate >= 0
        ? count * nameplate
        : NaN;
    return { kind: "rated", arrayW, ...limits, ...profile };
  }
  const boundary = {
    boundary: f.solarBoundary,
    ...limits,
    ...(f.solarBoundary === "panel"
      ? optionalRatio("panelToBusEfficiency", f.panelEfficiency)
      : {}),
  };
  if (f.solarKind === "daily")
    return { kind: "daily", dailyWh: number(f.dailyWh), ...boundary, ...profile };
  const measurement = simulated
    ? {
        kind: "profile",
        sampleMinutes: number(f.sampleMinutes),
        samplesW: f.profile.trim()
          ? f.profile
              .trim()
              .split(/[\s,;]+/)
              .map(number)
          : [],
      }
    : { kind: "instant", powerW: number(f.measuredW) };
  return { kind: "measured", measurement, ...boundary };
}

function assumptions(f: Fields, mode: CalculatorMode) {
  const conversion =
    mode !== "solar"
      ? {
          acEfficiency: ratio(f.acEfficiency),
          dcEfficiency: ratio(f.dcEfficiency),
          dcIdleW: number(f.dcIdle),
        }
      : {};
  const generation =
    mode !== "runtime"
      ? {
          peakSunHours: number(f.peakSun),
          solarFactor: ratio(f.derating),
          chargeEfficiency: ratio(f.chargeEfficiency),
        }
      : {};
  const sizing =
    mode === "sizing"
      ? {
          inverterHeadroom: ratio(f.inverterHeadroom),
          batteryHeadroom: ratio(f.batteryHeadroom),
          solarHeadroom: ratio(f.solarHeadroom),
          ...optionalRatio("batteryServedShare", f.batteryShare),
        }
      : {};
  return { ...conversion, ...generation, ...sizing };
}

export function buildRequest(draft: Draft, second = false) {
  const f = draft.fields;
  const mode = draft.mode;
  const overrides = assumptions(f, mode);
  if (mode === "solar") return { mode, overrides, source: makeSource(f, false) };
  const loads = {
    appliances: draft.loads.map(readAppliance),
    inverter: inverter(f, second, !!draft.equipment?.primary),
  };
  if (mode === "sizing") {
    return {
      mode,
      overrides,
      ...loads,
      batteryPolicy: policy(f),
      targetBackupHours: number(f.backupHours),
    };
  }
  const batteryInput = battery(f, second);
  if (mode === "runtime") return { mode, overrides, ...loads, battery: batteryInput };
  return {
    mode: "simulation",
    overrides,
    ...loads,
    battery: batteryInput,
    startMinute: minute(f.startTime),
    source: makeSource(f, true, second, mode === "compare"),
  };
}

function batteryOnly(draft: Draft, second: boolean): RuntimeCalculation | undefined {
  const f = draft.fields;
  const result = calculateEnergy({
    mode: "runtime",
    overrides: assumptions(f, "runtime"),
    inverter: inverter(f, second, !!draft.equipment?.primary),
    appliances: draft.loads.map(readAppliance),
    battery: battery(f, second),
  });
  return result.ok && result.mode === "runtime" ? result : undefined;
}

function runtimeScenarios(draft: Draft, baseline: RuntimeCalculation) {
  const expected = baseline.assumptions.acEfficiency;
  const low = ratio(draft.fields.lowerAcEfficiency);
  const high = ratio(draft.fields.higherAcEfficiency);
  if (!(
    baseline.result.demand.applianceAcW > 0 &&
    low > 0 &&
    low <= expected &&
    high >= expected &&
    high <= 1
  ))
    return [];
  const outcome = compareScenarios([
    {
      name: "conservative",
      input: { ...baseline.input, overrides: { ...baseline.input.overrides, acEfficiency: low } },
    },
    { name: "expected", input: baseline.input },
    {
      name: "optimistic",
      input: { ...baseline.input, overrides: { ...baseline.input.overrides, acEfficiency: high } },
    },
  ]);
  return outcome.ok
    ? outcome.scenarios.flatMap(({ name, calculation }) =>
        calculation.mode === "runtime"
          ? [
              {
                label:
                  name + " (" + Math.round(calculation.assumptions.acEfficiency * 100) + "% AC)",
                hours: calculation.result.runtimeHours,
              },
            ]
          : [],
      )
    : [];
}

export function calculateDraft(draft: Draft): CalculatorOutcome {
  if (draft.mode === "compare") {
    const outcome = compareScenarios([
      { name: "expected", input: buildRequest(draft) },
      { name: "optimistic", input: buildRequest(draft, true) },
    ]);
    if (!outcome.ok) return outcome;
    return {
      ok: true,
      mode: draft.mode,
      scenarios: [],
      members: outcome.scenarios.map(({ calculation }, index) => ({
        label: index === 0 ? "System A" : "System B",
        calculation,
        batteryOnly: batteryOnly(draft, index === 1),
        equipment: index === 0 ? draft.equipment?.primary : draft.equipment?.secondary,
      })),
    };
  }
  const calculation = calculateEnergy(buildRequest(draft));
  if (!calculation.ok) return calculation;
  return {
    ok: true,
    mode: draft.mode,
    members: [
      {
        label: "Your estimate",
        calculation,
        equipment: draft.equipment?.primary,
        batteryOnly: calculation.mode === "simulation" ? batteryOnly(draft, false) : undefined,
      },
    ],
    scenarios: calculation.mode === "runtime" ? runtimeScenarios(draft, calculation) : [],
  };
}
