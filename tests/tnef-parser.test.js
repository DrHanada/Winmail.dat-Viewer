"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
require("../src/tnef-parser.js");

function record(level, id, payload) {
  const bytes = new Uint8Array(1 + 2 + 4 + payload.length + 2);
  const view = new DataView(bytes.buffer);
  bytes[0] = level;
  view.setUint16(1, id, true);
  view.setUint32(3, payload.length, true);
  bytes.set(payload, 7);
  // Checksum is not used by the parser, but include its field in each record.
  view.setUint16(7 + payload.length, 0, true);
  return bytes;
}

function fixture(records) {
  const header = new Uint8Array([0x78, 0x9f, 0x3e, 0x22, 0x00, 0x00]);
  const size = header.length + records.reduce((sum, item) => sum + item.length, 0);
  const result = new Uint8Array(size);
  result.set(header);
  let offset = header.length;
  for (const item of records) {
    result.set(item, offset);
    offset += item.length;
  }
  return result.buffer;
}

test("extracts an attachment title and exact raw bytes", () => {
  const payload = new Uint8Array([0, 1, 2, 0xfe, 0xff]);
  const parsed = TnefParser.parse(fixture([
    record(2, 0x9002, new Uint8Array()),
    record(2, 0x8010, new TextEncoder().encode("hello.txt\0")),
    record(2, 0x800f, payload)
  ]));
  assert.equal(parsed.files.length, 1);
  assert.equal(parsed.files[0].name, "hello.txt");
  assert.deepEqual([...parsed.files[0].data], [...payload]);
});

test("keeps multiple TNEF attachments separate", () => {
  const parsed = TnefParser.parse(fixture([
    record(2, 0x9002, new Uint8Array()),
    record(2, 0x8010, new TextEncoder().encode("one.txt\0")),
    record(2, 0x800f, new Uint8Array([1])),
    record(2, 0x9002, new Uint8Array()),
    record(2, 0x8010, new TextEncoder().encode("two.txt\0")),
    record(2, 0x800f, new Uint8Array([2, 3]))
  ]));
  assert.deepEqual(parsed.files.map((file) => file.name), ["one.txt", "two.txt"]);
  assert.deepEqual(parsed.files.map((file) => file.size), [1, 2]);
});

test("rejects invalid signatures and truncated attributes", () => {
  assert.throws(() => TnefParser.parse(new Uint8Array(6)), /signature/i);
  const validHeader = new Uint8Array([0x78, 0x9f, 0x3e, 0x22, 0, 0, 2, 0x10, 0x80, 10, 0, 0, 0, 1]);
  assert.throws(() => TnefParser.parse(validHeader), /truncated/i);
});
