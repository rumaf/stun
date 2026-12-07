/** @typedef {import("./message.js").default} StunMessage */

import binary from "binary-data";
import { StunMessagePacket, StunAttributePacket } from "../lib/protocol.js";

const {
  types: { array },
} = binary;

export default encode;

/**
 * Encode the StunMessage to the Buffer.
 * @param {StunMessage} message
 * @returns {Buffer}
 */
function encode(message) {
  const ostream = binary.createEncode();

  const attributes = message._attributes.map((attribute) => ({
    type: attribute.type,
    value: attribute.toBuffer(),
  }));

  const packet = {
    header: {
      type: message.type,
      length: binary.encodingLength(attributes, array(StunAttributePacket, attributes.length)),
      cookie: message._cookie,
      transaction: message.transactionId,
    },
    attributes,
  };

  binary.encode(packet, ostream, StunMessagePacket);
  return ostream.slice();
}
