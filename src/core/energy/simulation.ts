import { loadAt, loadBoundaries, prepareLoads } from "./appliances";
import { makeBattery } from "./battery";
import { transferEnergy } from "./charging";
import { ENERGY_DEFAULTS } from "./defaults";
import { assessPower, busDemand } from "./inverter";
import { NO_SOLAR_TIMELINE, prepareSolar } from "./solar";
import type { EnergyEvent, EquipmentStatus, Warning } from "./types";
import { clockMinute, DAY_MINUTES, minutesToHours } from "./units";
import type { Assumptions, RequestFor } from "./validation";

function emptyLedger() {
  return {
    solarBusWh: 0,
    upstreamCurtailedWh: 0,
    directSolarToLoadBusWh: 0,
    requestedLoadBusWh: 0,
    unmetLoadBusWh: 0,
    requestedAcApplianceWh: 0,
    requestedDcApplianceWh: 0,
    servedAcApplianceWh: 0,
    servedDcApplianceWh: 0,
    unmetApplianceWh: 0,
    acLossWh: 0,
    dcLossWh: 0,
    inverterIdleWh: 0,
    dcIdleWh: 0,
    storedChargeWh: 0,
    chargingLossWh: 0,
    dischargedWh: 0,
    curtailedSolarBusWh: 0,
  };
}
type EnergyLedger = ReturnType<typeof emptyLedger>;
const ledgerFields = Object.keys(emptyLedger()) as (keyof EnergyLedger)[];

function addLedger(target: EnergyLedger, increment: EnergyLedger) {
  for (const field of ledgerFields) target[field] += increment[field];
}

function eventAtStart(reached: boolean): EnergyEvent {
  return reached
    ? { state: "at_start", elapsedMinutes: 0 }
    : { state: "not_reached", elapsedMinutes: null };
}

function firstEvent(current: EnergyEvent, atMinute: number | null): EnergyEvent {
  if (current.state !== "not_reached" || atMinute === null) return current;
  return atMinute === 0
    ? { state: "at_start", elapsedMinutes: 0 }
    : { state: "reached", elapsedMinutes: atMinute };
}

