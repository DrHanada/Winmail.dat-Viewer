"use strict";

/*
 * TNEF (MS-TNEF) attribute parser.
 * TNEF record layout: level (1), attribute id (2), data length (4),
 * attribute bytes, checksum (2). All integer fields are little-endian.
 */
class TnefError extends Error {
  constructor(message) {
    super(message);
    this.name = "TnefError";
  }
}

class TnefParser {
  static MAX_INPUT_BYTES = 100 * 1024 * 1024;
  static MAX_ATTRIBUTES = 10000;

  static u16(bytes, offset) {
    return bytes[offset] | (bytes[offset + 1] << 8);
  }

  static u32(bytes, offset) {
    return (bytes[offset] | (bytes[offset + 1] << 8) |
      (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)) >>> 0;
  }

  static decodeName(bytes) {
    // attAttachTitle is normally a NUL-terminated ANSI string. Outlook may
    // write UTF-16LE in some variants, so recognize that form as well.
    let end = bytes.indexOf(0);
    if (end < 0) end = bytes.length;
    const ansi = bytes.subarray(0, end);
    let name = new TextDecoder("windows-1252").decode(ansi).trim();
    if (!name || name.includes("\u0000")) {
      try {
        name = new TextDecoder("utf-16le").decode(bytes).replace(/\0.*$/s, "").trim();
      } catch {
        name = "";
      }
    }
    return name;
  }

  static sanitizeName(name) {
    const leaf = String(name || "").split(/[\\/]/).pop();
    const safe = leaf.replace(/[\u0000-\u001f<>:"|?*]/g, "_").trim();
    return safe && safe !== "." && safe !== ".." ? safe : "attachment.bin";
  }

  static parse(buffer) {
    const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    if (bytes.byteLength > TnefParser.MAX_INPUT_BYTES) {
      throw new TnefError("winmail.dat exceeds the 100 MiB safety limit.");
    }
    if (bytes.byteLength < 6) throw new TnefError("The file is too small to be TNEF data.");

    if (TnefParser.u32(bytes, 0) !== 0x223e9f78) {
      throw new TnefError("This attachment does not have a valid TNEF signature.");
    }

    const key = TnefParser.u16(bytes, 4);
    const attachments = [];
    let current = null;
    let offset = 6;
    let attributeCount = 0;

    while (offset < bytes.length) {
      if (++attributeCount > TnefParser.MAX_ATTRIBUTES) {
        throw new TnefError("The TNEF file contains too many records.");
      }
      if (bytes.length - offset < 9) {
        // Permit trailing zero padding only; otherwise this is truncated data.
        if (bytes.subarray(offset).every((byte) => byte === 0)) break;
        throw new TnefError("The TNEF file ends in an incomplete record header.");
      }

      const level = bytes[offset++];
      const attributeId = TnefParser.u16(bytes, offset);
      offset += 2;
      const length = TnefParser.u32(bytes, offset);
      offset += 4;
      if (length > bytes.length - offset - 2) {
        throw new TnefError("The TNEF file contains a truncated record.");
      }

      const payload = bytes.subarray(offset, offset + length);
      offset += length;
      const checksum = TnefParser.u16(bytes, offset);
      offset += 2;

      // A new attAttachRenddata record starts a separate attachment. Ignore
      // the message-level version (level 1) of this attribute.
      if (level === 2 && attributeId === 0x9002) {
        current = { name: "", data: null };
        attachments.push(current);
        continue;
      }

      if (level !== 2) continue;

      // If a sender omitted rendition data, still recover the attachment.
      if (!current && (attributeId === 0x8010 || attributeId === 0x800f)) {
        current = { name: "", data: null };
        attachments.push(current);
      }
      if (!current) continue;

      if (attributeId === 0x8010) {
        current.name = TnefParser.decodeName(payload);
      } else if (attributeId === 0x800f) {
        // attAttachData (0x800F) contains the raw attachment bytes.
        current.data = payload.slice();
      }

      // Checksum is intentionally not required to match: several Outlook
      // implementations emit invalid checksums despite valid record content.
      void checksum;
    }

    const files = attachments
      .filter((attachment) => attachment.data && attachment.data.byteLength > 0)
      .map((attachment, index) => ({
        name: TnefParser.sanitizeName(attachment.name || `attachment-${index + 1}.bin`),
        data: attachment.data,
        size: attachment.data.byteLength
      }));

    if (!files.length) {
      throw new TnefError("No attachment data was found in this winmail.dat file.");
    }
    return { key, files };
  }
}

globalThis.TnefParser = TnefParser;
globalThis.TnefError = TnefError;
