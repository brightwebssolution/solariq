import { z } from "zod";
import { ASSUMPTIONS_VERSION, ENGINE_VERSION } from "../../core/energy/defaults";
import type { CalculatorMode } from "../../content/public-pages";
import { equipmentReference } from "../equipment/catalog";
import {
  createDraft,
  defaultFields,
  loadLimit,
  profileLimit,
  type Draft,
  type Field,
  type Fields,
} from "./draft";

export const SHARE_ENCODED_LIMIT = 12_000;
export const SHARE_BYTES_LIMIT = 8_192;
export const FILE_BYTES_LIMIT = 524_288;
export const linkPrefix = "#config=";
const versions = {
  version: 1,
  engineVersion: ENGINE_VERSION,
  assumptionsVersion: ASSUMPTIONS_VERSION,
} as const;
const mode = z.enum(["runtime", "solar", "simulation", "sizing", "compare"]);
const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const window = z.strictObject({ start: time, end: time });
const numeric = z
  .string()
  .max(24)
  .regex(/^(?:[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)?$/i);
const load = z.strictObject({
  name: z.string().max(96).optional(),
  output: z.enum(["ac", "dc"]),
  powerKind: z.enum(["rated", "average"]),
  watts: numeric,
  quantity: numeric,
  duty: numeric,
  running: numeric,
  surge: numeric,
  scheduled: z.boolean(),
  start: time,
  end: time,
  extraWindows: z.array(window).max(11).optional(),
});
const choices: Partial<Record<Field, readonly string[]>> = {
  batteryUnit: ["Wh", "kWh", "V_Ah"],
  batteryBasis: ["nominal", "declared-usable"],
  chemistry: ["portable", "lifepo4", "lithium-ion", "lead-acid", "agm", "custom"],
  inverterKind: ["portable", "standalone"],
  inverterState: ["auto", "on", "off"],
  efficiencyBasis: ["incremental", "overall"],
  solarKind: ["rated", "measured", "daily"],
  solarBoundary: ["dc-bus", "panel", "battery"],
};
const clocks = new Set<Field>(["daylightStart", "daylightEnd", "startTime"]);
const fields = Object.fromEntries(
  (Object.keys(defaultFields) as Field[]).map((key) => {
    const allowed = choices[key];
    const rule = allowed
      ? z.enum(allowed)
      : clocks.has(key)
        ? time
        : key === "profile"
          ? z
              .string()
              .max(profileLimit)
              .regex(/^[0-9eE+\-.,;\s]*$/)
          : numeric;
    return [key, rule.optional()];
  }),
);
const envelope = z
  .strictObject({
    version: z.literal(versions.version),
    engineVersion: z.literal(versions.engineVersion),
    assumptionsVersion: z.literal(versions.assumptionsVersion),
    mode,
    fields: z.strictObject(fields),
    loads: z.array(load).max(loadLimit),
    equipment: z
      .strictObject({
        primary: equipmentReference.optional(),
        secondary: equipmentReference.optional(),
      })
      .optional(),
  })
  .refine(
    ({ mode, equipment }) =>
      !equipment ||
      mode === "compare" ||
      ((mode === "runtime" || mode === "simulation") && !equipment.secondary),
  );

const batteryFields = [
  "batteryUnit",
  "batteryBasis",
  "batteryWh",
  "voltage",
  "ampHours",
  "chemistry",
  "customUsable",
  "manufacturerUsable",
  "capacityFactor",
  "soc",
  "reserve",
  "batteryDischarge",
  "chargerInput",
  "storedCharge",
] as const;
const conversionFields = [
  "inverterKind",
  "inverterState",
  "efficiencyBasis",
  "acEfficiency",
  "dcEfficiency",
  "inverterIdle",
  "dcIdle",
  "inverterMaximum",
  "inverterSurge",
] as const;

function relevantFields(draft: Draft): Field[] {
  const f = draft.fields;
  const selected = draft.mode;
  const result: Field[] = selected === "solar" ? [] : [...conversionFields];
  if (selected === "sizing")
    return [
      ...result,
      "chemistry",
      "customUsable",
      "manufacturerUsable",
      "capacityFactor",
      "reserve",
      "backupHours",
      "inverterHeadroom",
      "batteryHeadroom",
      "solarHeadroom",
      "batteryShare",
      "peakSun",
      "derating",
      "chargeEfficiency",
    ];
  if (selected !== "solar") result.push(...batteryFields);
  if (selected === "runtime") return [...result, "lowerAcEfficiency", "higherAcEfficiency"];
  result.push("peakSun", "derating", "chargeEfficiency", "controllerCap");
  if (selected === "compare")
    return [
      ...result,
      "panelWatts",
      "panels",
      "secondBatteryWh",
      "secondInverterMaximum",
      "secondArrayWatts",
      "daylightStart",
      "daylightEnd",
      "startTime",
    ];
  result.push("solarKind");
  if (f.solarKind === "rated") result.push("panelWatts", "panels");
  else {
    result.push("solarBoundary", "panelEfficiency");
    if (f.solarKind === "daily") result.push("dailyWh");
    if (f.solarKind === "measured")
      result.push(
        ...(selected === "solar"
          ? (["measuredW"] as const)
          : (["profile", "sampleMinutes"] as const)),
      );
  }
  if (selected === "simulation") result.push("daylightStart", "daylightEnd", "startTime");
  return result;
}

export type TransferResult = { ok: true; draft: Draft } | { ok: false; message: string };
function invalid(message: string): TransferResult {
  return { ok: false, message };
}
const invalidSchema = "This configuration is invalid or uses an unsupported version.";

function utf8(text: string) {
  return new TextEncoder().encode(text);
}
function serialized(draft: Draft, includeNames: boolean, includeDefaults = false) {
  const selected = includeNames ? (Object.keys(defaultFields) as Field[]) : relevantFields(draft);
  const changes = Object.fromEntries(
    selected
      .filter((key) => includeDefaults || draft.fields[key] !== defaultFields[key])
      .map((key) => [key, draft.fields[key]]),
  );
  const loads = draft.loads.map((item) => {
    const { name, ...publicFields } = item;
    return includeNames ? { ...publicFields, name } : publicFields;
  });
  const value = {
    ...versions,
    mode: draft.mode,
    fields: changes,
    loads,
    equipment: draft.equipment,
  };
  const parsed = envelope.safeParse(value);
  if (!parsed.success) throw new Error(invalidSchema);
  return JSON.stringify(includeDefaults ? parsed.data : value);
}

export function serializeEditableDraft(draft: Draft) {
  return serialized(draft, true, true);
}

export function decodeFile(text: string, allowNames = false): TransferResult {
  if (text.length > FILE_BYTES_LIMIT || utf8(text).length > FILE_BYTES_LIMIT)
    return invalid("The configuration file is too large.");
  try {
    const candidate: unknown = JSON.parse(text);
    if (
      !candidate ||
      typeof candidate !== "object" ||
      !("loads" in candidate) ||
      !Array.isArray(candidate.loads) ||
      candidate.loads.length > loadLimit ||
      candidate.loads.some(
        (item: unknown) =>
          typeof item === "object" &&
          item !== null &&
          "extraWindows" in item &&
          Array.isArray(item.extraWindows) &&
          item.extraWindows.length > 11,
      )
    )
      return invalid(invalidSchema);
    const parsed = envelope.safeParse(candidate);
    if (
      !parsed.success ||
      (!allowNames && parsed.data.loads.some((item) => Object.hasOwn(item, "name")))
    )
      return invalid(invalidSchema);
    const value = parsed.data;
    const draft = createDraft(value.mode);
    draft.fields = { ...draft.fields, ...value.fields } as Fields;
    if (value.equipment) draft.equipment = value.equipment;
    draft.loads = value.loads.map((item, index) => ({
      ...item,
      name: item.name ?? "Appliance " + (index + 1),
    }));
    return { ok: true, draft };
  } catch {
    return invalid(invalidSchema);
  }
}

function encodeBytes(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function encodeShare(draft: Draft) {
  const payload = utf8(serialized(draft, false));
  if (payload.length > SHARE_BYTES_LIMIT) return null;
  const encoded = encodeBytes(payload);
  return encoded.length <= SHARE_ENCODED_LIMIT ? encoded : null;
}

export function decodeShare(fragment: string): TransferResult {
  if (
    !fragment.startsWith(linkPrefix) ||
    fragment.length > linkPrefix.length + SHARE_ENCODED_LIMIT
  ) {
    return invalid("This share link is invalid or too large.");
  }
  const encoded = fragment.slice(linkPrefix.length);
  if (
    !/^[A-Za-z0-9_-]+$/.test(encoded) ||
    Math.floor((encoded.length * 3) / 4) > SHARE_BYTES_LIMIT
  ) {
    return invalid("This share link is invalid or too large.");
  }
  try {
    const raw = atob(encoded.replace(/-/g, "+").replace(/_/g, "/"));
    const text = new TextDecoder("utf-8", { fatal: true }).decode(
      Uint8Array.from(raw, (char) => char.charCodeAt(0)),
    );
    return decodeFile(text);
  } catch {
    return invalid("This share link could not be decoded.");
  }
}

export function storageKey(mode: CalculatorMode) {
  return "solariq.configuration.v1." + mode;
}
export interface GuestStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}
export function saveDraft(store: GuestStorage, draft: Draft) {
  const data = serialized(draft, true);
  if (utf8(data).length > FILE_BYTES_LIMIT)
    throw new Error("This configuration exceeds the save limit.");
  store.setItem(storageKey(draft.mode), data);
}
export function restoreDraft(store: GuestStorage, mode: CalculatorMode): TransferResult {
  const raw = store.getItem(storageKey(mode));
  return raw === null
    ? invalid("There is no saved configuration for this calculator.")
    : decodeFile(raw, true);
}
export function removeDraft(store: GuestStorage, mode: CalculatorMode) {
  store.removeItem(storageKey(mode));
}
export function exportConfiguration(draft: Draft) {
  const text = serialized(draft, false);
  if (utf8(text).length > FILE_BYTES_LIMIT)
    throw new Error("This configuration exceeds the file limit.");
  return new Blob([text], { type: "application/json" });
}
