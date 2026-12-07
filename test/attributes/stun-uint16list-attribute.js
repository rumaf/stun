import { test } from "node:test";
import assert from "node:assert/strict";
import StunUInt16ListAttribute from "../../src/attributes/stun-uint16list-attribute.js";
import * as constants from "../../src/lib/constants.js";

const type = constants.attributeType.UNKNOWN_ATTRIBUTES;

test("encode", () => {
  const attribute = new StunUInt16ListAttribute(type);

  attribute.addType(1);
  attribute.addType(2);
  attribute.addType(3);

  const expectedBuffer = Buffer.from([0, 0x1, 0, 0x2, 0, 0x3]);

  assert.deepEqual(attribute.toBuffer(), expectedBuffer);
});

test("decode", () => {
  const packet = Buffer.from([0, 0x1, 0, 0x2, 0, 0x3]);

  const attribute = StunUInt16ListAttribute.from(type, packet);

  assert.deepEqual(attribute.value, [1, 2, 3]);
});

test("encode # constructor", () => {
  const attribute = new StunUInt16ListAttribute(type, [1, 2, 3]);

  const expectedBuffer = Buffer.from([0, 0x1, 0, 0x2, 0, 0x3]);

  assert.deepEqual(attribute.toBuffer(), expectedBuffer);
});
