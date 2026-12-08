import { ampHoursToWattHours } from "./units";
import type { Assumptions, BatteryInput, BatteryPolicy } from "./validation";

export function chemistryUsableFraction(policy: BatteryPolicy, assumptions: Assumptions): number {
  if (policy.manufacturerUsableFraction !== undefined) return policy.manufacturerUsableFraction;
  if (policy.chemistry === "custom") return policy.customUsableFraction!;
  return assumptions.chemistryUsable[policy.chemistry];
}

export function makeBattery(input: BatteryInput, assumptions: Assumptions) {
  const declaredCapacityWh =
    input.capacity.unit === "Wh"
      ? input.capacity.wattHours
      : ampHoursToWattHours(input.capacity.voltageV, input.capacity.capacityAh);
  const capacityFactor = input.capacityFactor ?? assumptions.capacityFactor;
  const effectiveCapacityWh = declaredCapacityWh * capacityFactor;
  const initialSoc = input.initialSoc ?? assumptions.initialSoc;
  const userReserveFraction = input.userReserveFraction ?? assumptions.reserveFraction;
  const chemistryLimit =
    input.basis === "nominal" ? chemistryUsableFraction(input, assumptions) : null;
  const chemistryReserve = chemistryLimit === null ? 0 : 1 - chemistryLimit;
  const effectiveReserveFraction = Math.max(userReserveFraction, chemistryReserve);
  const initialStoredWh = effectiveCapacityWh * initialSoc;
  const reserveWh = effectiveCapacityWh * effectiveReserveFraction;

  return {
    basis: input.basis,
    declaredCapacityWh,
    capacityFactor,
    effectiveCapacityWh,
    initialSoc,
    userReserveFraction,
    chemistryUsableFraction: chemistryLimit,
    effectiveReserveFraction,
    reserveWh,
    initialStoredWh,
    availableDischargeWh: Math.max(0, initialStoredWh - reserveWh),
  };
}
