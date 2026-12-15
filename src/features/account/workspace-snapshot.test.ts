import { describe, expect, it } from "vitest";
import { createDraft } from "../calculators/draft";
import { decodeShare, encodeShare, serializeEditableDraft } from "../calculators/transfers";
import { applyEquipment } from "../equipment/presets";
import { starterCatalog } from "../equipment/starter";
import { prepareWorkspaceSnapshot, readEditable } from "./workspace-snapshot";

describe("editable account snapshots", () => {
  it("keeps editable fields, overrides, equipment revisions and original engine inputs", () => {
    const draft = applyEquipment(
      createDraft("runtime"),
      "primary",
      starterCatalog.records[0],
      starterCatalog.version,
    );
    draft.fields.batteryWh = "123";
    const saved = prepareWorkspaceSnapshot(serializeEditableDraft(draft));
    expect(saved?.configuration.requests).toHaveLength(1);
    expect(saved?.configuration.requests[0]).toMatchObject({
      mode: "runtime",
      battery: { capacity: { wattHours: 123 } },
    });
    const restored = readEditable(saved?.editable);
    expect(restored).toEqual(draft);
    expect(restored?.equipment?.primary?.capacityWh).toBe(starterCatalog.records[0].capacityWh);
    expect(prepareWorkspaceSnapshot(JSON.stringify(saved?.editable))?.fingerprint).toBe(
      saved?.fingerprint,
    );
  });

  it("preserves both comparison requests and continues to accept existing share links", () => {
    const draft = createDraft("compare");
    const share = decodeShare("#config=" + encodeShare(draft));
    expect(share.ok).toBe(true);
    const saved = prepareWorkspaceSnapshot(serializeEditableDraft(draft));
    expect(saved?.configuration.requests.map(({ mode }) => mode)).toEqual([
      "simulation",
      "simulation",
    ]);
  });

  it("rejects unsupported versions and invalid calculator inputs", () => {
    const draft = createDraft("runtime");
    expect(
      prepareWorkspaceSnapshot(
        serializeEditableDraft(draft).replace('"version":1', '"version":99'),
      ),
    ).toBeNull();
    draft.fields.batteryWh = "-5";
    expect(prepareWorkspaceSnapshot(serializeEditableDraft(draft))).toBeNull();
  });
});
