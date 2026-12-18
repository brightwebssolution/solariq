import type { EnergyEvent, Warning } from "../../core/energy";
import type { ReportMember } from "./orchestration";

export type Metric = readonly [label: string, value: string];

const number = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });
export function quantity(value: number | null | undefined, unit: string) {
  return value === undefined || value === null ? "Unavailable" : number.format(value) + " " + unit;
}
export function energy(value: number | null | undefined) {
  return quantity(value, "Wh");
}
export function dailyEnergy(value: number | null) {
  return value === null
    ? "Unavailable"
    : energy(value) + " (" + quantity(value / 1000, "kWh") + ")";
}
export function clockTime(minutes: number) {
  const minute = Math.floor(minutes) % 1440;
  return (
    String(Math.floor(minute / 60)).padStart(2, "0") + ":" + String(minute % 60).padStart(2, "0")
  );
}
export function eventTime(event: EnergyEvent, start: number) {
  if (event.state === "not_reached") return "Not reached";
  if (event.state === "at_start") return "At start (" + clockTime(start) + ")";
  return (
    clockTime(start + event.elapsedMinutes) + " · " + quantity(event.elapsedMinutes, "min elapsed")
  );
}

export function metricNotes(member: ReportMember): Record<string, string> {
  const c = member.calculation;
  const percent = (fraction: number) => quantity(fraction * 100, "%");
  if (c.mode === "runtime") {
    const { battery, demand, runtimeHours, energy: used } = c.result;
    return {
      "Estimated runtime":
        runtimeHours === null
          ? "Requires a battery draw and a supported power path for the load."
          : energy(battery.availableDischargeWh) +
            " available ÷ " +
            quantity(demand.totalW, "W") +
            " battery draw.",
      "Available battery energy":
        energy(battery.effectiveCapacityWh) +
        " effective capacity × " +
        percent(battery.initialSoc) +
        " starting charge − " +
        energy(battery.reserveWh) +
        " reserve, with a minimum of 0 Wh.",
      "Declared battery capacity":
        "Uses Wh directly. For an amp-hour rating, volts × amp-hours gives Wh. The capacity factor adjusts this rating before reserve and charge are applied.",
      "Estimated energy delivered to appliances":
        used.deliveredWh === null
          ? "Requires a runtime estimate and sufficient equipment output."
          : "Power supplied to the appliances × runtime before rounding.",
      "Total appliance load": "AC watts plus DC watts demanded by appliances running at this time.",
      "Battery-side demand":
        "Supplied appliance watts + conversion losses + inverter and DC overheads.",
      "AC conversion loss":
        "Supplied AC watts ÷ " +
        percent(c.assumptions.acEfficiency) +
        " assumed AC efficiency, minus supplied AC watts.",
      "DC conversion loss":
        "DC appliance watts ÷ " +
        percent(c.assumptions.dcEfficiency) +
        " assumed DC efficiency, minus DC appliance watts.",
      "Inverter overhead":
        "Separate power for running the inverter when applicable. Overall AC efficiency can already include this draw.",
    };
  }
  if (c.mode === "solar")
    return {
      "Modeled daily bus potential":
        "Rated array watts × peak sun hours × system derating. Divide Wh by 1,000 for kWh.",
      "Power at DC bus":
        "Applies the relevant conversion and controller limits to the input power.",
      "Daily energy at DC bus":
        "Energy after applicable conversion and clipping. Divide Wh by 1,000 for kWh.",
      "Controller clipping": "Energy above the controller limit over the modeled solar period.",
    };
  if (c.mode === "sizing")
    return {
      "Required nominal battery":
        "Backup watts × target hours, with headroom, divided by the usable fraction and capacity factor. Divide Wh by 1,000 for kWh.",
      "Required usable battery":
        "Backup watts × target hours, with headroom, adjusted for reserve and the capacity factor. Divide Wh by 1,000 for kWh.",
      "Estimated solar array":
        "Daily battery-side energy, adjusted for charging losses and headroom, divided by peak sun hours × solar derating.",
      "Daily appliance energy": "Adds appliance watts × scheduled hours for each appliance.",
      "Daily battery-side energy":
        "Adds AC and DC conversion losses and equipment overheads to appliance energy.",
      "Inverter continuous requirement":
        "Peak combined running AC power across the schedule, plus inverter headroom.",
      "Simultaneous startup envelope":
        "Combined known AC power needed if overlapping appliances start together.",
    };
  return {
    "End-of-day battery charge":
      "Final stored Wh ÷ effective capacity Wh, expressed as a percentage.",
    "Final stored battery energy":
      "Starting stored energy + energy stored from charging − battery discharge.",
    "Battery-only runtime":
      "Available battery Wh ÷ battery-side W at the selected time with solar excluded.",
    "Declared battery capacity":
      "Uses Wh directly. For an amp-hour rating, volts × amp-hours gives Wh.",
    "Available energy at start":
      "Starting stored Wh minus the retained reserve, with a minimum of 0 Wh.",
    "Solar at DC bus":
      "Adds energy that reaches the DC bus in each modeled interval. Divide Wh by 1,000 for kWh.",
    "Energy delivered to appliances":
      "Adds AC and DC energy actually supplied across the modeled intervals.",
    "Battery charge stored": "Energy sent to the battery after applying charging efficiency.",
    "Battery discharge": "Adds energy drawn from the battery across the modeled intervals.",
    "AC conversion loss":
      "Adds the difference between AC input and output power × interval duration.",
    "DC conversion loss":
      "Adds the difference between DC input and output power × interval duration.",
    "Inverter overhead":
      "Adds inverter idle watts × time whenever the model applies a separate idle draw.",
    "DC overhead": "Adds DC overhead watts × time while the corresponding DC loads operate.",
    "Battery charging loss": "Energy sent to the battery minus the energy stored.",
    "Curtailed solar": "Adds controller clipping and solar the system could neither use nor store.",
    "Unmet appliance demand": "Requested appliance energy minus the energy supplied.",
  };
}

