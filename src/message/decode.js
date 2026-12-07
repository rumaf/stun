import binary from "binary-data";
import StunResponse from "./response.js";
import { StunMessagePacket } from "../lib/protocol.js";
import * as attributes from "../lib/attributes.js";
import { kStunMagicCookie } from "../lib/constants.js";

// 20 byte header; 65535 is the biggest datagram we accept.
const STUN_MIN_LENGTH = 20;
const STUN_MAX_LENGTH = 0xffff;

export default decode;

/**
 * Decode the Buffer into the StunResponse.
 * @param {Buffer} message
 * @returns {StunResponse}
 */
function decode(message) {
  if (message.length < STUN_MIN_LENGTH || message.length > STUN_MAX_LENGTH) {
    throw new RangeError("Invalid STUN message length");
  }

  if (message.readUInt32BE(4) !== kStunMagicCookie) {
    throw new Error("Invalid STUN magic cookie");
  }

  const packet = binary.decode(message, StunMessagePacket);

  const response = new StunResponse();

  response._initHeader(packet.header);

  response._attributes = packet.attributes.map((attribute) =>
    attributes.parse(attribute, response),
  );

  return response;
}
