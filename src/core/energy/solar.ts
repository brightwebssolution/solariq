import { DAY_MINUTES, minutesToHours } from "./units";
import type { EnergyIssue, Warning } from "./types";
import { ENERGY_DEFAULTS } from "./defaults";
import type { Assumptions, DaylightProfile, SolarSource } from "./validation";

type SolarPower = { busW: number; upstreamCurtailedW: number };
type SolarTimeline = {
  boundaries: readonly number[];
  at: (minute: number) => SolarPower;
};

export type SolarSummary = {
  mode: SolarSource["kind"];
  boundary: "panel" | "dc-bus" | "battery";
  provenance: "modeled" | "measured" | "reported-daily";
  sourcePowerW: number | null;
  sourceDailyWh: number | null;
  arrayNameplateW: number | null;
  busPotentialWh: number | null;
  busPowerW: number | null;
  busDailyWh: number | null;
  upstreamCurtailedWh: number | null;
  profileKind: "uniform-daylight" | "measured" | null;
};

type PreparedSolar = { summary: SolarSummary; timeline: SolarTimeline | null };
type SolarPreparation = { ok: true; solar: PreparedSolar } | { ok: false; issue: EnergyIssue };

const zeroPower: SolarPower = { busW: 0, upstreamCurtailedW: 0 };
export const NO_SOLAR_TIMELINE: SolarTimeline = { boundaries: [], at: () => zeroPower };

function civilDaylight(profile: DaylightProfile) {
  const start = profile.startMinute ?? ENERGY_DEFAULTS.daylightStartMinute;
  const end = profile.endMinute ?? ENERGY_DEFAULTS.daylightEndMinute;
  return { start, end, hours: minutesToHours(end - start) };
}

function capPower(busPotentialW: number, capW?: number): SolarPower {
  const busW = Math.min(busPotentialW, capW ?? busPotentialW);
  return { busW, upstreamCurtailedW: busPotentialW - busW };
}

function uniform(start: number, end: number, daylightPower: SolarPower): SolarTimeline {
  return {
    boundaries: [start, end],
    at: (minute) => (minute >= start && minute < end ? daylightPower : zeroPower),
  };
}