export function resultsMetrics(member: ReportMember): Metric[] {
  const calculation = member.calculation;
  switch (calculation.mode) {
    case "runtime": {
      const r = calculation.result;
      return [
        [
          "Estimated runtime",
          r.status === "no_discharge"
            ? "No battery demand"
            : r.status === "unsupported"
              ? "AC load disconnected"
              : quantity(r.runtimeHours, "h"),
        ],
        ["Declared battery capacity", energy(r.battery.declaredCapacityWh)],
        ["Available battery energy", energy(r.battery.availableDischargeWh)],
        ["Estimated energy delivered to appliances", energy(r.energy.deliveredWh)],
        ["Total appliance load", quantity(r.applianceDemand.acW + r.applianceDemand.dcW, "W")],
        ["Battery-side demand", quantity(r.demand.totalW, "W")],
        ["AC conversion loss", quantity(r.demand.acLossW, "W")],
        ["DC conversion loss", quantity(r.demand.dcLossW, "W")],
        ["Inverter overhead", quantity(r.demand.inverterIdleW, "W")],
        ["Equipment compatibility", compatibility(r.compatibility)],
      ];
    }
    case "solar": {
      const r = calculation.result;
      const modeled = r.mode === "rated";
      return [
        [
          modeled
            ? "Modeled daily bus potential"
            : r.sourcePowerW !== null
              ? "Measured power"
              : "Reported daily energy",
          modeled
            ? dailyEnergy(r.busPotentialWh)
            : r.sourcePowerW !== null
              ? quantity(r.sourcePowerW, "W")
              : dailyEnergy(r.sourceDailyWh),
        ],
        ...(r.arrayNameplateW !== null
          ? ([["Rated array", quantity(r.arrayNameplateW, "W")]] as const)
          : []),
        ...(r.busPowerW !== null
          ? ([["Power at DC bus", quantity(r.busPowerW, "W")]] as const)
          : []),
        ...(r.busDailyWh !== null
          ? ([["Daily energy at DC bus", dailyEnergy(r.busDailyWh)]] as const)
          : []),
        ...(r.upstreamCurtailedWh !== null
          ? ([["Controller clipping", energy(r.upstreamCurtailedWh)]] as const)
          : []),
        ...(!modeled
          ? ([
              [
                "Measurement boundary",
                r.boundary === "dc-bus"
                  ? "Controller output / DC bus"
                  : r.boundary === "panel"
                    ? "Panel side"
                    : "Stored battery energy",
              ],
            ] as const)
          : []),
        ["Battery charge captured", "Requires a load and battery simulation"],
      ];
    }
    case "simulation": {
      const r = calculation.result;
      const t = r.totals;
      return [
        ["End-of-day battery charge", quantity(r.finalSoc * 100, "%")],
        ["Final stored battery energy", energy(r.finalStoredWh)],
        ["Battery-only runtime", quantity(member.batteryOnly?.result.runtimeHours, "h")],
        ["Declared battery capacity", energy(r.battery.declaredCapacityWh)],
        ["Available energy at start", energy(r.battery.availableDischargeWh)],
        ...(r.solar?.arrayNameplateW !== null && r.solar?.arrayNameplateW !== undefined
          ? ([["Rated solar capacity", quantity(r.solar.arrayNameplateW, "W")]] as const)
          : []),
        ["Solar at DC bus", dailyEnergy(t.solarBusWh)],
        ["Energy delivered to appliances", energy(t.servedAcApplianceWh + t.servedDcApplianceWh)],
        ["Battery charge stored", energy(t.storedChargeWh)],
        ["Battery discharge", energy(t.dischargedWh)],
        ["AC conversion loss", energy(t.acLossWh)],
        ["DC conversion loss", energy(t.dcLossWh)],
        ["Inverter overhead", energy(t.inverterIdleWh)],
        ["DC overhead", energy(t.dcIdleWh)],
        ["Battery charging loss", energy(t.chargingLossWh)],
        ["Curtailed solar", energy(t.curtailedSolarBusWh + t.upstreamCurtailedWh)],
        ["Unmet appliance demand", energy(t.unmetApplianceWh)],
        ["First reserve event", eventTime(r.firstReserve, r.startMinute)],
        ["First full-charge event", eventTime(r.firstFull, r.startMinute)],
        ["First unmet demand", eventTime(r.firstUnmet, r.startMinute)],
        ["Equipment compatibility", compatibility(r.compatibility)],
      ];
    }
    case "sizing": {
      const r = calculation.result;
      return [
        ["Required nominal battery", dailyEnergy(r.requiredNominalWh)],
        ["Required usable battery", dailyEnergy(r.requiredDeclaredUsableWh)],
        ["Estimated solar array", quantity(r.solarArrayW, "W")],
        ["Daily appliance energy", dailyEnergy(r.dailyApplianceWh)],
        [
          "Daily battery-side energy",
          r.dailyBusWh === null ? "Unavailable" : dailyEnergy(r.dailyBusWh),
        ],
        [
          "Inverter continuous requirement",
          quantity(r.inverterContinuousMinimumW, "W") +
            (r.inverterContinuousKnown ? "" : " lower bound"),
        ],
        [
          "Simultaneous startup envelope",
          quantity(r.inverterSimultaneousSurgeMinimumW, "W") +
            (r.inverterSimultaneousSurgeKnown ? "" : " lower bound"),
        ],
      ];
    }
  }
}

