import { loadAt, loadBoundaries, prepareLoads } from "./appliances";
import { chemistryUsableFraction } from "./battery";
import { busDemand } from "./inverter";
import type { Warning } from "./types";
import { minutesToHours } from "./units";
import type { Assumptions, RequestFor } from "./validation";

export function calculateSizing(
  input: RequestFor<"sizing">,
  assumptions: Assumptions,
  warnings: Set<Warning>,
) {
  const loads = prepareLoads(input.appliances);
  const boundaries = loadBoundaries(loads);
  let dailyBusWh = 0;
  let acContinuousLowerBoundW = 0;
  let acSurgeLowerBoundW = 0;
  let acContinuousKnown = true;
  let acSurgeKnown = true;
  let hasDisconnectedAc = false;
  for (let index = 0; index + 1 < boundaries.length; index++) {
    const demand = loadAt(loads, boundaries[index]);
    const bus = busDemand(demand, assumptions, input.inverter);
    const hours = minutesToHours(boundaries[index + 1] - boundaries[index]);
    dailyBusWh += bus.totalW * hours;
    acContinuousLowerBoundW = Math.max(acContinuousLowerBoundW, demand.acRunningLowerBoundW);
    acSurgeLowerBoundW = Math.max(acSurgeLowerBoundW, demand.acSurgeLowerBoundW);
    acContinuousKnown &&= demand.acRunningKnown;
    acSurgeKnown &&= demand.acSurgeKnown;
    hasDisconnectedAc ||= bus.disconnectedAcW > 0;
    if (demand.dutyAveraged) warnings.add("duty_cycle_averaged");
  }

  if (!acContinuousKnown) warnings.add("appliance_running_power_unknown");
  if (!acSurgeKnown) warnings.add("appliance_startup_surge_unknown");
  if (hasDisconnectedAc) warnings.add("ac_inverter_disabled");
  if (acContinuousLowerBoundW > 0 && input.inverter?.acEfficiencyBasis === "overall") {
    warnings.add("ac_overall_efficiency_includes_overhead");
  }
  warnings.add("equipment_compatibility_unverified");

  const backup = busDemand(loadAt(loads, input.backupAtMinute), assumptions, input.inverter);
  const requiredDischargeWh =
    backup.disconnectedAcW > 0
      ? null
      : input.targetBackupHours * backup.totalW * (1 + assumptions.batteryHeadroom);
  const userReserve = input.batteryPolicy.userReserveFraction ?? assumptions.reserveFraction;
  const capacityFactor = input.batteryPolicy.capacityFactor ?? assumptions.capacityFactor;
  const usableNominalFraction = Math.min(
    1 - userReserve,
    chemistryUsableFraction(input.batteryPolicy, assumptions),
  );

  if (usableNominalFraction === 0 || userReserve === 1)
    warnings.add("battery_capacity_unavailable");
  const requiredNominalWh =
    requiredDischargeWh !== null && usableNominalFraction > 0
      ? requiredDischargeWh / (capacityFactor * usableNominalFraction)
      : null;
  const requiredDeclaredUsableWh =
    requiredDischargeWh !== null && userReserve < 1
      ? requiredDischargeWh / (capacityFactor * (1 - userReserve))
      : null;

  const batteryShare = assumptions.batteryServedShare;
  const solarYield = assumptions.peakSunHours * assumptions.solarFactor;
  if (input.overrides?.batteryServedShare === undefined && dailyBusWh > 0) {
    warnings.add("battery_share_assumed");
  }
  const solarArrayW =
    solarYield === 0 || hasDisconnectedAc
      ? null
      : (dailyBusWh *
          (1 - batteryShare + batteryShare / assumptions.chargeEfficiency) *
          (1 + assumptions.solarHeadroom)) /
        solarYield;
  if (solarArrayW === null) warnings.add("solar_sizing_unavailable");

  return {
    status:
      requiredNominalWh === null ||
      requiredDeclaredUsableWh === null ||
      solarArrayW === null ||
      !acContinuousKnown ||
      !acSurgeKnown
        ? ("partial_estimate" as const)
        : ("estimated" as const),
    targetBackupHours: input.targetBackupHours,
    backupBusW: backup.disconnectedAcW > 0 ? null : backup.totalW,
    dailyApplianceWh: loads.reduce((total, load) => total + load.dailyWh, 0),
    dailyBusWh: hasDisconnectedAc ? null : dailyBusWh,
    requiredDischargeWh,
    requiredNominalWh,
    requiredDeclaredUsableWh,
    solarArrayW,
    inverterContinuousMinimumW: acContinuousLowerBoundW * (1 + assumptions.inverterHeadroom),
    inverterContinuousKnown: acContinuousKnown,
    inverterSimultaneousSurgeMinimumW: acSurgeLowerBoundW,
    inverterSimultaneousSurgeKnown: acSurgeKnown,
  };
}
