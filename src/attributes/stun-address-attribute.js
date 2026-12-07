import net from "node:net";
import assert from "node:assert";
import binaryData from "binary-data";
const {
  encode,
  decode,
  types: { uint8, uint16be, buffer, reserved },
} = binaryData;
import ip2buf from "ip2buf";
const { pton4, pton6 } = ip2buf;
import { ntop } from "../lib/util.js";
import * as constants from "../lib/constants.js";
import StunAttribute from "./stun-attribute.js";

const STUN_ADDRESS_4 = 1;
const STUN_ADDRESS_6 = 2;

const FAMILY_4 = "IPv4";
const FAMILY_6 = "IPv6";

const AddressPacket = {
  $reserved: reserved(uint8, 1),
  family: uint8,
  port: uint16be,
  address: buffer(({ node }) => (node.family === STUN_ADDRESS_4 ? 4 : 16)),
};

/**
 * This class implements STUN attribute for ip/port pair.
 */
export default class StunAddressAttribute extends StunAttribute {
  #port;
  #address;
  #family;

  /**
   * @class StunAddressAttribute
   * @param {number} type Attribute type.
   * @param {string} address IP address.
   * @param {number} port
   */
  constructor(type, address, port) {
    super(type);

    this.#port = 0;
    this.#address = null;
    this.#family = null;

    this.setPort(port);
    this.setAddress(address);
  }

  /**
   * Create `StunAddressAttribute` instance from the buffer.
   * @param {number} type
   * @param {Buffer} message
   * @returns {StunAddressAttribute}
   */
  static from(type, message) {
    const { address, port } = StunAddressAttribute.decode(message);

    const ipaddr = ntop(address);

    assert(isPort(port));
    assert(net.isIP(ipaddr));

    return new StunAddressAttribute(type, ipaddr, port);
  }

  /**
   * Decode arrived attribute.
   * @param {Buffer} message
   * @returns {Object}
   * @private
   */
  static decode(message) {
    return decode(message, AddressPacket);
  }

  /**
   * Get type of an attribute value.
   * @returns {number}
   */
  get valueType() {
    return constants.attributeValueType.ADDRESS;
  }

  /**
   * Get attribute value.
   */
  get value() {
    return {
      port: this.#port,
      family: this.#family,
      address: this.#address,
    };
  }

  /**
   * Set port.
   * @param {number} port
   * @returns {boolean}
   */
  setPort(port) {
    if (isPort(port)) {
      this.#port = port;
      return true;
    }

    return false;
  }

  /**
   * Set ip address.
   * @param {string} address
   * @returns {boolean}
   */
  setAddress(address) {
    if (net.isIP(address)) {
      this.#address = address;
      this.#family = net.isIPv4(address) ? FAMILY_4 : FAMILY_6;

      return true;
    }

    return false;
  }

  /**
   * @private
   * @returns {Object}
   */
  writeValue() {
    return this.value;
  }

  /**
   * @private
   * @param {object} encodeStream
   * @returns {boolean}
   */
  write(encodeStream) {
    const packet = this.writeValue();

    if (packet.family === FAMILY_4) {
      packet.family = STUN_ADDRESS_4;
      packet.address = pton4(packet.address);
    } else {
      packet.family = STUN_ADDRESS_6;
      packet.address = pton6(packet.address);
    }

    encode(packet, encodeStream, AddressPacket);
    return true;
  }
}

/**
 * Check if argument is valid port.
 * @param {any} port
 * @returns {boolean}
 */
function isPort(port) {
  return Number.isInteger(port) && port > 0 && port < 2 << 15;
}
