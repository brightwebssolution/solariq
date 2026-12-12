import { expect, it } from "vitest";
import { parseSnapshot } from "./snapshot";

const request = { mode: "solar", source: { kind: "rated", arrayW: 120 } };
const valid = {
  schemaVersion: 1,
  engineVersion: "1.0.0",
  assumptionsVersion: "1.0.0",
  requests: [request],
};

it("reuses the engine contract for saved configurations", () => {
  expect(parseSnapshot(valid)?.requests[0].mode).toBe("solar");
  expect(
    parseSnapshot({ ...valid, requests: [{ ...request, source: { kind: "rated", arrayW: -1 } }] }),
  ).toBeNull();
  expect(parseSnapshot({ ...valid, requests: [request, request] })).toBeNull();
  expect(parseSnapshot({ ...valid, assumptionsVersion: "0.0.0" })).toBeNull();
  expect(parseSnapshot({ ...valid, user_id: "browser-supplied" })).toBeNull();
  expect(
    parseSnapshot({ ...valid, requests: [{ ...request, extra: "x".repeat(270_000) }] }),
  ).toBeNull();
});
