"use strict";

/*
 * Parser for the MS-TNEF attribute stream.
 * Each attribute is: level (1), name (2), type (4), data length (4),
 * data bytes, checksum (2), all integer fields little-endian.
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
    // TNEF attachment titles are commonly NUL-terminated ANSI strings.
    const nul = bytes.indexOf(0);
    const text = bytes.subarray(0, nul < 0 ? bytes.length : nul);
    let name = new TextDecoder("windows-1252").decode(text).trim();
    if (!name && bytes.length >= 2) {
      name = new TextDecoder("utf-16le").decode(bytes).replace(/\0.*$/s, "").trim();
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
    let recordCount = 0;

    while (offset < bytes.length) {
      // A valid attribute header is 11 bytes, not 7: type is a DWORD
      // between the attribute ID and the data length.
      if (++recordCount > TnefParser.MAX_ATTRIBUTES) {
        throw new TnefError("The TNEF file contains too many records.");
      }
      if (bytes.length - offset < 11) {
        if (bytes.subarray(offset).every((byte) => byte === 0)) break;
        throw new TnefError("The TNEF file ends in an incomplete attribute header.");
      }

      const level = bytes[offset++];
      const attributeId = TnefParser.u16(bytes, offset);
      offset += 2;
      const attributeType = TnefParser.u32(bytes, offset);
      offset += 4;
      const length = TnefParser.u32(bytes, offset);
      offset += 4;

      if (length > bytes.length - offset - 2) {
        throw new TnefError("The TNEF file contains a truncated attribute.");
      }
      const payload = bytes.subarray(offset, offset + length);
      offset += length;
      // Checksums in real-world Outlook files are not always reliable.
      const checksum = TnefParser.u16(bytes, offset);
      offset += 2;
      void attributeType;
      void checksum;

      // attAttachRenddata marks the start of an attachment's attribute set.
      if (level === 2 && attributeId === 0x9002) {
        current = { name: "", data: null };
        attachments.push(current);
        continue;
      }
      if (level !== 2) continue;

      // Recover attachment data even if rendition data is missing.
      if (!current && (attributeId === 0x8010 || attributeId === 0x800f)) {
        current = { name: "", data: null };
        attachments.push(current);
      }
      if (!current) continue;

      if (attributeId === 0x8010) {
        current.name = TnefParser.decodeName(payload);
      } else if (attributeId === 0x800f) {
        // attAttachData contains the original file bytes (e.g. PNG signature).
        current.data = payload.slice();
      }
    }

    const files = attachments
      .filter((attachment) => attachment.data && attachment.data.byteLength > 0)
      .map((attachment, index) => ({
        name: TnefParser.sanitizeName(attachment.name || `attachment-${index + 1}.bin`),
        data: attachment.data,
        size: attachment.data.byteLength
      }));

    if (!files.length) throw new TnefError("No attachment data was found in this winmail.dat file.");
    return { key, files };
  }
}

globalThis.TnefParser = TnefParser;
globalThis.TnefError = TnefError;
