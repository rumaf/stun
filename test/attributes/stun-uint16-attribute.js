import { test } from "node:test";
import assert from "node:assert/strict";
import { attributeType } from "../../src/lib/constants.js";
import StunUInt16Attribute from "../../src/attributes/stun-uint16-attribute.js";

const type = attributeType.RESPONSE_PORT;

test("encode", () => {
  const attribute = new StunUInt16Attribute(type, 0x2345);

  const expectedBuffer = Buffer.alloc(2);
  expectedBuffer.writeUInt16BE(0x2345);

  assert.deepEqual(attribute.toBuffer(), expectedBuffer);
});

test("decode", () => {
  const expectedNumber = 0x2345;
  const message = Buffer.alloc(2);
  message.writeUInt16BE(expectedNumber);

  const attribute = StunUInt16Attribute.from(type, message);

  assert.equal(attribute.value, expectedNumber);
});
