import { z } from "zod";
import { ASSUMPTIONS_VERSION, ENERGY_DEFAULTS, ENERGY_LIMITS, ENGINE_VERSION } from "./defaults";
import type { EnergyIssue } from "./types";
import { ampHoursToWattHours, DAY_MINUTES, daySpans } from "./units";

function nonnegative(maximum: number) {
  return z
    .number()
    .min(0)
    .max(maximum)
    .refine(
      (value) => value === 0 || value >= ENERGY_LIMITS.minimumPositive,
      "Use zero or a value of at least 1e-9.",
    );
}
function positive(maximum: number) {
  return z.number().min(ENERGY_LIMITS.minimumPositive).max(maximum);
}

const power = nonnegative(ENERGY_LIMITS.powerW);
const fraction = nonnegative(1);
const efficiency = z.number().min(ENERGY_LIMITS.minimumEfficiency).max(1);
const headroom = nonnegative(ENERGY_LIMITS.maximumHeadroom);
const clock = z
  .number()
  .int()
  .min(0)
  .max(DAY_MINUTES - 1);
const dayEnd = z.number().int().min(0).max(DAY_MINUTES);
const divisorMinutes = z
  .number()
  .int()
  .min(1)
  .max(ENERGY_LIMITS.stepMinutes)
  .refine((minutes) => DAY_MINUTES % minutes === 0, "Interval minutes must divide a 24-hour day.");

const chemistryOverrides = z
  .strictObject({
    lifepo4: fraction,
    "lithium-ion": fraction,
    "lead-acid": fraction,
    agm: fraction,
    portable: fraction,
  })
  .partial();

const assumptionOverrides = z
  .strictObject({
    acEfficiency: efficiency,
    dcEfficiency: efficiency,
    portableIdleW: power,
    standaloneIdleW: power,
    dcIdleW: power,
    solarFactor: fraction,
    peakSunHours: nonnegative(24),
    chargeEfficiency: efficiency,
    initialSoc: fraction,
    capacityFactor: efficiency,
    reserveFraction: fraction,
    inverterHeadroom: headroom,
    batteryHeadroom: headroom,
    solarHeadroom: headroom,
    batteryServedShare: fraction,
    chemistryUsable: chemistryOverrides,
  })
  .partial();

const chemistry = z.enum(["lifepo4", "lithium-ion", "lead-acid", "agm", "portable", "custom"]);
const batteryPolicyFields = {
  chemistry,
  manufacturerUsableFraction: fraction.optional(),
  customUsableFraction: fraction.optional(),
  capacityFactor: efficiency.optional(),
  userReserveFraction: fraction.optional(),
};
const capacity = z.discriminatedUnion("unit", [
  z.strictObject({ unit: z.literal("Wh"), wattHours: positive(ENERGY_LIMITS.capacityWh) }),
  z
    .strictObject({
      unit: z.literal("V_Ah"),
      voltageV: positive(ENERGY_LIMITS.voltageV),
      capacityAh: positive(ENERGY_LIMITS.capacityAh),
    })
    .refine(
      ({ voltageV, capacityAh }) =>
        ampHoursToWattHours(voltageV, capacityAh) <= ENERGY_LIMITS.capacityWh &&
        ampHoursToWattHours(voltageV, capacityAh) >= ENERGY_LIMITS.minimumPositive,
      "Converted capacity must be between 1e-9 and 100,000,000 Wh.",
    ),
]);
const battery = z
  .strictObject({
    ...batteryPolicyFields,
    basis: z.enum(["nominal", "declared-usable"]),
    capacity,
    initialSoc: fraction.optional(),
    maxDischargeW: power.optional(),
    maxChargeInputW: power.optional(),
    maxStoredChargeW: power.optional(),
  })
  .refine(
    (value) =>
      value.basis === "declared-usable" ||
      value.chemistry !== "custom" ||
      value.customUsableFraction !== undefined ||
      value.manufacturerUsableFraction !== undefined,
    {
      path: ["customUsableFraction"],
      message: "Custom nominal batteries require a usable discharge fraction.",
    },
  );
const batteryPolicy = z
  .strictObject(batteryPolicyFields)
  .refine(
    (value) =>
      value.chemistry !== "custom" ||
      value.customUsableFraction !== undefined ||
      value.manufacturerUsableFraction !== undefined,
    {
      path: ["customUsableFraction"],
      message: "Custom nominal sizing requires a usable discharge fraction.",
    },
  );

