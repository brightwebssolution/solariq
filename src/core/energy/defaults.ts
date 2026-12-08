export const ENGINE_VERSION = "1.0.0";
export const ASSUMPTIONS_VERSION = "1.0.0";

export const CHEMISTRY_USABLE_DEFAULTS = Object.freeze({
  lifepo4: 0.9,
  "lithium-ion": 0.85,
  "lead-acid": 0.5,
  agm: 0.5,
  portable: 0.95,
});

export const ENERGY_DEFAULTS = Object.freeze({
  acEfficiency: 0.9,
  dcEfficiency: 0.95,
  portableIdleW: 10,
  standaloneIdleW: 25,
  dcIdleW: 0,
  solarFactor: 0.75,
  peakSunHours: 4.5,
  chargeEfficiency: 0.95,
  initialSoc: 1,
  capacityFactor: 1,
  reserveFraction: 0,
  simulationStepMinutes: 5,
  daylightStartMinute: 360,
  daylightEndMinute: 1080,
  inverterHeadroom: 0.25,
  batteryHeadroom: 0,
  solarHeadroom: 0,
  batteryServedShare: 1,
  chemistryUsable: CHEMISTRY_USABLE_DEFAULTS,
});

export const ENERGY_LIMITS = Object.freeze({
  appliances: 100,
  windowsPerAppliance: 12,
  samples: 1440,
  stepMinutes: 60,
  quantity: 1000,
  powerW: 1_000_000,
  capacityWh: 100_000_000,
  voltageV: 1500,
  capacityAh: 1_000_000,
  backupHours: 24 * 365,
  minimumPositive: 1e-9,
  minimumEfficiency: 1e-6,
  maximumHeadroom: 4,
});

export const ENERGY_TOLERANCE = Object.freeze({ absoluteWh: 1e-8, relative: 1e-12 });
