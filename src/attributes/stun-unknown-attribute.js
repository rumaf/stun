import * as constants from "../lib/constants.js";
import StunByteStringAttribute from "./stun-bytestring-attribute.js";

/**
 * This class implements unknown STUN attribute.
 */
export default class StunUnknownAttribute extends StunByteStringAttribute {
  /**
   * Create `StunUnknownAttribute` instance from buffer.
   * @param {number} type
   * @param {Buffer} message
   * @returns {StunUnknownAttribute}
   */
  static from(type, message) {
    return new StunUnknownAttribute(type, message);
  }

  /**
   * Get type of an attribute value.
   * @returns {number}
   */
  get valueType() {
    return constants.attributeValueType.UNKNOWN;
  }

  /**
   * @private
   * @returns {boolean}
   */
  write() {
    return false;
  }
}
