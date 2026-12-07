import * as constants from "../lib/constants.js";
import StunAttribute from "./stun-attribute.js";

export default class StunPasswordAlgorithmAttribute extends StunAttribute {
  #algorithm;
  #params;

  /**
   * @param {number} type Attribute type.
   * @param {number} algorithm Algorithm identifier (see constants.passwordAlgorithm).
   * @param {Buffer} [params] Algorithm parameters (empty for MD5 and SHA-256).
   */
  constructor(type, algorithm, params = Buffer.alloc(0)) {
    super(type);
    this.#algorithm = algorithm;
    this.#params = Buffer.isBuffer(params) ? params : Buffer.alloc(0);
  }

  /**
   * @param {number} type
   * @param {Buffer} value
   * @param {object} owner
   * @returns {StunPasswordAlgorithmAttribute}
   */
  static from(type, value, owner) {
    const algorithm = value.readUInt16BE(0);
    const paramsLength = value.readUInt16BE(2);
    const params = value.subarray(4, 4 + paramsLength);
    const attr = new StunPasswordAlgorithmAttribute(type, algorithm, params);
    attr.setOwner(owner);
    return attr;
  }

  /**
   * @returns {{ algorithm: number, params: Buffer }}
   */
  get value() {
    return { algorithm: this.#algorithm, params: this.#params };
  }

  /**
   * @returns {number}
   */
  get valueType() {
    return constants.attributeValueType.PASSWORD_ALGORITHM;
  }

  /**
   * @param {{ algorithm: number, params?: Buffer }} value
   * @returns {boolean}
   */
  setValue({ algorithm, params = Buffer.alloc(0) }) {
    if (!Number.isInteger(algorithm)) return false;
    this.#algorithm = algorithm;
    this.#params = Buffer.isBuffer(params) ? params : Buffer.alloc(0);
    return true;
  }

  /**
   * @returns {Buffer}
   */
  toBuffer() {
    const buf = Buffer.alloc(4 + this.#params.length);
    buf.writeUInt16BE(this.#algorithm, 0);
    buf.writeUInt16BE(this.#params.length, 2);
    this.#params.copy(buf, 4);
    return buf;
  }
}