const schedule = z
  .array(z.strictObject({ startMinute: clock, endMinute: dayEnd }))
  .max(ENERGY_LIMITS.windowsPerAppliance)
  .refine(
    (windows) => windows.every(({ startMinute, endMinute }) => startMinute !== endMinute),
    "Equal schedule endpoints are ambiguous. Use 0–1440 for all day or an empty schedule for off.",
  )
  .refine((windows) => {
    const spans = daySpans(windows);
    return spans.every(([start], index) => index === 0 || start >= spans[index - 1][1]);
  }, "An appliance's operating windows must not overlap.");

const appliancePower = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("rated"),
    ratedW: power,
    dutyFraction: fraction.optional(),
  }),
  z.strictObject({ kind: z.literal("average"), averageW: power }),
]);
const appliance = z
  .strictObject({
    output: z.enum(["ac", "dc"]),
    power: appliancePower,
    quantity: z.number().int().min(1).max(ENERGY_LIMITS.quantity).optional(),
    schedule: schedule.optional(),
    maximumRunningW: power.optional(),
    startupSurgeW: power.optional(),
  })
  .refine(
    (item) => {
      const runningFloor = item.power.kind === "rated" ? item.power.ratedW : item.power.averageW;
      return item.maximumRunningW === undefined || item.maximumRunningW >= runningFloor;
    },
    {
      path: ["maximumRunningW"],
      message: "Maximum running power must cover the rated or average power.",
    },
  )
  .refine(
    (item) => {
      const base = item.power.kind === "rated" ? item.power.ratedW : item.power.averageW;
      return (
        item.startupSurgeW === undefined || item.startupSurgeW >= (item.maximumRunningW ?? base)
      );
    },
    { path: ["startupSurgeW"], message: "Startup surge must cover running power." },
  );

const inverter = z
  .strictObject({
    state: z.enum(["auto", "on", "off"]).optional(),
    kind: z.enum(["portable", "standalone"]).optional(),
    acEfficiencyBasis: z.enum(["incremental", "overall"]).optional(),
    idleW: power.optional(),
    maxContinuousOutputW: power.optional(),
    maxSurgeOutputW: power.optional(),
  })
  .refine(
    ({ maxContinuousOutputW, maxSurgeOutputW }) =>
      maxContinuousOutputW === undefined ||
      maxSurgeOutputW === undefined ||
      maxSurgeOutputW >= maxContinuousOutputW,
    { path: ["maxSurgeOutputW"], message: "Surge limit must cover the continuous limit." },
  );

const loads = {
  appliances: z.array(appliance).max(ENERGY_LIMITS.appliances),
  inverter: inverter.optional(),
};

const profile = z
  .strictObject({
    kind: z.literal("uniform-daylight"),
    startMinute: clock.optional(),
    endMinute: dayEnd.optional(),
  })
  .refine(
    (window) =>
      (window.startMinute ?? ENERGY_DEFAULTS.daylightStartMinute) <
      (window.endMinute ?? ENERGY_DEFAULTS.daylightEndMinute),
    "Illustrative daylight must start before it ends within one day.",
  );
const measurementPoint = {
  boundary: z.enum(["panel", "dc-bus", "battery"]),
  panelToBusEfficiency: efficiency.optional(),
  controllerMaxW: power.optional(),
};
const measured = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("instant"), powerW: power }),
  z
    .strictObject({
      kind: z.literal("profile"),
      sampleMinutes: divisorMinutes,
      samplesW: z.array(power).min(1).max(ENERGY_LIMITS.samples),
    })
    .refine((data) => data.samplesW.length * data.sampleMinutes === DAY_MINUTES, {
      path: ["samplesW"],
      message: "Provide exactly one day's worth of interval power averages.",
    }),
]);

const solarSource = z
  .discriminatedUnion("kind", [
    z.strictObject({
      kind: z.literal("rated"),
      arrayW: power,
      controllerMaxW: power.optional(),
      profile: profile.optional(),
    }),
    z.strictObject({
      kind: z.literal("daily"),
      dailyWh: nonnegative(ENERGY_LIMITS.powerW * 24),
      ...measurementPoint,
      profile: profile.optional(),
    }),
    z.strictObject({
      kind: z.literal("measured"),
      ...measurementPoint,
      measurement: measured,
    }),
  ])
  .refine(
    (input) =>
      input.kind === "rated" ||
      input.boundary === "panel" ||
      input.panelToBusEfficiency === undefined,
    {
      path: ["panelToBusEfficiency"],
      message: "Panel conversion applies only to panel-side measurements.",
    },
  );

