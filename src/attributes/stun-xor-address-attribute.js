/** @typedef {import("../message/message.js").default} StunMessage */

import net from "node:net";
import ip2buf from "ip2buf";
const { pton4, pton6 } = ip2buf;
import { ntop } from "../lib/util.js";
import * as constants from "../lib/constants.js";
import StunAddressAttribute from "./stun-address-attribute.js";

/**
 * This class implements STUN attribute for XORed ip address and port.
 */
export default class StunXorAddressAttribute extends StunAddressAttribute {
  #owner;

  /**
   * @class StunXorAddressAttribute
   * @param {number} type Attribute type.
   * @param {string} address IP address.
   * @param {number} port
   */
  constructor(type, address, port) {
    super(type, address, port);

    this.#owner = null;
  }

  /**
   * Create `StunAddressAttribute` instance from buffer.
   * @param {number} type
   * @param {Buffer} message
   * @param {StunMessage} owner
   * @returns {StunAddressAttribute}
   */
  static from(type, message, owner) {
    const packet = StunAddressAttribute.decode(message);

    const port = xorPort(packet.port);
    const address = xorIP(ntop(packet.address), owner);

    const attribute = new StunXorAddressAttribute(type, address, port);

    attribute.setOwner(owner);
    return attribute;
  }

  /**
   * Get type of an attribute value.
   * @returns {number}
   */
  get valueType() {
    return constants.attributeValueType.XOR_ADDRESS;
  }

  /**
   * @private
   * @param {StunMessage} owner
   */
  setOwner(owner) {
    this.#owner = owner;
  }

  /**
   * Return XORed values.
   * @returns {Object}
   * @private
   */
  writeValue() {
    const packet = this.value;

    packet.port = xorPort(packet.port);

    if (this.#owner !== null) {
      packet.address = xorIP(packet.address, this.#owner);
    }

    return packet;
  }
}

/**
 * Get XORed port.
 * @param {number} port
 * @returns {number}
 */
function xorPort(port) {
  return port ^ (constants.kStunMagicCookie >> 16);
}

/**
 * @param {string} address
 * @param {StunMessage} owner
 * @returns {string}
 */
function xorIP(address, owner) {
  let xored = null;

  if (net.isIPv4(address)) {
    xored = xorIPv4(pton4(address));
  } else if (net.isIPv6(address)) {
    xored = xorIPv6(pton6(address), owner.transactionId);
  } else {
    throw new Error(`Invalid ip address: ${address}`);
  }

  return ntop(xored);
}

/**
 * @param {Buffer} address
 * @returns {Buffer}
 */
function xorIPv4(address) {
  return xor(address, constants.kStunMagicCookieBuffer);
}

/**
 * @param {Buffer} address
 * @param {Buffer} transactionId
 * @returns {Buffer}
 */
function xorIPv6(address, transactionId) {
  return xor(address, Buffer.concat([constants.kStunMagicCookieBuffer, transactionId]));
}

/**
 * XOR two buffers; result length is the shorter input (same as buffer-xor).
 * @param {Buffer} a
 * @param {Buffer} b
 * @returns {Buffer}
 */
function xor(a, b) {
  const out = Buffer.allocUnsafe(Math.min(a.length, b.length));
  for (let i = 0; i < out.length; i++) {
    out[i] = a[i] ^ b[i];
  }
  return out;
}
