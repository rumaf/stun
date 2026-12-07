import { test } from "node:test";
import assert from "node:assert/strict";
import { createMessageType, integrityInput } from "../../src/lib/util.js";
import { validateFingerprint, validateMessageIntegrity } from "../../src/lib/validate.js";
import * as attributes from "../../src/lib/attributes.js";
import { attributeType, attributeValueType, messageType } from "../../src/lib/constants.js";
import { createMessage } from "../../src/lib/create-message.js";
import StunRequest from "../../src/message/request.js";
import StunAttribute from "../../src/attributes/stun-attribute.js";
import StunAddressAttribute from "../../src/attributes/stun-address-attribute.js";
import StunUInt16ListAttribute from "../../src/attributes/stun-uint16list-attribute.js";
import StunUnknownAttribute from "../../src/attributes/stun-unknown-attribute.js";
import decode from "../../src/message/decode.js";

test("createMessageType rejects non-numbers and out of range methods", () => {
  assert.throws(() => createMessageType("1", 0), TypeError);
  assert.throws(() => createMessageType(1, undefined), TypeError);
  assert.throws(() => createMessageType(1.5, 0), TypeError);
  assert.throws(() => createMessageType(0xfff80, 0), /Invalid method/);
});

test("integrityInput finds the attribute and fixes the length field", () => {
  const message = createMessage(messageType.BINDING_REQUEST);
  message.addUsername("alice");
  message.addMessageIntegrity("k");
  message.addFingerprint();
  const bytes = message.toBuffer();

  const input = integrityInput(bytes, attributeType.MESSAGE_INTEGRITY);
  const usernameLength = 4 + 8;
  assert.equal(input.length, 20 + usernameLength);
  assert.equal(input.readUInt16BE(2), usernameLength + 4 + 20);
  assert.equal(integrityInput(bytes, attributeType.MESSAGE_INTEGRITY_SHA256), undefined);
  assert.equal(integrityInput(Buffer.alloc(20), attributeType.MESSAGE_INTEGRITY), undefined);
});

test("validators are false when the attribute is missing", () => {
  const response = decode(createMessage(messageType.BINDING_REQUEST).toBuffer());
  assert.equal(validateFingerprint(response), false);
  assert.equal(validateMessageIntegrity(response, "k"), false);
});

test("validators reject a wrong fingerprint", () => {
  const message = createMessage(messageType.BINDING_REQUEST);
  message.addFingerprint();
  const bytes = message.toBuffer();
  bytes[bytes.length - 1] ^= 1;
  assert.equal(validateFingerprint(decode(bytes)), false);
});

test("attribute registry rejects unsupported types and falls back to raw bytes", () => {
  assert.throws(() => attributes.create(0x7123, 1), /Unsupported attribute type/);
  assert.equal(attributes.getValueType(0x7123), attributeValueType.UNKNOWN);

  const parsed = attributes.parse({ type: 0x7123, value: Buffer.from([1, 2]) }, undefined);
  assert.ok(parsed instanceof StunUnknownAttribute);
  assert.equal(parsed.type, 0x7123);
  assert.deepEqual(parsed.value, Buffer.from([1, 2]));
});

test("message accessors and transaction id validation", () => {
  const message = new StunRequest();
  assert.equal(message.setTransactionId(Buffer.alloc(5)), false);
  assert.equal(message.setTransactionId("not a buffer"), false);
  assert.equal(message.setTransactionId(Buffer.alloc(12, 7)), true);
  assert.deepEqual(message.transactionId, Buffer.alloc(12, 7));

  message._type = messageType.BINDING_RESPONSE;
  assert.equal(message.type, messageType.BINDING_RESPONSE);
  assert.equal(message.count, 0);
});

test("removeAttribute removes the first, middle and last attribute", () => {
  const message = createMessage(messageType.BINDING_REQUEST);
  message.addUsername("a");
  message.addRealm("b");
  message.addNonce("c");

  assert.equal(message.removeAttribute(attributeType.REALM).value.toString(), "b");
  assert.equal(message.removeAttribute(attributeType.REALM), undefined);
  assert.equal(message.removeAttribute(attributeType.USERNAME).value.toString(), "a");
  assert.equal(message.removeAttribute(attributeType.NONCE).value.toString(), "c");
  assert.equal(message.count, 0);
});

test("addError validates its arguments", () => {
  const message = createMessage(messageType.BINDING_ERROR_RESPONSE);
  assert.throws(() => message.addError(404, "x".repeat(129)), /less than 128/);
  assert.throws(() => createMessage(messageType.BINDING_REQUEST).addError(404), /ERROR_RESPONSE/);
});

test("base attribute is abstract", () => {
  const attribute = new StunAttribute(1);
  assert.equal(attribute.type, 1);
  assert.equal(attribute.valueType, -1);
  assert.equal(attribute.setValue(), false);
  assert.equal(attribute.setOwner(), false);
  assert.throws(() => attribute.value, /Not implemented/);
  assert.throws(() => attribute.write(), /Not implemented/);
});

test("attributes refuse invalid values instead of throwing", () => {
  const address = new StunAddressAttribute(attributeType.MAPPED_ADDRESS, "1.2.3.4", 80);
  assert.equal(address.setValue("not an ip", 80), false);
  assert.equal(address.setValue("1.2.3.4", 70000), false);
  assert.equal(address.value.address, "1.2.3.4");

  const list = new StunUInt16ListAttribute(attributeType.UNKNOWN_ATTRIBUTES, [1, 2]);
  assert.equal(list.addType(1.5), false);
  assert.equal(list.addType(0x10000), false);
  assert.equal(list.addType(-1), false);
  assert.equal(list.addType(3), true);
  assert.deepEqual(list.value, [1, 2, 3]);
});

test("uint16 list constructor drops values that do not fit", () => {
  const list = new StunUInt16ListAttribute(attributeType.UNKNOWN_ATTRIBUTES, [1, 0x10000, -5, 2]);
  assert.deepEqual(list.value, [1, 2]);
});
