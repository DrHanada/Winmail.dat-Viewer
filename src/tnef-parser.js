"use strict";

/* A small, dependency-free TNEF parser for browser add-ons.
   Supports common WINMAIL.DAT TNEF attachment records. */

class TnefError extends Error {
  constructor(message) { super(message); this.name = "TnefError"; }
}

class TnefParser {
  static decodeUtf16(bytes) {
    let out = "";
    for (let i = 0; i + 1 < bytes.length; i += 2) {
      const code = bytes[i] | (bytes[i + 1] << 8);
      out += String.fromCharCode(code);
      if (code === 0) break;
    }
    return out.replace(/\0.*$/, "").replace(/\r/g, "");
  }

  static sanitizeName(name) {
    if (!name) return "attachment.bin";
    let clean = name.split(/[\\/]/).pop().replace(/[\u0000-\u001f<>:"|?*]/g, "_").trim();
    return clean || "attachment.bin";
  }

  static parse(buffer) {
    const bytes = new Uint8Array(buffer);
    if (bytes.length < 6) throw new TnefError("The file is too small to be TNEF data.");

    const signature = bytes[0] | (bytes[1] << 8) | (bytes[2] << 16) | (bytes[3] << 24);
    if (signature !== 0x223e9f78) throw new TnefError("This is not a valid TNEF winmail.dat file.");

    const key = bytes[4] | (bytes[5] << 8);
    let offset = 6;
    const files = [];

    const u16 = (p) => bytes[p] | (bytes[p + 1] << 8);
    const u32 = (p) => (bytes[p] | (bytes[p + 1] << 8) | (bytes[p + 2] << 16) | (bytes[p + 3] << 24)) >>> 0;

    while (offset + 6 <= bytes.length) {
      const level = bytes[offset++];
      const type = u16(offset); offset += 2;
      const length = u32(offset); offset += 4;
      if (length > bytes.length - offset) throw new TnefError("Invalid or truncated TNEF record length.");

      const payload = bytes.subarray(offset, offset + length);
      offset += length;
      if (offset < bytes.length && level === 0x01) {
        // The TNEF checksum is present after the payload for message/attachment level records.
      }
      if (offset + 2 <= bytes.length) {
        // TNEF records have a 2-byte checksum (ignored for extraction); advance it.
        offset += 2;
      }

      if (level === 0x02 && (type === 0x3800 || type === 0x7809)) {
        // 0x3800 = Atras, 0x7809 = Atrabsp; both are attachment-name data.
        const name = TnefParser.decodeUtf16(payload);
        files.push({ name, data: null, offset: 0 });
      }

      if (level === 0x02 && type === 0x680F) {
        // Attachment data: next or previous attachment record association is handled below.
        const target = files.length ? files[files.length - 1] : { name: "attachment.bin", data: null, offset: 0 };
        if (!files.includes(target)) files.push(target);
        target.data = payload.slice();
      }

      if (level === 0x02 && type === 0x780F) {
        // Alternate attachment-data property.
        const target = files.length ? files[files.length - 1] : { name: "attachment.bin", data: null, offset: 0 };
        if (!files.includes(target)) files.push(target);
        target.data = payload.slice();
      }
    }

    const result = files
      .filter((file) => file.data && file.data.byteLength > 0)
      .map((file, index) => ({
        name: TnefParser.sanitizeName(file.name || `attachment-${index + 1}.bin`),
        data: file.data,
        size: file.data.byteLength
      }));

    if (!result.length) throw new TnefError("No extractable files were found in this winmail.dat.");
    return { key, files: result };
  }
}

globalThis.TnefParser = TnefParser;
globalThis.TnefError = TnefError;
