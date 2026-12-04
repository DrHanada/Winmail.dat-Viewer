"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
require("../src/tnef-parser.js");

function record(level, id, payload, type = 6) {
  // MS-TNEF attribute header includes a 4-byte attribute type between
  // the 2-byte attribute ID and 4-byte data length.
  const bytes = new Uint8Array(1 + 2 + 4 + 4 + payload.length + 2);
  const view = new DataView(bytes.buffer);
  bytes[0] = level;
  view.setUint16(1, id, true);
  view.setUint32(3, type, true);
  view.setUint32(7, payload.length, true);
  bytes.set(payload, 11);
  view.setUint16(11 + payload.length, 0, true);
  return bytes;
}

function fixture(records) {
  const header = new Uint8Array([0x78, 0x9f, 0x3e, 0x22, 0x00, 0x00]);
  const result = new Uint8Array(header.length + records.reduce((sum, item) => sum + item.length, 0));
  result.set(header);
  let offset = header.length;
  for (const item of records) {
    result.set(item, offset);
    offset += item.length;
  }
  return result.buffer;
}

test("extracts attachment title and exact PNG bytes from a spec-shaped TNEF record", () => {
  // PNG signature followed by representative image data bytes.
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
  const parsed = TnefParser.parse(fixture([
    record(2, 0x9002, new Uint8Array()),
    record(2, 0x8010, new TextEncoder().encode("image001.png\0"), 1),
    record(2, 0x800f, png, 6)
  ]));
  assert.equal(parsed.files.length, 1);
  assert.equal(parsed.files[0].name, "image001.png");
  assert.deepEqual([...parsed.files[0].data], [...png]);
  assert.equal(parsed.files[0].size, png.length);
});

test("keeps multiple TNEF attachments separate", () => {
  const parsed = TnefParser.parse(fixture([
    record(2, 0x9002, new Uint8Array()),
    record(2, 0x8010, new TextEncoder().encode("one.txt\0"), 1),
    record(2, 0x800f, new Uint8Array([1]), 6),
    record(2, 0x9002, new Uint8Array()),
    record(2, 0x8010, new TextEncoder().encode("two.txt\0"), 1),
    record(2, 0x800f, new Uint8Array([2, 3]), 6)
  ]));
  assert.deepEqual(parsed.files.map((file) => file.name), ["one.txt", "two.txt"]);
  assert.deepEqual(parsed.files.map((file) => file.size), [1, 2]);
});

test("rejects invalid signatures and truncated attributes", () => {
  assert.throws(() => TnefParser.parse(new Uint8Array(6)), /signature/i);
  const header = new Uint8Array([0x78, 0x9f, 0x3e, 0x22, 0, 0]);
  const malformed = new Uint8Array([...header, 2, 0x0f, 0x80, 6, 0, 0, 0, 20, 0, 0, 0, 1]);
  assert.throws(() => TnefParser.parse(malformed), /truncated/i);
});
