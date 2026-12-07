"use strict";

const Emitter = require("node:events");
const StunRequest = require("../message/request");
const decode = require("../message/decode");
const constants = require("../lib/constants");
const { StunMessageError, StunResponseError } = require("../lib/errors");

const {
  eventNames: {
    EVENT_BINDING_RESPONSE,
    EVENT_BINDING_INDICATION,
    EVENT_BINDING_REQUEST,
    EVENT_BINDING_ERROR_RESPONSE,
  },
} = constants;

const isStunRequest = 0;
const isStunIndication = 0x010;
const isStunSuccessResponse = 0x100;
const isStunErrorResponse = 0x110;

// This class imlplements a STUN server.
module.exports = class StunServer extends Emitter {
  #socket;
  #handleMessage;
  #handleClose;
  #handleListening;

  /**
   * @class StunServer
   * @param {import("node:dgram").Socket} socket
   */
  constructor(socket) {
    super();

    this.#socket = socket;
    this.#handleMessage = this.#onMessage.bind(this);
    this.#handleClose = this.close.bind(this);
    this.#handleListening = () => this.emit("listening");

    socket.on("message", this.#handleMessage);
    socket.once("close", this.#handleClose);
    socket.once("listening", this.#handleListening);
  }

  /**
   * @private
   * @returns {boolean}
   */
  get #closed() {
    return this.#socket === null;
  }

  /**
   * Handles arrived a STUN message.
   * @param {Buffer} message
   * @param {Object} rinfo
   */
  process(message, rinfo) {
    let stunMessage;

    try {
      stunMessage = decode(message);
    } catch {
      this.emit("error", new StunMessageError(message, rinfo));
      return;
    }

    switch (stunMessage.type & constants.kStunTypeMask) {
      case isStunRequest:
        this.emit(EVENT_BINDING_REQUEST, stunMessage, rinfo);
        break;
      case isStunIndication:
        this.emit(EVENT_BINDING_INDICATION, stunMessage, rinfo);
        break;
      case isStunSuccessResponse:
        this.emit(EVENT_BINDING_RESPONSE, stunMessage, rinfo);
        break;
      case isStunErrorResponse:
        this.emit(EVENT_BINDING_ERROR_RESPONSE, stunMessage, rinfo);
        this.emit("error", new StunResponseError(stunMessage, rinfo));
        break;
      default:
        break;
    }
  }

  /**
   * @private
   * @param {Buffer} message
   * @param {Object} rinfo
   */
  #onMessage(message, rinfo) {
    // RFC 8489 section 5: the two most significant bits are zero and the
    // magic cookie is always present. Anything else is not STUN, drop it.
    if (
      message.length < 20 ||
      message[0] > 3 ||
      message.readUInt32BE(4) !== constants.kStunMagicCookie
    ) {
      return;
    }

    this.process(message, rinfo);
  }

  /**
   * Start listening on `port` and `address` of specified.
   * @param {number} port
   * @param {string} [address]
   * @param {Function} [callback]
   */
  listen(port, address, callback) {
    if (typeof address === "function") {
      callback = address;
      address = undefined;
    }

    if (typeof callback === "function") {
      this.once("listening", callback);
    }

    this.#socket.bind(port, address);
  }

  /**
   * Sends the StunMessage message.
   *
   * @param {StunRequest} request
   * @param {number} port Remote port.
   * @param {string} address Remote address.
   * @param {Function} [callback]
   * @returns {boolean}
   */
  send(request, port, address, callback) {
    if (this.#closed) {
      return false;
    }

    if (!(request instanceof StunRequest)) {
      return false;
    }

    this.#socket.send(request.toBuffer(), port, address, callback);
    return true;
  }

  /**
   * Close a STUN server.
   */
  close() {
    if (this.#closed) {
      return;
    }

    this.#socket.removeListener("message", this.#handleMessage);
    this.#socket.removeListener("close", this.#handleClose);
    this.#socket.removeListener("listening", this.#handleListening);

    this.#socket = null;
    this.emit("close");
  }
};
