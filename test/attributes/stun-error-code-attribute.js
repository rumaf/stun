import { test } from "node:test";
import assert from "node:assert/strict";
import StunErrorCodeAttribute from "../../src/attributes/stun-error-code-attribute.js";
import * as constants from "../../src/lib/constants.js";

const type = constants.attributeType.ERROR_CODE;
const code = constants.errorCode.TRY_ALTERNATE;
const reason = constants.errorReason.TRY_ALTERNATE;

test("encode", () => {
  const attribute = new StunErrorCodeAttribute(type, code, reason);

  const header = Buffer.from([0, 0, 3, code % 100]);

  const expectedBuffer = Buffer.concat([header, Buffer.from(reason)]);

  assert.equal(attribute.errorClass, 3);
  assert.equal(attribute.code, code);
  assert.equal(attribute.reason, reason);
  assert.deepEqual(attribute.value, {
    code,
    reason,
  });
  assert.deepEqual(attribute.toBuffer(), expectedBuffer);
});

test("decode", () => {
  const header = Buffer.from([0, 0, 3, code % 100]);

  const message = Buffer.concat([header, Buffer.from(reason)]);
  const attribute = StunErrorCodeAttribute.from(type, message);

  assert.equal(attribute.errorClass, 3);
  assert.equal(attribute.code, code);
  assert.equal(attribute.reason, reason);
  assert.deepEqual(attribute.value, {
    code,
    reason,
  });
});

test("decode error codes with a non-zero code part", () => {
  for (const errorCode of [300, 401, 404, 438, 500, 699]) {
    const encoded = new StunErrorCodeAttribute(type, errorCode, "x").toBuffer();
    const decoded = StunErrorCodeAttribute.from(type, encoded);
    assert.equal(decoded.code, errorCode);
  }
});
