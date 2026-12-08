import { loadAt, prepareLoads } from "./appliances";
import { makeBattery } from "./battery";
import { assessPower, busDemand } from "./inverter";
import type { Warning } from "./types";
import type { Assumptions, RequestFor } from "./validation";

export function calculateRuntime(
  input: RequestFor<"runtime">,
  assumptions: Assumptions,
  warnings: Set<Warning>,
) {
  const loads = prepareLoads(input.appliances);
  const applianceDemand = loadAt(loads, input.atMinute);
  const demand = busDemand(applianceDemand, assumptions, input.inverter);
  const battery = makeBattery(input.battery, assumptions);
  const compatibility = assessPower(
    applianceDemand,
    demand,
    assumptions,
    warnings,
    input.inverter,
    input.battery.maxDischargeW,
  );

  let status: "estimated" | "no_discharge" | "at_or_below_reserve" | "unsupported" = "estimated";
  let runtimeHours: number | null = null;
  if (demand.disconnectedAcW > 0) {
    status = "unsupported";
  } else if (demand.totalW === 0) {
    status = "no_discharge";
  } else if (battery.availableDischargeWh === 0) {
    status = "at_or_below_reserve";
    runtimeHours = 0;
  } else {
    runtimeHours = battery.availableDischargeWh / demand.totalW;
  }

  return {
    status,
    runtimeHours,
    compatibility,
    battery,
    demand,
    applianceDemand,
    dailyApplianceWh: loads.reduce((total, load) => total + load.dailyWh, 0),
  };
}