export function simulateEnergy(
  input: RequestFor<"simulation">,
  assumptions: Assumptions,
  warnings: Set<Warning>,
) {
  const solar = input.source ? prepareSolar(input.source, assumptions, warnings, true) : null;
  if (solar && !solar.ok) return { ok: false as const, issue: solar.issue };
  const solarTimeline = solar?.solar.timeline ?? NO_SOLAR_TIMELINE;
  const startMinute = input.startMinute ?? 0;
  const stepMinutes = input.stepMinutes ?? ENERGY_DEFAULTS.simulationStepMinutes;
  const battery = makeBattery(input.battery, assumptions);
  const loads = prepareLoads(input.appliances);
  const boundaries = new Set([0, DAY_MINUTES]);
  const demandBoundaries = new Set(
    loadBoundaries(loads).map((minute) => clockMinute(minute - startMinute + DAY_MINUTES)),
  );
  for (const minute of demandBoundaries) boundaries.add(minute);
  for (const minute of solarTimeline.boundaries) {
    boundaries.add(clockMinute(minute - startMinute + DAY_MINUTES));
  }
  for (let minute = stepMinutes; minute < DAY_MINUTES; minute += stepMinutes)
    boundaries.add(minute);
  const timeline = [...boundaries].sort((a, b) => a - b);

  let storedWh = battery.initialStoredWh;
  let firstReserve = eventAtStart(storedWh <= battery.reserveWh);
  let firstFull = eventAtStart(storedWh >= battery.effectiveCapacityWh);
  let firstUnmet = eventAtStart(false);
  let compatibility: EquipmentStatus = "within_provided_limits";
  const totals = emptyLedger();
  const intervals: {
    elapsedStartMinute: number;
    clockStartMinute: number;
    durationMinutes: number;
    startStoredWh: number;
    endStoredWh: number;
    energy: EnergyLedger;
  }[] = [];

  let segment = 0;
  let appliance = loadAt(loads, startMinute);
  let demand = busDemand(appliance, assumptions, input.inverter);
  for (let stepStart = 0; stepStart < DAY_MINUTES; stepStart += stepMinutes) {
    const stepStartStoredWh = storedWh;
    const step = emptyLedger();
    const stepEnd = stepStart + stepMinutes;
    while (timeline[segment] < stepEnd) {
      const from = timeline[segment++];
      const to = timeline[segment];
      const minute = clockMinute(startMinute + from);
      const hours = minutesToHours(to - from);
      // Solar samples and report steps can split a span with unchanged appliance demand.
      if (from !== 0 && demandBoundaries.has(from)) {
        appliance = loadAt(loads, minute);
        demand = busDemand(appliance, assumptions, input.inverter);
      }
      const power = solarTimeline.at(minute);
      const estimate = assessPower(
        appliance,
        demand,
        assumptions,
        warnings,
        input.inverter,
        input.battery.maxDischargeW,
      );
      if (estimate === "exceeds_known_limit" || compatibility === "within_provided_limits") {
        compatibility = estimate;
      }
      if (
        power.busW > demand.totalW &&
        input.battery.maxChargeInputW === undefined &&
        input.battery.maxStoredChargeW === undefined
      ) {
        warnings.add("battery_charge_limit_unknown");
      }

      const transfer = transferEnergy({
        storedWh,
        hours,
        solarBusW: power.busW,
        demandBusW: demand.totalW,
        reserveWh: battery.reserveWh,
        maxCapacityWh: battery.effectiveCapacityWh,
        chargeEfficiency: assumptions.chargeEfficiency,
        chargeLimitW: input.battery.maxChargeInputW,
        storedChargeLimitW: input.battery.maxStoredChargeW,
        dischargeLimitW: input.battery.maxDischargeW,
      });
      const requestedBusWh = demand.totalW * hours;
      const servedFraction =
        requestedBusWh === 0
          ? 1
          : Math.min(1, (transfer.directWh + transfer.dischargedWh) / requestedBusWh);
      if (servedFraction > 0 && servedFraction < 1) {
        warnings.add("partial_supply_allocated_proportionally");
      }
      const servedAcWh = demand.applianceAcW * hours * servedFraction;
      const servedDcWh = demand.applianceDcW * hours * servedFraction;
      const requestedAcWh = appliance.acW * hours;
      const requestedDcWh = appliance.dcW * hours;

      addLedger(step, {
        solarBusWh: power.busW * hours,
        upstreamCurtailedWh: power.upstreamCurtailedW * hours,
        directSolarToLoadBusWh: transfer.directWh,
        requestedLoadBusWh: requestedBusWh,
        unmetLoadBusWh: transfer.unmetBusWh,
        requestedAcApplianceWh: requestedAcWh,
        requestedDcApplianceWh: requestedDcWh,
        servedAcApplianceWh: servedAcWh,
        servedDcApplianceWh: servedDcWh,
        unmetApplianceWh: Math.max(0, requestedAcWh - servedAcWh + (requestedDcWh - servedDcWh)),
        acLossWh: demand.acLossW * hours * servedFraction,
        dcLossWh: demand.dcLossW * hours * servedFraction,
        inverterIdleWh: demand.inverterIdleW * hours * servedFraction,
        dcIdleWh: demand.dcIdleW * hours * servedFraction,
        storedChargeWh: transfer.storedChargeWh,
        chargingLossWh: transfer.chargingLossWh,
        dischargedWh: transfer.dischargedWh,
        curtailedSolarBusWh: transfer.curtailedBusWh,
      });
      storedWh = transfer.finalStoredWh;
      const elapsed = (offset: number | null) =>
        offset === null ? null : Math.min(to, from + offset);
      firstReserve = firstEvent(firstReserve, elapsed(transfer.reserveAfterMinutes));
      firstFull = firstEvent(firstFull, elapsed(transfer.fullAfterMinutes));
      firstUnmet = firstEvent(
        firstUnmet,
        demand.disconnectedAcW > 0 ? from : elapsed(transfer.firstUnmetAfterMinutes),
      );
    }
    addLedger(totals, step);
    intervals.push({
      elapsedStartMinute: stepStart,
      clockStartMinute: clockMinute(startMinute + stepStart),
      durationMinutes: stepMinutes,
      startStoredWh: stepStartStoredWh,
      endStoredWh: storedWh,
      energy: step,
    });
  }

  return {
    ok: true as const,
    result: {
      status:
        firstUnmet.state === "not_reached"
          ? ("modeled_demand_served" as const)
          : ("unmet_demand" as const),
      compatibility,
      battery,
      solar: solar?.solar.summary ?? null,
      startMinute,
      durationMinutes: DAY_MINUTES,
      stepMinutes,
      finalStoredWh: storedWh,
      finalSoc: storedWh / battery.effectiveCapacityWh,
      firstReserve,
      firstFull,
      firstUnmet,
      totals,
      intervals,
    },
  };
}

export type SimulationResult = Extract<ReturnType<typeof simulateEnergy>, { ok: true }>["result"];
