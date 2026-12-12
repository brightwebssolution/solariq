import type { CalculatorMode } from "../../content/public-pages";
import type { EquipmentReference } from "../equipment/catalog";

export const loadLimit = 100;
export const profileLimit = 12_000;
export const defaultFields = {
  batteryUnit: "Wh",
  batteryBasis: "nominal",
  batteryWh: "960",
  voltage: "12",
  ampHours: "80",
  chemistry: "portable",
  customUsable: "90",
  manufacturerUsable: "",
  capacityFactor: "100",
  soc: "100",
  reserve: "0",
  batteryDischarge: "",
  chargerInput: "",
  storedCharge: "",
  inverterKind: "portable",
  inverterState: "auto",
  efficiencyBasis: "incremental",
  acEfficiency: "90",
  dcEfficiency: "95",
  inverterIdle: "",
  dcIdle: "0",
  inverterMaximum: "",
  inverterSurge: "",
  solarKind: "rated",
  panelWatts: "200",
  panels: "2",
  peakSun: "4.5",
  derating: "75",
  solarBoundary: "dc-bus",
  measuredW: "200",
  dailyWh: "1350",
  controllerCap: "",
  panelEfficiency: "",
  chargeEfficiency: "95",
  profile: "",
  sampleMinutes: "60",
  daylightStart: "06:00",
  daylightEnd: "18:00",
  startTime: "00:00",
  backupHours: "5",
  inverterHeadroom: "25",
  batteryHeadroom: "0",
  solarHeadroom: "0",
  batteryShare: "",
  secondBatteryWh: "1600",
  secondInverterMaximum: "",
  secondArrayWatts: "600",
  lowerAcEfficiency: "85",
  higherAcEfficiency: "95",
};
export type Field = keyof typeof defaultFields;
export type Fields = Record<Field, string>;
export type LoadDraft = {
  name: string;
  output: "ac" | "dc";
  powerKind: "rated" | "average";
  watts: string;
  quantity: string;
  duty: string;
  scheduled: boolean;
  start: string;
  end: string;
  running: string;
  surge: string;
  extraWindows?: { start: string; end: string }[];
};
export type Draft = {
  mode: CalculatorMode;
  fields: Fields;
  loads: LoadDraft[];
  equipment?: { primary?: EquipmentReference; secondary?: EquipmentReference };
};

export const emptyLoad: LoadDraft = {
  name: "",
  output: "ac",
  powerKind: "rated",
  watts: "",
  quantity: "1",
  duty: "100",
  scheduled: false,
  start: "18:00",
  end: "23:00",
  running: "",
  surge: "",
};

export function createDraft(mode: CalculatorMode): Draft {
  return {
    mode,
    fields: { ...defaultFields },
    loads:
      mode === "solar"
        ? []
        : [
            {
              ...emptyLoad,
              name: "Example AC load",
              watts: "100",
              scheduled: mode !== "runtime",
            },
          ],
  };
}

export const calculatorLabels: Record<CalculatorMode, string> = {
  runtime: "Battery runtime",
  solar: "Solar generation",
  simulation: "Solar + battery",
  sizing: "System sizing",
  compare: "System comparison",
};

const fieldsByIssue: Record<string, Field> = {
  wattHours: "batteryWh",
  voltageV: "voltage",
  capacityAh: "ampHours",
  initialSoc: "soc",
  userReserveFraction: "reserve",
  customUsableFraction: "customUsable",
  manufacturerUsableFraction: "manufacturerUsable",
  acEfficiency: "acEfficiency",
  dcEfficiency: "dcEfficiency",
  maxDischargeW: "batteryDischarge",
  maxChargeInputW: "chargerInput",
  maxStoredChargeW: "storedCharge",
  arrayW: "panelWatts",
  peakSunHours: "peakSun",
  solarFactor: "derating",
  chargeEfficiency: "chargeEfficiency",
  controllerMaxW: "controllerCap",
  panelToBusEfficiency: "panelEfficiency",
  dailyWh: "dailyWh",
  powerW: "measuredW",
  sampleMinutes: "sampleMinutes",
  samplesW: "profile",
  targetBackupHours: "backupHours",
  idleW: "inverterIdle",
  maxContinuousOutputW: "inverterMaximum",
  maxSurgeOutputW: "inverterSurge",
};
export function issueField(path: readonly (string | number)[]) {
  if (path.includes("appliances")) {
    const position = path[path.indexOf("appliances") + 1];
    return typeof position === "number" ? "load-" + position : "appliances";
  }
  if (path.includes("profile") && !path.includes("measurement")) return "field-daylightStart";
  const field = fieldsByIssue[String(path.at(-1))];
  if (path[0] === 1 && field === "batteryWh") return "field-secondBatteryWh";
  if (path[0] === 1 && field === "panelWatts") return "field-secondArrayWatts";
  return field ? "field-" + field : undefined;
}
