import type { Draft } from "../calculators/draft";
import type { EquipmentReference, PortableStation } from "./catalog";

export function applyEquipment(
  draft: Draft,
  side: "primary" | "secondary",
  record: PortableStation | null,
  catalogVersion: number,
): Draft {
  const equipment = { ...draft.equipment };
  if (!record) {
    delete equipment[side];
    return { ...draft, equipment };
  }
  const reference: EquipmentReference = {
    id: record.id,
    specVersion: record.specVersion,
    catalogVersion,
    capacityWh: record.capacityWh,
    continuousAcW: record.continuousAcW,
  };
  return {
    ...draft,
    equipment: { ...equipment, [side]: reference },
    fields:
      side === "primary"
        ? {
            ...draft.fields,
            batteryUnit: "Wh",
            batteryBasis: "nominal",
            batteryWh: String(record.capacityWh),
            inverterMaximum: String(record.continuousAcW),
            inverterSurge: "",
            inverterKind: "portable",
            chemistry: "portable",
            manufacturerUsable: "",
            batteryDischarge: "",
            chargerInput: "",
            storedCharge: "",
          }
        : {
            ...draft.fields,
            secondBatteryWh: String(record.capacityWh),
            secondInverterMaximum: String(record.continuousAcW),
          },
  };
}

export function equipmentModified(draft: Draft, side: "primary" | "secondary") {
  const reference = draft.equipment?.[side];
  if (!reference) return false;
  const f = draft.fields;
  return side === "secondary"
    ? Number(f.secondBatteryWh) !== reference.capacityWh ||
        Number(f.secondInverterMaximum) !== reference.continuousAcW ||
        f.batteryBasis !== "nominal"
    : f.batteryUnit !== "Wh" ||
        f.batteryBasis !== "nominal" ||
        Number(f.batteryWh) !== reference.capacityWh ||
        Number(f.inverterMaximum) !== reference.continuousAcW ||
        f.inverterSurge !== "" ||
        f.chemistry !== "portable" ||
        f.inverterKind !== "portable";
}
