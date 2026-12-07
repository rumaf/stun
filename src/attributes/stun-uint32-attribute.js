import binaryData from "binary-data";
const {
  encode,
  types: { uint32be },
} = binaryData;
import * as constants from "../lib/constants.js";
import StunAttribute from "./stun-attribute.js";

const MAX_UINT32 = -1 >>> 0;

/**
 * This class implements STUN attribute for UInt32 numbers.
 */
export default class StunUInt32Attribute extends StunAttribute {
  #value;

  /**
   * @class StunUInt32Attribute
   * @param {number} type Attribute type.
   * @param {number} value
   */
  constructor(type, value) {
    super(type);

    this.#value = 0;
    this.setValue(value);
  }

  /**
   * Create `StunUInt32Attribute` instance from the buffer.
   * @param {number} type
   * @param {Buffer} message
   * @returns {StunUInt32Attribute}
   */
  static from(type, message) {
    return new StunUInt32Attribute(type, message.readUInt32BE(0));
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
    return constants.attributeValueType.UINT32;
  }

  /**
   * Set attribute value.
   * @param {number} value
   * @returns {boolean}
   */
  setValue(value) {
    if (Number.isSafeInteger(value) && value >= 0 && value <= MAX_UINT32) {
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
    encode(this.value, encodeStream, uint32be);
    return true;
  }
}