const common = {
  engineVersion: z.literal(ENGINE_VERSION).optional(),
  assumptionsVersion: z.literal(ASSUMPTIONS_VERSION).optional(),
  overrides: assumptionOverrides.optional(),
};

const requestSchema = z.discriminatedUnion("mode", [
  z.strictObject({
    ...common,
    mode: z.literal("runtime"),
    ...loads,
    battery,
    atMinute: clock.optional(),
  }),
  z.strictObject({
    ...common,
    mode: z.literal("solar"),
    source: solarSource,
  }),
  z.strictObject({
    ...common,
    mode: z.literal("simulation"),
    ...loads,
    battery,
    source: solarSource.optional(),
    startMinute: clock.optional(),
    stepMinutes: divisorMinutes.optional(),
  }),
  z.strictObject({
    ...common,
    mode: z.literal("sizing"),
    ...loads,
    batteryPolicy,
    targetBackupHours: nonnegative(ENERGY_LIMITS.backupHours),
    backupAtMinute: clock.optional(),
  }),
]);

export type EnergyRequest = z.infer<typeof requestSchema>;
export type RequestFor<M extends EnergyRequest["mode"]> = Extract<EnergyRequest, { mode: M }>;
export type BatteryInput = z.infer<typeof battery>;
export type BatteryPolicy = z.infer<typeof batteryPolicy>;
export type LoadInput = z.infer<typeof appliance>;
export type InverterInput = z.infer<typeof inverter>;
export type SolarSource = z.infer<typeof solarSource>;
export type DaylightProfile = z.infer<typeof profile>;

export function resolveAssumptions(overrides: EnergyRequest["overrides"]) {
  return {
    ...ENERGY_DEFAULTS,
    ...overrides,
    chemistryUsable: { ...ENERGY_DEFAULTS.chemistryUsable, ...overrides?.chemistryUsable },
  };
}

export type Assumptions = ReturnType<typeof resolveAssumptions>;

function inPayloadBudget(value: unknown): boolean {
  let remaining = 16_000;
  function visit(item: unknown, depth: number): boolean {
    if (--remaining < 0 || depth > 10) return false;
    if (typeof item === "string") return item.length <= 80;
    if (item === null) return true;
    if (typeof item !== "object") return typeof item === "number" || typeof item === "boolean";
    if (Array.isArray(item)) {
      if (item.length > ENERGY_LIMITS.samples) return false;
      for (let index = 0; index < item.length; index++) {
        const entry = Object.getOwnPropertyDescriptor(item, index);
        if (!entry || !("value" in entry) || !visit(entry.value, depth + 1)) return false;
      }
      return true;
    }

    const prototype: unknown = Object.getPrototypeOf(item);
    if (prototype !== Object.prototype && prototype !== null) return false;
    let count = 0;
    for (const key in item) {
      if (!Object.hasOwn(item, key)) continue;
      if (++count > 32 || key.length > 80) return false;
      const field = Object.getOwnPropertyDescriptor(item, key);
      if (!field || !("value" in field) || !visit(field.value, depth + 1)) return false;
    }
    return true;
  }
  return visit(value, 0);
}

export function parseRequest(
  input: unknown,
): { ok: true; data: EnergyRequest } | { ok: false; issues: EnergyIssue[] } {
  if (!inPayloadBudget(input)) {
    return {
      ok: false,
      issues: [
        {
          code: "input_limit",
          path: [],
          message: "Input exceeds the supported JSON shape or size.",
        },
      ],
    };
  }

  const parsed = requestSchema.safeParse(input);
  if (parsed.success) return { ok: true, data: parsed.data };
  return {
    ok: false,
    issues: parsed.error.issues.slice(0, 32).map((issue) => {
      const path = issue.path.filter((part): part is string | number => typeof part !== "symbol");
      const version = path[0] === "engineVersion" || path[0] === "assumptionsVersion";
      return {
        code: version ? "unsupported_version" : "invalid_input",
        path,
        message: version
          ? "Requested calculation version is unavailable."
          : issue.code === "unrecognized_keys"
            ? "Unexpected input field."
            : issue.message,
      };
    }),
  };
}
