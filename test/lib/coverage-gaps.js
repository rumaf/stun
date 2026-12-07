import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import decode from "../../src/message/decode.js";
import encode from "../../src/message/encode.js";
import { createMessage } from "../../src/lib/create-message.js";
import { validateMessageIntegrity } from "../../src/lib/validate.js";
import { attributeType, attributeValueType, messageType } from "../../src/lib/constants.js";
import StunAddressAttribute from "../../src/attributes/stun-address-attribute.js";
import StunByteStringAttribute from "../../src/attributes/stun-bytestring-attribute.js";
import StunErrorCodeAttribute from "../../src/attributes/stun-error-code-attribute.js";
import StunPasswordAlgorithmAttribute from "../../src/attributes/stun-password-algorithm-attribute.js";
import StunPasswordAlgorithmsAttribute from "../../src/attributes/stun-password-algorithms-attribute.js";
import StunUInt16ListAttribute from "../../src/attributes/stun-uint16list-attribute.js";
import StunUnknownAttribute from "../../src/attributes/stun-unknown-attribute.js";
import StunXorAddressAttribute from "../../src/attributes/stun-xor-address-attribute.js";
import StunRequest from "../../src/message/request.js";

function withUnknownAttribute() {
  const base = createMessage(messageType.BINDING_REQUEST);
  base.addUsername("alice");
  const head = base.toBuffer();
  const unknown = Buffer.from([0x7f, 0xff, 0x00, 0x04, 1, 2, 3, 4]);
  return { head, unknown };
}

test("an unknown attribute survives decode and encode", () => {
  const { head, unknown } = withUnknownAttribute();
  const wire = Buffer.concat([head, unknown]);
  wire.writeUInt16BE(head.readUInt16BE(2) + unknown.length, 2);

  const decoded = decode(wire);
  const attribute = decoded.getAttribute(0x7fff);

  assert.ok(attribute instanceof StunUnknownAttribute);
  assert.equal(attribute.valueType, attributeValueType.UNKNOWN);
  assert.deepEqual(encode(decoded), wire);
});

test("MESSAGE-INTEGRITY validates when an unknown attribute precedes it", () => {
  const { head, unknown } = withUnknownAttribute();
  const covered = Buffer.concat([head, unknown]);
  covered.writeUInt16BE(head.readUInt16BE(2) + unknown.length + 24, 2);
  const mac = crypto.createHmac("sha1", "key").update(covered).digest();
  const wire = Buffer.concat([covered, Buffer.from([0, 8, 0, 20]), mac]);

  const decoded = decode(wire);
  assert.equal(validateMessageIntegrity(decoded, "key"), true);
  assert.equal(validateMessageIntegrity(decoded, "other"), false);
});

test("address attribute setters validate their input", () => {
  const attribute = new StunAddressAttribute(attributeType.MAPPED_ADDRESS, "1.2.3.4", 80);

  assert.equal(attribute.setPort(8080), true);
  assert.equal(attribute.setPort(0x10000), false);
  assert.equal(attribute.setPort(-1), false);
  assert.equal(attribute.setAddress("2001:db8::1"), true);
  assert.equal(attribute.setAddress("not an address"), false);
  assert.deepEqual(attribute.value, { address: "2001:db8::1", family: "IPv6", port: 8080 });
});

test("an attribute that cannot be written encodes to nothing", () => {
  const attribute = new StunByteStringAttribute(attributeType.USERNAME, 123);
  assert.equal(attribute.value, null);
  assert.deepEqual(attribute.toBuffer(), Buffer.alloc(0));
});

test("value types of the list and error attributes", () => {
  assert.equal(
    new StunUInt16ListAttribute(attributeType.UNKNOWN_ATTRIBUTES).valueType,
    attributeValueType.UINT16_LIST,
  );
  assert.equal(
    new StunErrorCodeAttribute(attributeType.ERROR_CODE, 404, "Not Found").valueType,
    attributeValueType.ERROR_CODE,
  );
});

test("an empty uint16 list encodes to nothing", () => {
  const list = new StunUInt16ListAttribute(attributeType.UNKNOWN_ATTRIBUTES);
  assert.equal(list.length, 0);
  assert.deepEqual(list.toBuffer(), Buffer.alloc(0));
});

test("password algorithm attributes normalize params and validate setValue", () => {
  const single = new StunPasswordAlgorithmAttribute(
    attributeType.PASSWORD_ALGORITHM,
    2,
    "not a buffer",
  );
  assert.equal(single.valueType, attributeValueType.PASSWORD_ALGORITHM);
  assert.deepEqual(single.value.params, Buffer.alloc(0));
  assert.equal(single.setValue({ algorithm: 1, params: Buffer.from([9]) }), true);
  assert.deepEqual(single.value, { algorithm: 1, params: Buffer.from([9]) });
  assert.equal(single.setValue({ algorithm: 1, params: "x" }), true);
  assert.deepEqual(single.value.params, Buffer.alloc(0));
  assert.equal(single.setValue({ algorithm: "no" }), false);

  const list = new StunPasswordAlgorithmsAttribute(attributeType.PASSWORD_ALGORITHMS);
  assert.deepEqual(list.value, []);
  assert.equal(list.valueType, attributeValueType.PASSWORD_ALGORITHMS);
  assert.equal(list.setValue([{ algorithm: 2 }, { algorithm: 3, params: "x" }]), true);
  assert.deepEqual(
    list.value.map((entry) => entry.params.length),
    [0, 0],
  );
  assert.equal(list.setValue("nope"), false);
  assert.equal(list.value.length, 2);
});

test("an XOR address with an invalid family is rejected", () => {
  const attribute = new StunXorAddressAttribute(attributeType.XOR_MAPPED_ADDRESS, "1.2.3.4", 80);
  const request = new StunRequest();
  attribute.setOwner(request);
  assert.throws(() =>
    StunXorAddressAttribute.from(
      attributeType.XOR_MAPPED_ADDRESS,
      Buffer.from([0, 3, 0, 80, 1, 2, 3, 4]),
      request,
    ),
  );
});

test("UINT16 attributes are parsed from the wire", () => {
  const request = createMessage(messageType.BINDING_REQUEST);
  request.addAttribute(attributeType.RESPONSE_PORT, 3478);

  const decoded = decode(request.toBuffer());
  assert.equal(decoded.getAttribute(attributeType.RESPONSE_PORT).value, 3478);
});

test("package-internal message accessors read back what was set", () => {
  const message = new StunRequest();
  message._type = messageType.BINDING_INDICATION;
  message._transactionId = Buffer.alloc(12, 5);

  assert.equal(message._type, messageType.BINDING_INDICATION);
  assert.deepEqual(message._transactionId, Buffer.alloc(12, 5));
  assert.deepEqual(message._attributes, []);
});
