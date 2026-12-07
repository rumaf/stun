import { test } from "node:test";
import assert from "node:assert/strict";
import { createMessage } from "../../src/lib/create-message.js";
import decode from "../../src/message/decode.js";
import { messageType, attributeType, errorCode } from "../../src/lib/constants.js";

test("every response getter returns what was encoded", () => {
  const request = createMessage(messageType.BINDING_REQUEST);
  request.addAddress("192.168.1.2", 3478);
  request.addXorAddress("2001:db8::1", 4242);
  request.addAlternateServer("10.0.0.1", 3479);
  request.addUsername("alice");
  request.addRealm("example.org");
  request.addNonce("nonce-1");
  request.addSoftware("stun test");
  request.addPriority(0xdeadbeef);
  request.addIceControlled(Buffer.alloc(8, 1));
  request.addUserhash("alice", "example.org");
  request.addPasswordAlgorithm(1);
  request.addPasswordAlgorithms([{ algorithm: 1 }, { algorithm: 2 }]);
  request.addAlternateDomain("alt.example.org");
  request.addMessageIntegrity("secret");
  request.addMessageIntegritySha256("secret");
  request.addFingerprint();

  const response = decode(request.toBuffer());

  assert.deepEqual(response.getAddress(), { address: "192.168.1.2", family: "IPv4", port: 3478 });
  assert.deepEqual(response.getXorAddress(), {
    address: "2001:db8::1",
    family: "IPv6",
    port: 4242,
  });
  assert.deepEqual(response.getAlternateServer(), {
    address: "10.0.0.1",
    family: "IPv4",
    port: 3479,
  });
  assert.equal(response.getUsername(), "alice");
  assert.equal(response.getRealm(), "example.org");
  assert.equal(response.getNonce(), "nonce-1");
  assert.equal(response.getSoftware(), "stun test");
  assert.equal(response.getPriority(), 0xdeadbeef);
  assert.deepEqual(response.getIceControlled(), Buffer.alloc(8, 1));
  assert.equal(response.getIceControlling(), undefined);
  assert.equal(response.getUserhash().length, 32);
  assert.equal(response.getPasswordAlgorithm().algorithm, 1);
  assert.equal(response.getPasswordAlgorithms().length, 2);
  assert.equal(response.getAlternateDomain(), "alt.example.org");
  assert.equal(response.getMessageIntegrity().length, 20);
  assert.equal(response.getMessageIntegritySha256().length, 32);
  assert.equal(typeof response.getFingerprint(), "number");
  assert.equal(response.getError(), undefined);
  assert.equal(response.getUnknownAttributes(), undefined);
});

test("error response getters", () => {
  const request = createMessage(messageType.BINDING_ERROR_RESPONSE);
  request.addError(errorCode.UNKNOWN_ATTRIBUTE);
  request.addUnknownAttributes([0x7777, 0x7778]);

  const response = decode(request.toBuffer());

  assert.equal(response.getError().code, errorCode.UNKNOWN_ATTRIBUTE);
  assert.equal(response.getError().reason, "Unknown Attribute");
  assert.deepEqual(response.getUnknownAttributes(), [0x7777, 0x7778]);
});

test("getters return undefined for absent attributes", () => {
  const response = decode(createMessage(messageType.BINDING_REQUEST).toBuffer());

  for (const getter of [
    "getAddress",
    "getXorAddress",
    "getAlternateServer",
    "getUsername",
    "getRealm",
    "getNonce",
    "getSoftware",
    "getPriority",
    "getFingerprint",
    "getUserhash",
    "getPasswordAlgorithm",
    "getPasswordAlgorithms",
    "getAlternateDomain",
    "getMessageIntegrity",
    "getMessageIntegritySha256",
  ]) {
    assert.equal(response[getter](), undefined, getter);
  }
});

test("unregistered attributes decode as raw bytes", () => {
  const request = createMessage(messageType.BINDING_REQUEST);
  request.addAttribute(attributeType.NOMINATION, 5);

  const bytes = request.toBuffer();
  bytes.writeUInt16BE(0x7fff, 20);
  const response = decode(bytes);

  const attribute = response.getAttribute(0x7fff);
  assert.equal(attribute.type, 0x7fff);
  assert.deepEqual(attribute.value, Buffer.from([0, 0, 0, 5]));
  assert.equal(response.count, 1);
  assert.deepEqual(
    [...response].map((a) => a.type),
    [0x7fff],
  );
  assert.equal(response.hasAttribute(0x7fff), true);
});
