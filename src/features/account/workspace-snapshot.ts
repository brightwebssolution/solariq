import { createHash } from "node:crypto";
import { ASSUMPTIONS_VERSION, ENGINE_VERSION } from "../../core/energy/defaults";
import { tools } from "../../content/public-pages";
import { buildRequest } from "../calculators/orchestration";
import { decodeFile, serializeEditableDraft } from "../calculators/transfers";
import { parseSnapshot } from "./snapshot";

export function prepareWorkspaceSnapshot(text: string) {
  const decoded = decodeFile(text, true);
  if (!decoded.ok) return null;
  const { draft } = decoded;
  const requests = [buildRequest(draft)];
  if (draft.mode === "compare") requests.push(buildRequest(draft, true));
  const configuration = parseSnapshot({
    schemaVersion: 1,
    engineVersion: ENGINE_VERSION,
    assumptionsVersion: ASSUMPTIONS_VERSION,
    requests,
  });
  if (!configuration) return null;
  const encoded = serializeEditableDraft(draft);
  return {
    configuration,
    editable: JSON.parse(encoded) as unknown,
    fingerprint: createHash("sha256").update(encoded).digest("hex"),
  };
}

export function readEditable(value: unknown) {
  const result = decodeFile(JSON.stringify(value), true);
  return result.ok ? result.draft : null;
}

export function calculatorFor(mode: unknown) {
  return tools.find((tool) => tool.mode === mode);
}
