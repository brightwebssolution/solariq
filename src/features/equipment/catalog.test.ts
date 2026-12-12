import { describe, expect, it } from "vitest";
import { createDraft } from "../calculators/draft";
import { calculateDraft, previewBattery } from "../calculators/orchestration";
import {
  decodeFile,
  decodeShare,
  encodeShare,
  exportConfiguration,
} from "../calculators/transfers";
import { mergeCatalog, parseCatalog } from "./catalog";
import { applyEquipment, equipmentModified } from "./presets";
import { starterCatalog } from "./starter";

const first = starterCatalog.records[0];

function runtime(fields: Partial<ReturnType<typeof createDraft>["fields"]>, watts = "100") {
  const draft = createDraft("runtime");
  Object.assign(draft.fields, fields);
  draft.loads[0].watts = watts;
  const outcome = calculateDraft(draft);
  if (!outcome.ok || outcome.members[0].calculation.mode !== "runtime")
    throw new Error("Expected runtime");
  return outcome.members[0].calculation.result;
}

describe("equipment and energy transparency", () => {
  it("archives, updates and rejects malformed, duplicate or older catalog records", () => {
    expect(
      parseCatalog({ ...starterCatalog, records: [first, { ...first, id: "other-id" }] }),
    ).toBeNull();
    expect(
      parseCatalog({
        ...starterCatalog,
        records: [{ ...first, sources: ["javascript:alert(1)"] }],
      }),
    ).toBeNull();
    expect(
      parseCatalog({
        ...starterCatalog,
        records: [{ ...first, usableCapacityWh: first.capacityWh + 1 }],
      }),
    ).toBeNull();
    const updated = { ...first, specVersion: 2, continuousAcW: 350 };
    expect(mergeCatalog(starterCatalog, { version: 1, records: [updated], archivedIds: [] })).toBe(
      starterCatalog,
    );
    const nextVersion = starterCatalog.version + 1;
    const published = mergeCatalog(starterCatalog, {
      version: nextVersion,
      records: [updated],
      archivedIds: [starterCatalog.records[1].id],
    });
    expect(published.records).toContainEqual(updated);
    expect(published.records).toHaveLength(starterCatalog.records.length - 1);
    expect(
      mergeCatalog(starterCatalog, { version: nextVersion, records: [first], archivedIds: [] }),
    ).toBe(starterCatalog);
  });

  it("keeps preset provenance and user inputs in JSON and share links", async () => {
    const draft = applyEquipment(createDraft("runtime"), "primary", first, 1);
    expect(draft.fields.inverterSurge).toBe("");
    expect(draft.fields.inverterMaximum).toBe(String(first.continuousAcW));
    expect(equipmentModified(draft, "primary")).toBe(false);
    draft.fields.batteryWh = "222";
    expect(equipmentModified(draft, "primary")).toBe(true);
    expect(decodeShare("#config=" + encodeShare(draft))).toMatchObject({
      ok: true,
      draft: { fields: { batteryWh: "222" }, equipment: draft.equipment },
    });
    expect(decodeFile(await exportConfiguration(draft).text())).toMatchObject({
      ok: true,
      draft: { equipment: draft.equipment, fields: { batteryWh: "222" } },
    });
    const overload = calculateDraft({ ...draft, loads: [{ ...draft.loads[0], watts: "900" }] });
    expect(overload).toMatchObject({
      ok: true,
      members: [
        {
          calculation: {
            result: { compatibility: "exceeds_known_limit", energy: { deliveredWh: null } },
          },
        },
      ],
    });
  });

  it("publishes the Nigerian OPS-7101U using stable AC output and rated battery energy", () => {
    const record = starterCatalog.records.find(({ id }) => id === "oraimo-powerstation-1000-ng");
    expect(record).toMatchObject({
      modelNumber: "OPS-7101U",
      region: "NG",
      capacityWh: 896,
      continuousAcW: 1000,
    });
    expect(record?.efficiency).toBeUndefined();
    expect(record?.usableCapacityWh).toBeUndefined();
  });

  it("balances the acceptance example and exposes lower utilization at light load", () => {
    const setup = { batteryWh: "1000", reserve: "5", inverterIdle: "10" };
    const result = runtime(setup);
    expect(result.battery.availableDischargeWh).toBe(950);
    expect(result.demand.totalW).toBeCloseTo(121.111111, 5);
    expect(result.runtimeHours).toBeCloseTo(7.844, 3);
    expect(result.energy.deliveredWh).toBeCloseTo(784.4, 1);
    expect(result.energy.acLossWh).toBeCloseTo(87.2, 1);
    expect(result.energy.inverterIdleWh).toBeCloseTo(78.4, 1);
    expect(result.energy.utilization).toBeCloseTo(0.7844, 4);
    const e = result.energy;
    expect(
      e.deliveredWh! + e.acLossWh! + e.dcLossWh! + e.inverterIdleWh! + e.dcIdleWh! + e.retainedWh!,
    ).toBeCloseTo(result.battery.initialStoredWh, 8);
    expect(runtime(setup, "10").energy.utilization).toBeLessThan(result.energy.utilization!);
    expect(runtime(setup, "0").energy.deliveredWh).toBeNull();
  });

  it("respects capacity units, usable basis and overall efficiency", () => {
    const f = createDraft("runtime").fields;
    f.batteryUnit = "kWh";
    f.batteryWh = "1";
    f.batteryBasis = "declared-usable";
    expect(previewBattery(f)).toBe(1000);
    f.batteryUnit = "V_Ah";
    f.voltage = "20";
    f.ampHours = "50";
    expect(previewBattery(f)).toBe(1000);
    const result = runtime({
      batteryWh: "1000",
      batteryBasis: "declared-usable",
      soc: "50",
      efficiencyBasis: "overall",
      inverterIdle: "10",
    });
    expect(result.energy.inverterIdleWh).toBe(0);
    expect(result.energy.utilization).toBeNull();
    expect(result.battery.initialStoredWh).toBe(500);
  });
});
