import { ASSUMPTIONS_VERSION, ENGINE_VERSION } from "./defaults";
import { calculateRuntime } from "./runtime";
import { simulateEnergy } from "./simulation";
import { calculateSizing } from "./sizing";
import { prepareSolar } from "./solar";
import type { EnergyIssue, Warning } from "./types";
import { parseRequest, resolveAssumptions, type EnergyRequest } from "./validation";

export {
  ASSUMPTIONS_VERSION,
  ENERGY_DEFAULTS,
  ENERGY_LIMITS,
  ENERGY_TOLERANCE,
  ENGINE_VERSION,
} from "./defaults";
export { ampHoursToWattHours, minutesToHours, percentToFraction, wattsToWattHours } from "./units";
export type { EnergyEvent, EnergyIssue, EquipmentStatus, Warning } from "./types";
export type { EnergyRequest, RequestFor } from "./validation";
export type { SimulationResult } from "./simulation";

const versions = {
  engineVersion: ENGINE_VERSION,
  assumptionsVersion: ASSUMPTIONS_VERSION,
} as const;

export type CalculationFailure = typeof versions & { ok: false; issues: EnergyIssue[] };

function invalid(issues: EnergyIssue[]): CalculationFailure {
  return { ...versions, ok: false, issues };
}

export function calculateEnergy(raw: unknown) {
  const parsed = parseRequest(raw);
  if (!parsed.ok) return invalid(parsed.issues);
  const input = parsed.data;
  const assumptions = resolveAssumptions(input.overrides);
  const warnings = new Set<Warning>();

  function complete<M extends EnergyRequest["mode"], R>(mode: M, result: R) {
    return {
      ...versions,
      ok: true as const,
      mode,
      input: { ...input, ...versions },
      assumptions,
      warnings: [...warnings],
      result,
    };
  }

  switch (input.mode) {
    case "runtime":
      return complete(input.mode, calculateRuntime(input, assumptions, warnings));
    case "sizing":
      return complete(input.mode, calculateSizing(input, assumptions, warnings));
    case "solar": {
      const result = prepareSolar(input.source, assumptions, warnings);
      return result.ok ? complete(input.mode, result.solar.summary) : invalid([result.issue]);
    }
    case "simulation": {
      const result = simulateEnergy(input, assumptions, warnings);
      return result.ok ? complete(input.mode, result.result) : invalid([result.issue]);
    }
  }
}

export type Calculation = ReturnType<typeof calculateEnergy>;
export type SuccessfulCalculation = Extract<Calculation, { ok: true }>;

const scenarioNames = ["conservative", "expected", "optimistic"] as const;
type ScenarioName = (typeof scenarioNames)[number];
export type ScenarioInput = { name: ScenarioName; input: EnergyRequest };

export function compareScenarios(raw: unknown) {
  const mismatch = (path: (string | number)[], message: string) =>
    invalid([{ code: "scenario_mismatch", path, message }]);

  if (!Array.isArray(raw) || raw.length < 2 || raw.length > 3) {
    return mismatch([], "Supply two or three explicitly configured scenarios.");
  }

  const results: { name: ScenarioName; calculation: SuccessfulCalculation }[] = [];
  const names = new Set<ScenarioName>();
  for (let index = 0; index < raw.length; index++) {
    const candidate: unknown = Object.getOwnPropertyDescriptor(raw, index)?.value;
    if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) {
      return mismatch([index], "Each scenario needs a name and calculation input.");
    }
    const name: unknown = Object.getOwnPropertyDescriptor(candidate, "name")?.value;
    const input: unknown = Object.getOwnPropertyDescriptor(candidate, "input")?.value;
    const scenario = scenarioNames.find((option) => option === name);
    if (scenario === undefined || names.has(scenario)) {
      return mismatch([index, "name"], "Use a distinct conservative, expected or optimistic name.");
    }

    const calculation = calculateEnergy(input);
    if (!calculation.ok) {
      return invalid(
        calculation.issues.map((issue) => ({ ...issue, path: [index, "input", ...issue.path] })),
      );
    }
    if (results.length > 0 && results[0].calculation.mode !== calculation.mode) {
      return mismatch([index, "input", "mode"], "Scenarios must use the same calculation mode.");
    }

    names.add(scenario);
    results.push({ name: scenario, calculation });
  }
  return { ...versions, ok: true as const, mode: "comparison" as const, scenarios: results };
}
