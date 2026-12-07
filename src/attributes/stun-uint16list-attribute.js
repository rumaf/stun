"use strict";

const {
  encode,
  decode,
  types: { uint16be, array },
} = require("binary-data");
const constants = require("../lib/constants");
const StunAttribute = require("./stun-attribute");

module.exports = class StunUInt16ListAttribute extends StunAttribute {
  #attributeTypes;

  /**
   * @class StunUInt16ListAttribute
   * @param {number} type Attribute type.
   * @param {number[]} values
   */
  constructor(type, values) {
    super(type);

    this.#attributeTypes = new Set(values);
  }

  /**
   * Create `StunUInt16ListAttribute` instance from the buffer.
   * @param {number} type
   * @param {Buffer} message
   * @returns {StunUInt16ListAttribute}
   */
  static from(type, message) {
    const length = message.length / 2;
    const schema = array(uint16be, length);

    const packet = new StunUInt16ListAttribute(type);

    decode(message, schema).map((value) => packet.addType(value));
    return packet;
  }

  /**
   * Get the number of values in the list.
   */
  get length() {
    return this.#attributeTypes.size;
  }

  /**
   * Get attribute value.
   * @returns {number[]}
   */
  get value() {
    return [...this.#attributeTypes];
  }

  /**
   * Get type of an attribute value.
   * @returns {number}
   */
  get valueType() {
    return constants.attributeValueType.UINT16_LIST;
  }

  /**
   * @private
   * @param {number} type
   * @returns {boolean}
   */
  addType(type) {
    if (!Number.isSafeInteger(type)) {
      return false;
    }

    this.#attributeTypes.add(type);
    return true;
  }

  /**
   * @private
   * @param {object} encodeStream
   * @returns {boolean}
   */
  write(encodeStream) {
    const schema = array(uint16be, this.length);

    if (this.length === 0) {
      return true;
    }

    encode(this.value, encodeStream, schema);
    return true;
  }
};
