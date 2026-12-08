import type { ApplianceDemand } from "./appliances";
import type { EquipmentStatus, Warning } from "./types";
import type { Assumptions, InverterInput } from "./validation";

export function busDemand(
  load: ApplianceDemand,
  assumptions: Assumptions,
  inverter?: InverterInput,
) {
  const state = inverter?.state ?? "auto";
  const enabled = state === "on" || (state === "auto" && load.acW > 0);
  const suppliedAcW = enabled ? load.acW : 0;
  const overall = inverter?.acEfficiencyBasis === "overall";
  const idleW =
    inverter?.idleW ??
    (inverter?.kind === "portable" ? assumptions.portableIdleW : assumptions.standaloneIdleW);
  const inverterIdleW = enabled && (!overall || suppliedAcW === 0) ? idleW : 0;
  const dcIdleW = load.dcW > 0 ? assumptions.dcIdleW : 0;
  const acBusW = suppliedAcW / assumptions.acEfficiency;
  const dcBusW = load.dcW / assumptions.dcEfficiency;

  return {
    applianceAcW: suppliedAcW,
    applianceDcW: load.dcW,
    disconnectedAcW: load.acW - suppliedAcW,
    acLossW: acBusW - suppliedAcW,
    dcLossW: dcBusW - load.dcW,
    inverterIdleW,
    dcIdleW,
    totalW: acBusW + dcBusW + inverterIdleW + dcIdleW,
  };
}

export type BusDemand = ReturnType<typeof busDemand>;

export function assessPower(
  load: ApplianceDemand,
  demand: BusDemand,
  assumptions: Assumptions,
  warnings: Set<Warning>,
  inverter?: InverterInput,
  dischargeLimitW?: number,
): EquipmentStatus {
  let exceeds = false;
  let unverified = false;
  if (load.dutyAveraged) warnings.add("duty_cycle_averaged");
  if (demand.disconnectedAcW > 0) {
    warnings.add("ac_inverter_disabled");
    unverified = true;
  }
  if (!load.acRunningKnown || !load.dcRunningKnown) {
    warnings.add("appliance_running_power_unknown");
    unverified = true;
  }
  if (!load.acSurgeKnown || !load.dcSurgeKnown) {
    warnings.add("appliance_startup_surge_unknown");
    unverified = true;
  }
  if (load.acW > 0) {
    if (inverter?.acEfficiencyBasis === "overall") {
      warnings.add("ac_overall_efficiency_includes_overhead");
    }

    if (inverter?.maxContinuousOutputW === undefined) {
      warnings.add("inverter_continuous_limit_unknown");
      unverified = true;
    } else if (load.acRunningLowerBoundW > inverter.maxContinuousOutputW) {
      warnings.add("inverter_continuous_overload");
      exceeds = true;
    }
    if (inverter?.maxSurgeOutputW === undefined) {
      warnings.add("inverter_surge_limit_unknown");
      unverified = true;
    } else if (load.acSurgeLowerBoundW > inverter.maxSurgeOutputW) {
      warnings.add("inverter_surge_overload");
      exceeds = true;
    }
  }
  if (demand.totalW > 0) {
    if (dischargeLimitW === undefined) {
      warnings.add("battery_discharge_limit_unknown");
      unverified = true;
    } else {
      const runningBusW =
        (demand.disconnectedAcW > 0 ? 0 : load.acRunningLowerBoundW / assumptions.acEfficiency) +
        load.dcRunningLowerBoundW / assumptions.dcEfficiency +
        demand.inverterIdleW +
        demand.dcIdleW;
      const surgeBusW =
        (demand.disconnectedAcW > 0 ? 0 : load.acSurgeLowerBoundW / assumptions.acEfficiency) +
        load.dcSurgeLowerBoundW / assumptions.dcEfficiency +
        demand.inverterIdleW +
        demand.dcIdleW;
      if (Math.max(demand.totalW, runningBusW, surgeBusW) > dischargeLimitW) {
        warnings.add("battery_discharge_overload");
        exceeds = true;
      }
    }
  }
  return exceeds ? "exceeds_known_limit" : unverified ? "unverified" : "within_provided_limits";
}
