"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const stun = require("../../src");

const { StunRequest, decode, constants } = stun;

function build() {
  const message = new StunRequest();
  message.setType(constants.STUN_BINDING_REQUEST);
  return message;
}

test("constants export RFC 8489 values", () => {
  assert.equal(constants.STUN_ATTR_MESSAGE_INTEGRITY_SHA256, 0x001c);
  assert.equal(constants.STUN_ATTR_PASSWORD_ALGORITHM, 0x001d);
  assert.equal(constants.STUN_ATTR_USERHASH, 0x001e);
  assert.equal(constants.STUN_ATTR_PASSWORD_ALGORITHMS, 0x8002);
  assert.equal(constants.STUN_ATTR_ALTERNATE_DOMAIN, 0x8003);
  assert.equal(constants.STUN_PASSWORD_ALGORITHM_MD5, 1);
  assert.equal(constants.STUN_PASSWORD_ALGORITHM_SHA_256, 2);
});

test("MESSAGE-INTEGRITY-SHA256 roundtrip and validation", () => {
  const message = build();
  message.addUsername("alice");
  assert.ok(message.addMessageIntegritySha256("secret"));

  const response = decode(message.toBuffer());
  assert.equal(response.getMessageIntegritySha256().length, 32);
  assert.ok(stun.validateMessageIntegritySha256(response, "secret"));
  assert.ok(!stun.validateMessageIntegritySha256(response, "wrong"));
});

test("MESSAGE-INTEGRITY-SHA256 with FINGERPRINT", () => {
  const message = build();
  message.addMessageIntegritySha256("secret");
  message.addFingerprint();

  const response = decode(message.toBuffer());
  assert.ok(stun.validateMessageIntegritySha256(response, "secret"));
  assert.ok(stun.validateFingerprint(response));
});

test("MESSAGE-INTEGRITY and -SHA256 together, with FINGERPRINT (RFC 8489 section 9.1.2)", () => {
  const message = build();
  message.addUsername("alice");
  assert.ok(message.addMessageIntegrity("secret"));
  assert.ok(message.addMessageIntegritySha256("secret"));
  assert.ok(message.addFingerprint());

  const response = decode(message.toBuffer());
  assert.ok(stun.validateMessageIntegrity(response, "secret"));
  assert.ok(stun.validateMessageIntegritySha256(response, "secret"));
  assert.ok(stun.validateFingerprint(response));
  assert.ok(!stun.validateMessageIntegrity(response, "wrong"));
  assert.ok(!stun.validateMessageIntegritySha256(response, "wrong"));
});

test("integrity attributes are rejected without a key", () => {
  assert.equal(build().addMessageIntegritySha256(""), false);
  assert.equal(build().addMessageIntegrity(""), false);
});

test("tampering is detected", () => {
  const message = build();
  message.addUsername("alice");
  message.addMessageIntegritySha256("secret");

  const buf = message.toBuffer();
  buf[buf.indexOf("alice")] ^= 1;
  assert.ok(!stun.validateMessageIntegritySha256(decode(buf), "secret"));
});

test("validateMessageIntegritySha256 is false when attribute is absent", () => {
  assert.equal(stun.validateMessageIntegritySha256(decode(build().toBuffer()), "k"), false);
});

test("USERHASH is SHA-256(username:realm)", () => {
  const message = build();
  message.addUserhash("alice", "example.org");

  const expected = crypto.createHash("sha256").update("alice:example.org").digest();
  assert.deepEqual(decode(message.toBuffer()).getUserhash(), expected);
  assert.throws(() => message.addUserhash(1, "x"), TypeError);
});

test("PASSWORD-ALGORITHM roundtrip", () => {
  const message = build();
  message.addPasswordAlgorithm(constants.STUN_PASSWORD_ALGORITHM_SHA_256);

  const value = decode(message.toBuffer()).getPasswordAlgorithm();
  assert.equal(value.algorithm, 2);
  assert.equal(value.params.length, 0);
});

test("PASSWORD-ALGORITHMS roundtrip with per-entry padding", () => {
  const message = build();
  message.addPasswordAlgorithms([
    { algorithm: 1 },
    { algorithm: 2, params: Buffer.from([1, 2, 3]) },
    { algorithm: 3 },
  ]);

  const value = decode(message.toBuffer()).getPasswordAlgorithms();
  assert.deepEqual(
    value.map((v) => [v.algorithm, [...v.params]]),
    [
      [1, []],
      [2, [1, 2, 3]],
      [3, []],
    ],
  );
});

test("ALTERNATE-DOMAIN roundtrip", () => {
  const message = build();
  message.addAlternateDomain("stun.example.org");

  assert.equal(decode(message.toBuffer()).getAlternateDomain(), "stun.example.org");
  assert.throws(() => message.addAlternateDomain(5), TypeError);
});
