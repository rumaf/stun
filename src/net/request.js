"use strict";

/** @typedef {import("../message/response")} StunResponse */

const net = require("node:net");
const debug = require("node:util").debuglog("stun");
const StunServer = require("../net/dgram-server");
const StunRequest = require("../message/request");
const { messageType, eventNames } = require("../lib/constants");
const { createServer } = require("../net/create-server");
const { createMessage } = require("../lib/create-message");
const { tlsRequest } = require("../net/tls-request");

module.exports = { request };

/**
 * @typedef {Object} RequestOptions
 * @property {StunServer} [server] - Existing StunServer to reuse.
 * @property {import("node:dgram").Socket} [socket] - Existing UDP socket to bind.
 * @property {StunRequest} [message] - Custom STUN message to send.
 * @property {number} [timeout] - Initial RTO in ms (default 500).
 * @property {number} [maxTimeout] - Maximum RTO in ms (default Infinity).
 * @property {number} [retries] - Maximum retry count (default 6).
 * @property {boolean} [rejectUnauthorized] - `stuns:` only. Reject untrusted certificates (default true).
 * @property {string | Buffer} [ca] - `stuns:` only. Extra CA certificate(s) to trust.
 */

// RFC 8489 section 6.2.1: Rc = 7 transmissions (6 retries), Rm = 16.
const kRm = 16;

const defaultRetryOptions = {
  retries: 6,
  timeout: 500,
  maxTimeout: Infinity,
};

/**
 * Send a STUN binding request and resolve with the response.
 * @param {string} url
 * @param {RequestOptions} [options]
 * @returns {Promise<StunResponse>}
 */
async function request(url, options = {}) {
  const { port, protocol, hostname } = new URL(/:\/\//.test(url) ? url : `stun://${url}`);

  if (protocol !== "stun:" && protocol !== "stuns:") {
    throw new Error(`Invalid protocol '${protocol}'`);
  }

  const message =
    options.message instanceof StunRequest
      ? options.message
      : createMessage(messageType.BINDING_REQUEST);

  // stuns: uses TLS-over-TCP (RFC 7064). Default port 5349.
  if (protocol === "stuns:") {
    // RFC 8489 section 8: certificate checks need a name, reject IP literals.
    if (net.isIP(hostname.replace(/^\[|\]$/g, ""))) {
      throw new Error("stuns: requires a host name, not an IP address");
    }

    const tlsPort = Number(port) || 5349;
    debug("start stuns: request to %s:%s", hostname, tlsPort);
    return tlsRequest(hostname, tlsPort, message, options);
  }

  const externalServer = options.server instanceof StunServer;
  const server = externalServer
    ? options.server
    : createServer({ type: "udp4", socket: options.socket });

  debug(externalServer ? "use external server" : "create server");
  debug(
    options.message instanceof StunRequest
      ? "use external message"
      : "create BINDING_REQUEST message",
  );
  debug("start request to %s:%s", hostname, port || 3478);

  const retryOptions = { ...defaultRetryOptions, ...options };

  try {
    return await sendWithRetry(server, message, Number(port) || 3478, hostname, retryOptions);
  } finally {
    if (!externalServer) {
      debug("close server");
      server.close();
    }
  }
}

/**
 * Send message with exponential backoff, resolving on first valid response.
 * @param {StunServer} server
 * @param {StunRequest} message
 * @param {number} port
 * @param {string} hostname
 * @param {Object} options
 * @returns {Promise<StunResponse>}
 */
function sendWithRetry(server, message, port, hostname, options) {
  return new Promise((resolve, reject) => {
    const retrier = () => {
      debug("send message");
      server.send(message, port, hostname);
    };

    const done = retry(retrier, options, (error, result) => {
      cleanup();
      if (error) reject(error);
      else resolve(result);
    });

    server.on(eventNames.EVENT_BINDING_RESPONSE, onResponse);
    server.on("error", onError);

    function onError(error) {
      debug("got stun error %s", error.message);
      done(error);
    }

    function onResponse(response) {
      debug("got response");
      if (Buffer.compare(message.transactionId, response.transactionId) !== 0) {
        debug("invalid transaction id, skip");
        return;
      }
      debug("success");
      done(null, response);
    }

    function cleanup() {
      debug("clean up");
      server.removeListener("error", onError);
      server.removeListener(eventNames.EVENT_BINDING_RESPONSE, onResponse);
    }
  });
}

/**
 * Exponential backoff retry.
 * @param {Function} fn - Function to call on each attempt.
 * @param {Object} options
 * @param {number} options.timeout - Initial RTO in ms.
 * @param {number} options.maxTimeout - Maximum RTO in ms.
 * @param {number} options.retries - Maximum number of retries.
 * @param {Function} callback - Called with (error, result) when done.
 * @returns {Function} done — call to cancel and deliver an early result.
 */
function retry(fn, options, callback) {
  let handle;
  debug("retry options %o", options);

  function done(error, result) {
    if (handle) clearTimeout(handle);
    debug("done");
    callback(error, result);
  }

  function attempt(count) {
    const next = () => {
      debug("attempt %s", count);
      fn();
      attempt(count + 1);
    };

    if (count === 0) {
      process.nextTick(next);
      return;
    }

    // After the last transmission wait Rm * RTO (RFC 8489 section 6.2.1).
    const rto =
      count > options.retries ? options.timeout * kRm : options.timeout * 2 ** (count - 1);
    const timeout = Math.min(rto, options.maxTimeout);
    debug("start timer %s (rto = %s)", timeout, rto);

    if (count > options.retries) {
      debug("max retries %s / %s", count - 1, options.retries);
      handle = setTimeout(() => done(new Error("timeout")), timeout);
    } else {
      handle = setTimeout(next, timeout);
    }
  }

  attempt(0);
  return done;
}