function compatibility(value: string) {
  if (value === "exceeds_known_limit") return "Exceeds a provided limit";
  return value === "within_provided_limits"
    ? "Within supplied limits"
    : "Incomplete or unsupported equipment data";
}

export const warningText: Record<Warning, string> = {
  appliance_running_power_unknown:
    "Some average-power loads have no maximum running rating. The running estimate is a lower bound.",
  appliance_startup_surge_unknown:
    "Startup compatibility needs surge ratings for the active appliances.",
  ac_inverter_disabled: "The inverter is off while AC loads are scheduled.",
  ac_overall_efficiency_includes_overhead:
    "The overall AC efficiency includes active overhead in the AC loss figure.",
  inverter_continuous_limit_unknown:
    "Check the inverter’s continuous output rating against the running AC load.",
  inverter_surge_limit_unknown: "The inverter surge rating is unavailable.",
  inverter_continuous_overload:
    "The running AC load exceeds the inverter’s entered continuous limit.",
  inverter_surge_overload: "The startup envelope exceeds the inverter’s entered surge limit.",
  battery_discharge_limit_unknown: "Verify the battery’s discharge limit with the manufacturer.",
  battery_discharge_overload:
    "The modeled power requirement exceeds the battery’s entered discharge limit.",
  battery_charge_limit_unknown: "The battery or charger input limit was omitted.",
  solar_controller_limit_unknown: "The controller output limit was omitted.",
  solar_profile_modeled: "The daylight profile is illustrative and depends on the selected hours.",
  panel_to_bus_conversion_estimated:
    "Panel-side readings were converted using your entered efficiency.",
  duty_cycle_averaged:
    "Cycling appliances are modeled using their mean power during scheduled operation.",
  partial_supply_allocated_proportionally:
    "A partial supply is allocated proportionally in the energy ledger.",
  battery_share_assumed:
    "Solar sizing assumes the battery supplies all daily load energy where share is unknown.",
  battery_capacity_unavailable:
    "A zero usable fraction prevents one or more battery sizing estimates.",
  solar_sizing_unavailable:
    "Solar sizing needs a positive generation yield and supported appliance demand.",
  equipment_compatibility_unverified:
    "Verify equipment voltage, charge and discharge limits, motor surge and installation requirements.",
};

