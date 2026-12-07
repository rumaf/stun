"use strict";

/** @typedef {import("../message/message")} StunMessage */

const crypto = require("node:crypto");
const { crc32 } = require("node:zlib");
const constants = require("./constants");
const encode = require("../message/encode");
const { integrityInput } = require("./util");

const { FINGERPRINT, MESSAGE_INTEGRITY, MESSAGE_INTEGRITY_SHA256 } = constants.attributeType;
const { kStunFingerprintXorValue, kStunFingerprintLength } = constants;

module.exports = {
  validateFingerprint,
  validateMessageIntegrity,
  validateMessageIntegritySha256,
};

const toUInt32 = (x) => x >>> 0;

/**
 * Verifies that a given buffer is STUN by checking for a correct FINGERPRINT.
 * @param {StunMessage} message
 * @returns {boolean}
 */
function validateFingerprint(message) {
  const fingerprintAttribute = message.getAttribute(FINGERPRINT);

  if (fingerprintAttribute === undefined) {
    return false;
  }

  const crc32buf = encode(message).subarray(0, -kStunFingerprintLength);
  const currentCRC32 = fingerprintAttribute.value;

  return toUInt32(crc32(crc32buf) ^ kStunFingerprintXorValue) === currentCRC32;
}

/**
 * Validates that a raw STUN message has a correct MESSAGE-INTEGRITY value.
 * @param {StunMessage} message
 * @param {string} password
 * @returns {boolean}
 */
function validateMessageIntegrity(message, password) {
  return validateHmac(message, MESSAGE_INTEGRITY, "sha1", password);
}

/**
 * Validates that a raw STUN message has a correct MESSAGE-INTEGRITY-SHA256 value (RFC 8489).
 * @param {StunMessage} message
 * @param {string|Buffer} key HMAC key.
 * @returns {boolean}
 */
function validateMessageIntegritySha256(message, key) {
  return validateHmac(message, MESSAGE_INTEGRITY_SHA256, "sha256", key);
}

/**
 * @private
 * @param {StunMessage} message
 * @param {number} type Integrity attribute type.
 * @param {string} algorithm HMAC hash name.
 * @param {string|Buffer} key
 * @returns {boolean}
 */
function validateHmac(message, type, algorithm, key) {
  const attribute = message.getAttribute(type);
  const input = attribute && integrityInput(encode(message), type);

  if (input === undefined) {
    return false;
  }

  const expected = crypto.createHmac(algorithm, key).update(input).digest();
  const actual = attribute.value;

  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}
