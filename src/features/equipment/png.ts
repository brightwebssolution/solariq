import { crc32, deflateSync, inflateSync } from "node:zlib";

export const pngLimit = 262144;
const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function chunk(type: string, data: Buffer) {
  const header = Buffer.alloc(8);
  header.writeUInt32BE(data.length);
  header.write(type, 4, "ascii");
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([header.subarray(4), data])));
  return Buffer.concat([header, data, checksum]);
}

export function normalizeEquipmentPng(bytes: Buffer) {
  if (bytes.length > pngLimit || !bytes.subarray(0, 8).equals(signature)) return null;
  let header: Buffer | undefined;
  const imageData: Buffer[] = [];
  let offset = 8;
  let ended = false;
  while (offset + 12 <= bytes.length && !ended) {
    const size = bytes.readUInt32BE(offset);
    const end = offset + 12 + size;
    if (end > bytes.length) return null;
    const type = bytes.toString("ascii", offset + 4, offset + 8);
    const content = bytes.subarray(offset + 8, end - 4);
    if (crc32(bytes.subarray(offset + 4, end - 4)) !== bytes.readUInt32BE(end - 4)) return null;
    if (!header && type !== "IHDR") return null;
    if (type === "IHDR") {
      if (header || size !== 13) return null;
      header = content;
    } else if (type === "IDAT") imageData.push(content);
    else if (type === "IEND") {
      if (size !== 0) return null;
      ended = true;
    } else if (!/^[a-z][A-Za-z]{3}$/.test(type)) return null;
    offset = end;
  }
  if (!header || !imageData.length || !ended || offset !== bytes.length) return null;
  const width = header.readUInt32BE(0);
  const height = header.readUInt32BE(4);
  const channels = header[9] === 2 ? 3 : header[9] === 6 ? 4 : 0;
  if (
    !width ||
    !height ||
    width > 1024 ||
    height > 1024 ||
    !channels ||
    header[8] !== 8 ||
    header[10] ||
    header[11] ||
    header[12]
  )
    return null;
  const stride = width * channels + 1;
  try {
    const compressed = Buffer.concat(imageData);
    const raw = inflateSync(compressed, { maxOutputLength: height * stride });
    if (raw.length !== height * stride) return null;
    for (let line = 0; line < height; line++) if (raw[line * stride] > 4) return null;
    const normalized = Buffer.concat([
      signature,
      chunk("IHDR", header),
      chunk("IDAT", deflateSync(raw)),
      chunk("IEND", Buffer.alloc(0)),
    ]);
    return normalized.length <= pngLimit ? normalized : null;
  } catch {
    return null;
  }
}
