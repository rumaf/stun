import tls from "node:tls";
import decode from "../message/decode.js";

export { tlsRequest };

const STUN_HEADER_LENGTH = 20;

/**
 *
 *
 * @param {string} hostname
 * @param {number} port
 * @param {import('../message/request.js').default} message STUN request to send.
 * @param {object} [options]
 * @param {number} [options.timeout=5000] Socket timeout in ms.
 * @param {boolean} [options.rejectUnauthorized=true] Reject untrusted TLS certificates.
 * @param {string|Buffer} [options.ca] Extra CA certificate(s) to trust.
 * @returns {Promise<import('../message/response.js').default>}
 */
function tlsRequest(hostname, port, message, options = {}) {
  const { timeout = 5000, rejectUnauthorized = true, ca } = options;

  return new Promise((resolve, reject) => {
    const socket = tls.connect(
      {
        host: hostname,
        port,
        rejectUnauthorized,
        servername: hostname,
        ca,
      },
      () => socket.write(message.toBuffer()),
    );

    let chunks = Buffer.alloc(0);
    let settled = false;

    const settle = (fn, value) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      fn(value);
    };

    socket.setTimeout(timeout, () => settle(reject, new Error("timeout")));
    socket.on("error", (error) => settle(reject, error));
    socket.on("close", () => settle(reject, new Error("connection closed")));

    socket.on("data", (chunk) => {
      chunks = Buffer.concat([chunks, chunk]);

      if (chunks.length < STUN_HEADER_LENGTH) return;

      const totalLength = STUN_HEADER_LENGTH + chunks.readUInt16BE(2);
      if (chunks.length < totalLength) return;

      try {
        const response = decode(chunks.subarray(0, totalLength));

        if (!message.transactionId.equals(response.transactionId)) {
          throw new Error("invalid transaction id");
        }

        settle(resolve, response);
      } catch (error) {
        settle(reject, error);
      }
    });
  });
}
