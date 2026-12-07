import binaryData from "binary-data";
const {
  encode,
  decode,
  types: { uint8, string, reserved },
} = binaryData;
import * as constants from "../lib/constants.js";
import StunAttribute from "./stun-attribute.js";

/**
 * This class implements STUN attribute for errors.
 */
export default class StunErrorCodeAttribute extends StunAttribute {
  #errorCode;
  #errorReason;

  /**
   * @class {StunErrorCodeAttribute}
   * @param {number} type Attribute type.
   * @param {number} code Error code.
   * @param {string} reason
   */
  constructor(type, code, reason) {
    super(type);

    this.#errorCode = 0;
    this.#errorReason = "";

    if (Number.isInteger(code)) {
      this.#errorCode = code;
    }

    if (typeof reason === "string" && reason.length < 128) {
      this.#errorReason = reason;
    }
  }

  /**
   * Create `StunErrorCodeAttribute` instance from the buffer.
   * @param {number} type
   * @param {Buffer} message
   * @returns {StunErrorCodeAttribute}
   */
  static from(type, message) {
    const schema = {
      reserved: reserved(uint8, 2),
      errorClass: uint8,
      code: uint8,
      reason: string(message.length - 4),
    };

    const { errorClass, code, reason } = decode(message, schema);

    return new StunErrorCodeAttribute(type, errorClass * 100 + code, reason);
  }

  /**
   * Get attribute value.
   */
  get value() {
    return {
      code: this.code,
      reason: this.reason,
    };
  }

  /**
   * Get error code.
   * @returns {number}
   */
  get code() {
    return this.#errorCode;
  }

  /**
   * Get string representation of error.
   * @returns {string}
   */
  get reason() {
    return this.#errorReason;
  }

  /**
   * Get class of an error.
   * @returns {number}
   */
  get errorClass() {
    return parseInt(this.code / 1e2, 10);
  }

  /**
   * Get type of an attribute value.
   * @returns {number}
   */
  get valueType() {
    return constants.attributeValueType.ERROR_CODE;
  }

  /**
   * @private
   * @param {object} encodeStream
   * @returns {boolean}
   */
  write(encodeStream) {
    const schema = {
      reserved: reserved(uint8, 2),
      errorClass: uint8,
      code: uint8,
      reason: string(Buffer.byteLength(this.reason), "utf8"),
    };

    const packet = {
      errorClass: this.errorClass,
      code: this.code % 100,
      reason: this.reason,
    };

    encode(packet, encodeStream, schema);
    return true;
  }
}
