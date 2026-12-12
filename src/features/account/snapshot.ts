import { z } from "zod";
import { ASSUMPTIONS_VERSION, ENGINE_VERSION } from "../../core/energy";
import { parseRequest, type EnergyRequest } from "../../core/energy/validation";

export const snapshotBytes = 262_144;

const envelope = z.strictObject({
  schemaVersion: z.literal(1),
  engineVersion: z.literal(ENGINE_VERSION),
  assumptionsVersion: z.literal(ASSUMPTIONS_VERSION),
  requests: z.array(z.unknown()).min(1).max(2),
});

export type ConfigurationSnapshot = Omit<z.infer<typeof envelope>, "requests"> & {
  requests: EnergyRequest[];
};

export function parseSnapshot(value: unknown): ConfigurationSnapshot | null {
  const result = envelope.safeParse(value);
  if (!result.success) return null;
  const requests: EnergyRequest[] = [];
  for (const entry of result.data.requests) {
    const parsed = parseRequest(entry);
    if (!parsed.ok) return null;
    requests.push(parsed.data);
  }
  if (requests.length === 2 && requests.some(({ mode }) => mode !== "simulation")) return null;
  const snapshot = { ...result.data, requests };
  return new TextEncoder().encode(JSON.stringify(snapshot)).length <= snapshotBytes
    ? snapshot
    : null;
}
