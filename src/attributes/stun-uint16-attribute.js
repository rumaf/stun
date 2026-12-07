/** @typedef {import("./stun-address-attribute.js").default} StunAddressAttribute */

import binaryData from "binary-data";
const {
  encode,
  types: { uint16be },
} = binaryData;
import * as constants from "../lib/constants.js";
import StunAttribute from "./stun-attribute.js";

const MAX_UINT16 = 0xffff;

/**
 * This class implements STUN attribute for uint16 numbers.
 */
export default class StunUInt16Attribute extends StunAttribute {
  #value;

  /**
   * @class StunUInt16Attribute
   * @param {number} type Attribute type.
   * @param {number} value
   */
  constructor(type, value) {
    super(type);

    this.#value = 0;
    this.setValue(value);
  }

  /**
   * Create `StunAddressAttribute` instance from the buffer.
   * @param {number} type
   * @param {Buffer} message
   * @returns {StunAddressAttribute}
   */
  static from(type, message) {
    return new StunUInt16Attribute(type, message.readUInt16BE(0));
  }

  /**
   * Get attribute value.
   */
  get value() {
    return this.#value;
  }

  /**
   * Get type of an attribute value.
   * @returns {number}
   */
  get valueType() {
    return constants.attributeValueType.UINT16;
  }

  /**
   * Set attribute value.
   * @param {number} value
   * @returns {boolean}
   */
  setValue(value) {
    if (Number.isSafeInteger(value) && value >= 0 && value <= MAX_UINT16) {
      this.#value = value;
      return true;
    }

    return false;
  }

  /**
   * @private
   * @param {object} encodeStream
   * @returns {boolean}
   */
  write(encodeStream) {
    encode(this.value, encodeStream, uint16be);
    return true;
  }
}
