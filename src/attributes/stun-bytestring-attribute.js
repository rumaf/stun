import binaryData from "binary-data";
const {
  encode,
  types: { buffer },
} = binaryData;
import * as constants from "../lib/constants.js";
import StunAttribute from "./stun-attribute.js";

/**
 * This class implements STUN attribute for strings and buffers.
 */
export default class StunByteStringAttribute extends StunAttribute {
  #value;

  /**
   * @class StunByteStringAttribute
   * @param {number} type Attribute type.
   * @param {string|Buffer} value
   * @param {string} encoding
   */
  constructor(type, value, encoding = "utf8") {
    super(type);

    this.#value = null;
    this.setValue(value, encoding);
  }

  /**
   * Create `StunByteStringAttribute` instance from buffer.
   * @param {number} type
   * @param {Buffer} message
   * @returns {StunByteStringAttribute}
   */
  static from(type, message) {
    return new StunByteStringAttribute(type, message);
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
    return constants.attributeValueType.BYTE_STRING;
  }

  /**
   * Set attribute value.
   * @param {string|Buffer} value
   * @param {string} encoding
   * @returns {boolean}
   */
  setValue(value, encoding = "utf8") {
    if (Buffer.isBuffer(value)) {
      this.#value = value;
      return true;
    }

    if (typeof value === "string") {
      this.#value = Buffer.from(value, encoding);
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
    if (!this.value) {
      return false;
    }

    encode(this.value, encodeStream, buffer(this.value.length));
    return true;
  }
}