export function prepareSolar(
  input: SolarSource,
  assumptions: Assumptions,
  warnings: Set<Warning>,
  requireTimeline = false,
): SolarPreparation {
  const summary: SolarSummary = {
    mode: input.kind,
    boundary: input.kind === "rated" ? "panel" : input.boundary,
    provenance:
      input.kind === "rated" ? "modeled" : input.kind === "daily" ? "reported-daily" : "measured",
    sourcePowerW: null,
    sourceDailyWh: null,
    arrayNameplateW: null,
    busPotentialWh: null,
    busPowerW: null,
    busDailyWh: null,
    upstreamCurtailedWh: null,
    profileKind: null,
  };
  let timeline: SolarTimeline | null = null;
  const source = ["source"];

  if (input.kind === "rated") {
    summary.arrayNameplateW = input.arrayW;
    summary.sourceDailyWh = input.arrayW * assumptions.peakSunHours;
    summary.busPotentialWh = summary.sourceDailyWh * assumptions.solarFactor;

    if (input.arrayW > 0 && input.controllerMaxW === undefined) {
      warnings.add("solar_controller_limit_unknown");
    }

    if (input.profile) {
      const { start, end, hours } = civilDaylight(input.profile);
      if (assumptions.peakSunHours > hours && input.arrayW > 0) {
        return {
          ok: false,
          issue: {
            code: "impossible_solar_profile",
            path: [...source, "profile"],
            message: "Equivalent full-sun hours exceed the selected daylight duration.",
          },
        };
      }
      const power = capPower(summary.busPotentialWh / hours, input.controllerMaxW);
      timeline = uniform(start, end, power);
      summary.busDailyWh = power.busW * hours;
      summary.upstreamCurtailedWh = power.upstreamCurtailedW * hours;
      summary.profileKind = "uniform-daylight";
      warnings.add("solar_profile_modeled");
    } else if (summary.busPotentialWh === 0) {
      timeline = NO_SOLAR_TIMELINE;
      summary.busDailyWh = 0;
      summary.upstreamCurtailedWh = 0;
    }
  } else {
    const factor =
      input.boundary === "dc-bus"
        ? 1
        : input.boundary === "panel"
          ? (input.panelToBusEfficiency ?? null)
          : null;
    const modeledAtPanel = input.boundary === "panel" && factor !== null;
    const modeledCapW = modeledAtPanel ? input.controllerMaxW : undefined;

    if (requireTimeline && factor === null) {
      const atBattery = input.boundary === "battery";
      return {
        ok: false,
        issue: {
          code: atBattery ? "battery_measurement_not_bus_supply" : "panel_efficiency_required",
          path: [...source, atBattery ? "boundary" : "panelToBusEfficiency"],
          message: atBattery
            ? "Battery-side energy cannot establish solar available at the shared DC bus."
            : "Provide a panel-to-bus efficiency for panel-side measurements.",
        },
      };
    }
    if (modeledAtPanel) {
      warnings.add("panel_to_bus_conversion_estimated");
      if (modeledCapW === undefined) warnings.add("solar_controller_limit_unknown");
    }

    if (input.kind === "daily") {
      summary.sourceDailyWh = input.dailyWh;
      summary.busPotentialWh = factor === null ? null : input.dailyWh * factor;
      if (input.profile && summary.busPotentialWh !== null) {
        const { start, end, hours } = civilDaylight(input.profile);
        const power = capPower(summary.busPotentialWh / hours, modeledCapW);
        timeline = uniform(start, end, power);
        summary.busDailyWh = power.busW * hours;
        summary.upstreamCurtailedWh = power.upstreamCurtailedW * hours;
        summary.profileKind = "uniform-daylight";
        warnings.add("solar_profile_modeled");
      } else if (
        summary.busPotentialWh !== null &&
        (modeledCapW === undefined || summary.busPotentialWh === 0)
      ) {
        summary.busDailyWh = summary.busPotentialWh;
        summary.upstreamCurtailedWh = 0;
        if (summary.busDailyWh === 0) timeline = NO_SOLAR_TIMELINE;
      }
    } else if (input.measurement.kind === "instant") {
      summary.sourcePowerW = input.measurement.powerW;
      if (factor !== null) {
        summary.busPowerW = capPower(summary.sourcePowerW * factor, modeledCapW).busW;
      }
    } else {
      const { samplesW, sampleMinutes } = input.measurement;
      const sampleHours = minutesToHours(sampleMinutes);
      let rawW = 0;
      for (const sample of samplesW) rawW += sample;
      summary.sourceDailyWh = rawW * sampleHours;
      summary.profileKind = "measured";

      if (factor !== null) {
        let busW = 0;
        let curtailedW = 0;
        for (const sample of samplesW) {
          const power = capPower(sample * factor, modeledCapW);
          busW += power.busW;
          curtailedW += power.upstreamCurtailedW;
        }
        summary.busPotentialWh = summary.sourceDailyWh * factor;
        summary.busDailyWh = busW * sampleHours;
        summary.upstreamCurtailedWh = curtailedW * sampleHours;
        timeline = {
          boundaries: Array.from(
            { length: samplesW.length },
            (_, index) => index * sampleMinutes,
          ).filter((minute) => minute < DAY_MINUTES),
          at: (minute) =>
            capPower(samplesW[Math.floor(minute / sampleMinutes)] * factor, modeledCapW),
        };
      }
    }
  }

  if (requireTimeline && !timeline) {
    return {
      ok: false,
      issue: {
        code: "profile_required",
        path: source,
        message:
          "Simulation needs a full-day measured profile or an explicitly selected illustrative profile.",
      },
    };
  }
  return { ok: true, solar: { summary, timeline } };
}
