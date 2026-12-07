import { test } from "node:test";
import assert from "node:assert/strict";
import * as constants from "../../src/lib/constants.js";
import StunByteStringAttribute from "../../src/attributes/stun-bytestring-attribute.js";

const type = constants.attributeType.USERNAME;

test("encode", () => {
  const attribute = new StunByteStringAttribute(type, "3Qpe:b63f4e96");
  const expectedBuffer = Buffer.from("335170653a6236336634653936", "hex");

  assert.deepEqual(attribute.toBuffer(), expectedBuffer);
});

test("decode", () => {
  const message = Buffer.from("3Qpe:b63f4e96");

  const attribute = StunByteStringAttribute.from(type, message);

  assert.deepEqual(attribute.value, message);
});
