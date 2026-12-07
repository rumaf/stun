"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const StunResponse = require("../../src/message/response");
const decode = require("../../src/message/decode");
const { messageType } = require("../../src/lib/constants");

test("should decode", () => {
  const packet = Buffer.from([
    0, 0x01 /* Type */, 0, 12 /* Length */, 0x21, 0x12, 0xa4, 0x42 /* Cookie */, 0xd0, 0x05, 0x58,
    0x70, 0x7b, 0xb8, 0xcc, 0x6a, 0x63, 0x3a, 0x9d, 0xf7 /* Transaction */, 0,
    0x20 /* XOR_MAPPED_ADDRESS */, 0, 8 /* Length */, 0 /* Reserved */, 0x1 /* Family */, 0xd9,
    0x36 /* Port */, 0xe1, 0xba, 0xa5, 0x61 /* Ip */,
  ]);

  const message = decode(packet);

  assert.ok(message instanceof StunResponse);
  assert.equal(message.type, messageType.BINDING_REQUEST);
  assert.deepEqual(message.transactionId, Buffer.from("d00558707bb8cc6a633a9df7", "hex"));
  assert.equal(message.count, 1);

  const xorAddress = message.getXorAddress();
  assert.deepEqual(xorAddress, {
    port: 63524,
    family: "IPv4",
    address: "192.168.1.35",
  });
});

test("decode rejects invalid message length", () => {
  assert.throws(() => decode(Buffer.alloc(19)), RangeError);
  assert.throws(() => decode(Buffer.alloc(0)), RangeError);
  assert.throws(() => decode(Buffer.alloc(65536)), RangeError);
});

test("decode rejects messages without the magic cookie (RFC 3489)", () => {
  const legacy = Buffer.alloc(20);
  legacy.writeUInt16BE(0x0001, 0);
  assert.throws(() => decode(legacy), /magic cookie/);
});
