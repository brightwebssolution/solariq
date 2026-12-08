export type EnergyIssue = {
  code:
    | "invalid_input"
    | "input_limit"
    | "unsupported_version"
    | "profile_required"
    | "panel_efficiency_required"
    | "battery_measurement_not_bus_supply"
    | "impossible_solar_profile"
    | "scenario_mismatch";
  path: (string | number)[];
  message: string;
};

export type Warning =
  | "appliance_running_power_unknown"
  | "appliance_startup_surge_unknown"
  | "ac_inverter_disabled"
  | "ac_overall_efficiency_includes_overhead"
  | "inverter_continuous_limit_unknown"
  | "inverter_surge_limit_unknown"
  | "inverter_continuous_overload"
  | "inverter_surge_overload"
  | "battery_discharge_limit_unknown"
  | "battery_discharge_overload"
  | "battery_charge_limit_unknown"
  | "solar_controller_limit_unknown"
  | "solar_profile_modeled"
  | "panel_to_bus_conversion_estimated"
  | "duty_cycle_averaged"
  | "partial_supply_allocated_proportionally"
  | "battery_share_assumed"
  | "battery_capacity_unavailable"
  | "solar_sizing_unavailable"
  | "equipment_compatibility_unverified";

export type EquipmentStatus = "exceeds_known_limit" | "unverified" | "within_provided_limits";

export type EnergyEvent =
  | { state: "at_start"; elapsedMinutes: 0 }
  | { state: "reached"; elapsedMinutes: number }
  | { state: "not_reached"; elapsedMinutes: null };
