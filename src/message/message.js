"use strict";

const constants = require("../lib/constants");

const { kStunTransactionIdLength } = constants;

const EMPTY_TRANSACTION_ID = Buffer.alloc(kStunTransactionIdLength, 0);

/**
 * Base class for a STUN message.
 */
module.exports = class StunMessage {
  #type = 0;
  #transactionId = EMPTY_TRANSACTION_ID;
  #cookie = constants.kStunMagicCookie;
  #attributes = [];

  // Package-internal accessors for StunRequest, encode.js and decode.js.
  // Not part of the public API.
  get _type() {
    return this.#type;
  }

  set _type(value) {
    this.#type = value;
  }

  get _transactionId() {
    return this.#transactionId;
  }

  set _transactionId(value) {
    this.#transactionId = value;
  }

  get _cookie() {
    return this.#cookie;
  }

  get _attributes() {
    return this.#attributes;
  }

  set _attributes(value) {
    this.#attributes = value;
  }

  /**
   * Copy the header fields of a decoded packet. Used by decode.js.
   * @param {{type: number, transaction: Buffer, cookie: number}} header
   */
  _initHeader(header) {
    this.#type = header.type;
    this.#transactionId = header.transaction;
    this.#cookie = header.cookie;
  }
  /**
   * Get the type of the message.
   * @returns {number}
   */
  get type() {
    return this.#type;
  }

  /**
   * Get transaction id field.
   * @returns {Buffer}
   */
  get transactionId() {
    return this.#transactionId;
  }

  /**
   * Returns true if the message confirms to RFC3489 rather than RFC5389.
   * @returns {boolean} The result of an operation.
   */
  isLegacy() {
    return this.#cookie !== constants.kStunMagicCookie;
  }

  /**
   * Get the number of an attributes in the message.
   * @returns {number} The number of an attributes in the message.
   */
  get count() {
    /** @type {StunAttribute[]} */
    const attribute = this.#attributes;

    return attribute.length;
  }

  /**
   * Return a STUN attribute by it type or undefined.
   * @param {number} type - Attribute type.
   * @returns {StunAttribute|undefined} Instance of StunAttribute or undefined attribute doesn't exist.
   */
  getAttribute(type) {
    /** @type {StunAttribute[]} */
    const attributes = this.#attributes;

    return attributes.find((attribute) => attribute.type === type);
  }

  /**
   * Check if attribute exist.
   * @param {number} type
   * @returns {boolean}
   */
  hasAttribute(type) {
    return this.getAttribute(type) !== undefined;
  }

  /**
   * Iterator over attributes.
   */
  *[Symbol.iterator]() {
    for (const attribute of this.#attributes) {
      yield attribute;
    }
  }
};
