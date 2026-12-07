"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createMessageType, ntop } = require("../../src/lib/util");
const { classType, methods } = require("../../src/lib/constants");

test("createMessageType", () => {
  const BINDING_REQUEST = 0x0001;
  const BINDING_INDICATION = 0x0011;
  const BINDING_RESPONSE = 0x0101;
  const BINDING_ERROR_RESPONSE = 0x0111;

  // First 4 bits.
  assert.equal(createMessageType(methods.BINDING, classType.REQUEST), BINDING_REQUEST);
  assert.equal(createMessageType(methods.BINDING, classType.INDICATION), BINDING_INDICATION);
  assert.equal(createMessageType(methods.BINDING, classType.RESPONSE), BINDING_RESPONSE);
  assert.equal(createMessageType(methods.BINDING, classType.ERROR), BINDING_ERROR_RESPONSE);

  // Bits 4 - 6.
  assert.equal(createMessageType(0b11111, classType.ERROR), 0b100111111);

  // Bits 7 - 11.
  assert.equal(createMessageType(0x02ff, classType.ERROR), 0b101111111111);
});

test("ntop", () => {
  const v6 = (a) => Buffer.from(a.map((n) => [n >> 8, n & 0xff]).flat());

  assert.equal(ntop(Buffer.from([127, 0, 0, 1])), "127.0.0.1");
  assert.equal(ntop(v6([0x2001, 0xdb8, 0, 0, 0, 0, 0, 1])), "2001:db8::1");
  assert.equal(ntop(v6([0, 0, 0, 0, 0, 0, 0, 1])), "::1");
  assert.equal(ntop(v6([0, 0, 0, 0, 0, 0, 0, 0])), "::");
  assert.equal(ntop(v6([1, 0, 0, 0, 0, 0, 0, 0])), "1::");
  assert.equal(ntop(v6([1, 0, 2, 0, 0, 3, 0, 4])), "1:0:2::3:0:4");
  assert.equal(ntop(v6([1, 0, 2, 3, 4, 5, 6, 7])), "1:0:2:3:4:5:6:7");
  assert.equal(ntop(v6([0, 0, 0, 0, 0, 0xffff, 0x7f00, 1])), "::ffff:7f00:1");
  assert.throws(() => ntop(Buffer.alloc(5)), TypeError);
});
