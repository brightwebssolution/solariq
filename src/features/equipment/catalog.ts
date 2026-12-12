import { z } from "zod";

const identifier = z
  .string()
  .max(96)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const version = z.number().int().positive().max(2_147_483_647);
const positive = z.number().positive().max(1_000_000);
const source = z
  .url({ protocol: /^https$/ })
  .max(512)
  .refine((value) => {
    const url = URL.parse(value);
    return !!url && !url.username && !url.password;
  });

export const equipmentReference = z.strictObject({
  id: identifier,
  specVersion: version,
  catalogVersion: version,
  capacityWh: positive,
  continuousAcW: positive,
});
export type EquipmentReference = z.infer<typeof equipmentReference>;

export const portableStation = z
  .strictObject({
    id: identifier,
    specVersion: version,
    category: z.literal("portable-power-station"),
    manufacturer: z.string().min(1).max(64),
    series: z.string().min(1).max(64),
    model: z.string().min(1).max(96),
    modelNumber: z.string().min(1).max(64).optional(),
    region: z.literal("NG"),
    capacityWh: positive,
    capacityBasis: z.literal("nominal"),
    continuousAcW: positive,
    usableCapacityWh: positive.optional(),
    nominalVoltageV: positive.optional(),
    solarInputMaxW: positive.optional(),
    chemistry: z.enum(["lifepo4", "lithium-ion"]).optional(),
    efficiency: z
      .strictObject({
        fraction: z.number().gt(0).lte(1),
        kind: z.enum(["maximum", "typical", "incremental", "overall", "load-dependent"]),
        conditions: z.string().min(1).max(500),
      })
      .optional(),
    sources: z.array(source).min(1).max(8),
    verifiedOn: z.iso.date(),
    status: z.literal("published"),
  })
  .refine(
    (record) =>
      record.usableCapacityWh === undefined || record.usableCapacityWh <= record.capacityWh,
  );

export type PortableStation = z.infer<typeof portableStation>;
const snapshot = z.strictObject({
  version,
  records: z.array(portableStation).max(200),
  archivedIds: z.array(identifier).max(1000),
});
export type CatalogSnapshot = z.infer<typeof snapshot>;

export function parseCatalog(input: unknown): CatalogSnapshot | null {
  const parsed = snapshot.safeParse(input);
  if (!parsed.success) return null;
  const { records, archivedIds } = parsed.data;
  const ids = new Set(archivedIds);
  const models = new Set<string>();
  if (ids.size !== archivedIds.length) return null;
  for (const record of records) {
    const variant = [
      record.manufacturer,
      record.series,
      record.model,
      record.modelNumber ?? "",
      record.region,
    ]
      .map((value) => value.trim().toLowerCase())
      .join("|");
    if (ids.has(record.id) || models.has(variant)) return null;
    ids.add(record.id);
    models.add(variant);
  }
  return parsed.data;
}

export function mergeCatalog(builtIn: CatalogSnapshot, input: unknown): CatalogSnapshot {
  const remote = parseCatalog(input);
  if (!remote || remote.version <= builtIn.version) return builtIn;
  const archived = new Set([...builtIn.archivedIds, ...remote.archivedIds]);
  for (const record of remote.records) archived.delete(record.id);
  const records = new Map(builtIn.records.map((record) => [record.id, record]));
  for (const record of remote.records) {
    const previous = records.get(record.id);
    if (previous && record.specVersion <= previous.specVersion) return builtIn;
    records.set(record.id, record);
  }
  for (const id of archived) records.delete(id);
  return (
    parseCatalog({
      version: remote.version,
      records: Array.from(records.values()),
      archivedIds: [...archived],
    }) ?? builtIn
  );
}