export function reportAssumptions(member: ReportMember): Metric[] {
  const c = member.calculation;
  const a = c.assumptions;
  const result: Metric[] = [
    ["Engine version", c.engineVersion],
    ["Assumptions version", c.assumptionsVersion],
  ];
  if (member.equipment) {
    const ref = member.equipment;
    result.push(
      ["Equipment reference", ref.id],
      [
        "Specification and catalog versions",
        String(ref.specVersion) + " / " + String(ref.catalogVersion),
      ],
      [
        "Original equipment ratings",
        energy(ref.capacityWh) + " / " + quantity(ref.continuousAcW, "W AC"),
      ],
    );
  }
  if (c.mode !== "solar") {
    result.push(
      ["AC efficiency", quantity(a.acEfficiency * 100, "%")],
      ["DC efficiency", quantity(a.dcEfficiency * 100, "%")],
    );
  }
  if (
    c.mode === "sizing" ||
    (c.mode === "solar" && c.result.mode === "rated") ||
    (c.mode === "simulation" && c.result.solar?.mode === "rated")
  ) {
    result.push(
      ["Peak sun hours", quantity(a.peakSunHours, "h")],
      ["Solar generation factor", quantity(a.solarFactor * 100, "%")],
    );
  }
  if (c.mode === "simulation" || c.mode === "sizing")
    result.push(["Charger efficiency", quantity(a.chargeEfficiency * 100, "%")]);
  if (c.mode === "runtime" || c.mode === "simulation") {
    result.push(
      ["Capacity basis", c.result.battery.basis === "nominal" ? "Nominal" : "Declared usable"],
      ["Declared battery capacity", energy(c.result.battery.declaredCapacityWh)],
      ["Effective reserve", quantity(c.result.battery.effectiveReserveFraction * 100, "%")],
      ["Starting charge", quantity(c.result.battery.initialSoc * 100, "%")],
    );
  }
  if (c.mode === "sizing")
    result.push(
      ["Requested backup", quantity(c.result.targetBackupHours, "h")],
      ["Inverter headroom", quantity(a.inverterHeadroom * 100, "%")],
    );
  return result;
}

export function recommendations(member: ReportMember): string[] {
  const c = member.calculation;
  const notes: string[] = [];
  if (c.warnings.includes("inverter_continuous_overload"))
    notes.push(
      "Check the actual continuous rating and schedule high-power AC loads at different times.",
    );
  if (
    c.warnings.includes("inverter_surge_overload") ||
    c.warnings.includes("appliance_startup_surge_unknown")
  )
    notes.push(
      "Check startup demand for motors and compressors before comparing inverter ratings.",
    );
  if (
    c.mode === "runtime" &&
    c.result.demand.inverterIdleW > c.result.demand.applianceAcW &&
    c.result.demand.inverterIdleW > 0
  )
    notes.push(
      "Inverter idle draw exceeds the modeled AC load. Review when the inverter needs to stay on.",
    );
  if (c.mode === "simulation") {
    const t = c.result.totals;
    if (t.unmetApplianceWh > 0.01)
      notes.push(
        "Review loads around the first unmet-demand event. Timing, discharge power and available battery energy can each limit service.",
      );
    if (t.curtailedSolarBusWh > 0.01)
      notes.push(
        "Some solar energy could not be stored or used. Compare moving flexible loads into daylight hours.",
      );
    if (t.solarBusWh + 0.01 < t.requestedLoadBusWh)
      notes.push(
        "Modeled daily solar is below daily bus demand. Review the array size and the sun-hour assumption.",
      );
  }
  return notes;
}
