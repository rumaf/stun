"use strict";

module.exports = {
  createMessageType,
  integrityInput,
  ntop,
};

/**
 * Format of STUN Message Type Field defined in RFC 5389.
 *
 * 0                 1
 * 2  3  4 5 6 7 8 9 0 1 2 3 4 5
 *
 * +--+--+-+-+-+-+-+-+-+-+-+-+-+-+
 * |M |M |M|M|M|C|M|M|M|C|M|M|M|M|
 * |11|10|9|8|7|1|6|5|4|0|3|2|1|0|
 * +--+--+-+-+-+-+-+-+-+-+-+-+-+-+
 */

/**
 * This function helps to create message
 * type from method and class.
 *
 * @private
 * @param {number} method - The method of the STUN message type.
 * @param {number} clas - The class of the STUN message type.
 * @returns {number}
 */
function createMessageType(method, clas) {
  if (!isNumber(method) || !isNumber(clas)) {
    throw new TypeError("Expected number.");
  }

  const firstBit = clas & 0b1;
  const secondBit = (clas & 0b10) >> 1;

  const part03 = method & 0b1111;
  const part46 = (method & 0b1110000) >> 4;
  const partLast = method >> 7;

  // Last 2 bits of message type should be 0.
  if (partLast > 0b11111) {
    throw new Error("Invalid method.");
  }

  let type = 0;

  type |= part03;
  type |= firstBit << 4;
  type |= part46 << 5;
  type |= secondBit << 8;
  type |= partLast << 9;

  return type;
}

/**
 * Check if value is number.
 * @param {any} m
 * @returns {boolean}
 */
function isNumber(m) {
  return Number.isSafeInteger(m);
}

/**
 * Convert a 4 or 16 byte buffer to its text form.
 * IPv6 output is compressed per RFC 5952 (longest zero run, first on tie).
 * @param {Buffer} buf
 * @returns {string}
 */
function ntop(buf) {
  if (buf.length === 4) {
    return buf.join(".");
  }

  if (buf.length !== 16) {
    throw new TypeError("Expected 4 or 16 byte buffer.");
  }

  const groups = [];
  for (let i = 0; i < 16; i += 2) {
    groups.push(buf.readUInt16BE(i).toString(16));
  }

  let start = -1;
  let length = 0;
  for (let i = 0; i < 8;) {
    if (groups[i] !== "0") {
      i++;
      continue;
    }

    let j = i;
    while (j < 8 && groups[j] === "0") j++;
    if (j - i > length) {
      start = i;
      length = j - i;
    }
    i = j;
  }

  if (length < 2) {
    return groups.join(":");
  }

  return `${groups.slice(0, start).join(":")}::${groups.slice(start + length).join(":")}`;
}

/**
 * Bytes covered by a MESSAGE-INTEGRITY or MESSAGE-INTEGRITY-SHA256 HMAC
 * (RFC 8489 sections 14.5 and 14.6): the message up to the attribute, with the
 * header length set as if that attribute were the last one.
 * @param {Buffer} buf Encoded STUN message.
 * @param {number} type Attribute type of the integrity attribute.
 * @returns {Buffer|undefined} Undefined when the attribute is not present.
 */
function integrityInput(buf, type) {
  const HEADER = 20;

  for (let offset = HEADER; offset + 4 <= buf.length;) {
    const length = buf.readUInt16BE(offset + 2);

    if (buf.readUInt16BE(offset) === type) {
      const input = Buffer.from(buf.subarray(0, offset));
      input.writeUInt16BE(offset + 4 + length - HEADER, 2);
      return input;
    }

    offset += 4 + length + ((4 - (length % 4)) % 4);
  }
}
