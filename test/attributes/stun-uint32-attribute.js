import { test } from "node:test";
import assert from "node:assert/strict";
import * as constants from "../../src/lib/constants.js";
import StunUInt32Attribute from "../../src/attributes/stun-uint32-attribute.js";

const type = constants.attributeType.FINGERPRINT;

test("encode", () => {
  const attribute = new StunUInt32Attribute(type, 0x23456701);

  const expectedBuffer = Buffer.alloc(4);
  expectedBuffer.writeUInt32BE(0x23456701);

  assert.deepEqual(attribute.toBuffer(), expectedBuffer);
});

test("decode", () => {
  const expectedNumber = 0x23456701;
  const message = Buffer.alloc(4);
  message.writeUInt32BE(expectedNumber);

  const attribute = StunUInt32Attribute.from(type, message);

  assert.equal(attribute.value, expectedNumber);
});
