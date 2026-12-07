import binaryData from "binary-data";
const { createEncodeStream } = binaryData;

const EMPTY_BUFFER = Buffer.alloc(0);

/**
 * This class implements an abstract STUN attribute.
 */
export default class StunAttribute {
  #attributeType;

  /**
   * @class StunAttribute
   * @param {number} type Attribute type.
   */
  constructor(type) {
    this.#attributeType = type;
  }

  /**
   * Get attribute type.
   * @returns {number}
   */
  get type() {
    return this.#attributeType;
  }

  /**
   * Get attribute value.
   */
  get value() {
    throw new Error("Not implemented");
  }

  /**
   * Get type of an attribute value.
   * @returns {number}
   */
  get valueType() {
    return -1;
  }

  /**
   * Set attribute value.
   * @returns {boolean}
   */
  setValue() {
    return false;
  }

  /**
   * @private
   * @returns {boolean}
   */
  setOwner() /* virtual */ {
    return false;
  }

  /**
   * @private
   */
  write() {
    throw new Error("Not implemented");
  }

  /**
   * Converts attribute to the buffer.
   * @private
   * @returns {Buffer}
   */
  toBuffer() {
    const encodeStream = createEncodeStream();

    if (this.write(encodeStream)) {
      return encodeStream.slice();
    }

    return EMPTY_BUFFER;
  }
}
