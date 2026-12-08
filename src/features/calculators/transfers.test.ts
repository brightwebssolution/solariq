import { describe, expect, it } from "vitest";
import { createDraft, emptyLoad } from "./draft";
import { calculateDraft } from "./orchestration";
import {
  decodeFile,
  decodeShare,
  encodeShare,
  exportConfiguration,
  FILE_BYTES_LIMIT,
  linkPrefix,
  removeDraft,
  restoreDraft,
  saveDraft,
  SHARE_ENCODED_LIMIT,
  storageKey,
} from "./transfers";

const fragment = (value: unknown) =>
  linkPrefix + Buffer.from(JSON.stringify(value)).toString("base64url");
const validExample = () => {
  const draft = createDraft("runtime");
  draft.fields.batteryWh = "1200";
  draft.loads[0].name = "Private note inside appliance label";
  return draft;
};

describe("guest calculation data", () => {
  it("round trips a versioned share without names and recalculates the same result", () => {
    const draft = validExample();
    const encoded = encodeShare(draft);
    expect(encoded).not.toBeNull();
    expect(Buffer.from(encoded!, "base64url").toString()).not.toContain("Private");
    const result = decodeShare(linkPrefix + encoded);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.draft.loads[0].name).toBe("Appliance 1");
      expect(calculateDraft(result.draft)).toEqual(calculateDraft(draft));
    }
  });

  it("rejects invalid, old, oversized and disallowed link contents", () => {
    const valid = JSON.parse(Buffer.from(encodeShare(validExample())!, "base64url").toString());
    expect(decodeShare(linkPrefix + "A".repeat(SHARE_ENCODED_LIMIT + 1)).ok).toBe(false);
    expect(decodeShare(linkPrefix + "%2F").ok).toBe(false);
    expect(decodeShare(fragment({ ...valid, version: 8 })).ok).toBe(false);
    expect(decodeShare(fragment({ ...valid, extra: "note" })).ok).toBe(false);
    expect(
      decodeShare(fragment({ ...valid, loads: [{ ...valid.loads[0], name: "private" }] })).ok,
    ).toBe(false);
    expect(decodeFile("[".repeat(FILE_BYTES_LIMIT + 1)).ok).toBe(false);
  });

  it("uses the JSON file fallback when valid profiles exceed the URL limit", async () => {
    const draft = createDraft("simulation");
    draft.fields.solarKind = "measured";
    draft.fields.sampleMinutes = "1";
    draft.fields.profile = Array(1440).fill("12.345").join(",");
    expect(calculateDraft(draft).ok).toBe(true);
    expect(encodeShare(draft)).toBeNull();
    expect(decodeFile(await exportConfiguration(draft).text()).ok).toBe(true);
  });

  it("stores private labels only in local saves and handles corrupt and removed data", () => {
    const items = new Map<string, string>();
    const storage = {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => {
        items.set(key, value);
      },
      removeItem: (key: string) => {
        items.delete(key);
      },
    };
    const draft = validExample();
    saveDraft(storage, draft);
    expect(restoreDraft(storage, "runtime")).toEqual({ ok: true, draft });
    items.set(storageKey("runtime"), "{broken");
    expect(restoreDraft(storage, "runtime").ok).toBe(false);
    removeDraft(storage, "runtime");
    expect(storage.getItem(storageKey("runtime"))).toBeNull();
  });
});

describe("calculator adapters", () => {
  it("preserves equivalent charge and loads when capacity units change", () => {
    const draft = createDraft("runtime");
    const initial = calculateDraft(draft);
    draft.fields.batteryUnit = "V_Ah";
    const same = calculateDraft(draft);
    expect(initial.ok && same.ok).toBe(true);
    if (!initial.ok || !same.ok) throw new Error("Expected valid fixtures.");
    expect(same.members[0].calculation.result).toEqual(initial.members[0].calculation.result);
  });

  it("compares equal loads and returns deterministic scenario assumptions", () => {
    const comparison = calculateDraft(createDraft("compare"));
    expect(comparison.ok).toBe(true);
    if (!comparison.ok) throw new Error("Expected valid comparison.");
    const [a, b] = comparison.members;
    expect(a.calculation.assumptions).toEqual(b.calculation.assumptions);
    expect(a.calculation.input).toHaveProperty(
      "appliances",
      "appliances" in b.calculation.input ? b.calculation.input.appliances : [],
    );
    expect(a.calculation.result).not.toEqual(b.calculation.result);
    const runtime = calculateDraft(createDraft("runtime"));
    expect(runtime.ok && runtime.scenarios).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ label: "conservative (85% AC)" }),
        expect.objectContaining({ label: "optimistic (95% AC)" }),
      ]),
    );
  });

  it("passes multiple schedules, rated duty and DC average loads to the engine", () => {
    const draft = createDraft("sizing");
    draft.loads = [
      {
        ...emptyLoad,
        watts: "100",
        quantity: "2",
        duty: "30",
        scheduled: true,
        start: "06:00",
        end: "08:00",
        extraWindows: [{ start: "22:00", end: "01:00" }],
      },
      { ...emptyLoad, watts: "15", output: "dc", powerKind: "average" },
    ];
    const result = calculateDraft(draft);
    expect(result.ok).toBe(true);
    if (!result.ok || result.members[0].calculation.mode !== "sizing")
      throw new Error("Expected sizing.");
    expect(result.members[0].calculation.result.dailyApplianceWh).toBe(660);
  });

  it("rejects invalid panel counts and incomplete measured profiles", () => {
    const solar = createDraft("solar");
    solar.fields.panels = "1.5";
    expect(calculateDraft(solar).ok).toBe(false);
    const combined = createDraft("simulation");
    combined.fields.solarKind = "measured";
    combined.fields.profile = "200,150";
    expect(calculateDraft(combined).ok).toBe(false);
  });
});
