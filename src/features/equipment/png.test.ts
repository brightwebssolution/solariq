import { crc32, deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { normalizeEquipmentPng, pngLimit } from "./png";

function chunk(type: string, bytes: Buffer) {
  const body = Buffer.concat([Buffer.from(type), bytes]);
  const size = Buffer.alloc(4);
  size.writeUInt32BE(bytes.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(body));
  return Buffer.concat([size, body, checksum]);
}
function png(width = 1, filter = 0) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(1, 4);
  header[8] = 8;
  header[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("tEXt", Buffer.from("comment\0private metadata")),
    chunk("IDAT", deflateSync(Buffer.from([filter, 0, 0, 0]))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

describe("equipment image validation", () => {
  it("keeps valid raster data and strips ancillary metadata", () => {
    const normalized = normalizeEquipmentPng(png());
    expect(normalized).not.toBeNull();
    expect(normalized?.includes(Buffer.from("private metadata"))).toBe(false);
    expect(normalizeEquipmentPng(normalized!)).toEqual(normalized);
  });
  it("rejects other file types, trailing data, oversized images and malformed scanlines", () => {
    expect(normalizeEquipmentPng(Buffer.from("<svg/>"))).toBeNull();
    expect(normalizeEquipmentPng(Buffer.concat([png(), Buffer.from("trailing")]))).toBeNull();
    expect(normalizeEquipmentPng(Buffer.alloc(pngLimit + 1))).toBeNull();
    expect(normalizeEquipmentPng(png(1025))).toBeNull();
    expect(normalizeEquipmentPng(png(1, 5))).toBeNull();
    const corrupt = png();
    corrupt[35] ^= 255;
    expect(normalizeEquipmentPng(corrupt)).toBeNull();
  });
});
