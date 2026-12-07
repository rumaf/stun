import StunRequest from "./message/request.js";
import StunResponse from "./message/response.js";
import StunServer from "./net/dgram-server.js";
import * as defaultConstants from "./lib/constants.js";
import {
  validateFingerprint,
  validateMessageIntegrity,
  validateMessageIntegritySha256,
} from "./lib/validate.js";
import { StunError, StunMessageError, StunResponseError } from "./lib/errors.js";
import { request } from "./net/request.js";
import { createServer } from "./net/create-server.js";
import { createMessage, createTransaction } from "./lib/create-message.js";
import encode from "./message/encode.js";
import decode from "./message/decode.js";

/** @type {Record<string, number | string>} */
const constants = {};

const api = {
  createMessage,
  createServer,
  createTransaction,
  request,
  validateFingerprint,
  validateMessageIntegrity,
  validateMessageIntegritySha256,
  encode,
  decode,
  StunRequest,
  StunResponse,
  StunServer,
  StunError,
  StunMessageError,
  StunResponseError,
  constants,
};

export {
  createMessage,
  createServer,
  createTransaction,
  request,
  validateFingerprint,
  validateMessageIntegrity,
  validateMessageIntegritySha256,
  encode,
  decode,
  StunRequest,
  StunResponse,
  StunServer,
  StunError,
  StunMessageError,
  StunResponseError,
  constants,
};

export default api;

// Build the public constants object from the internal constant groups.
const prefix = (obj, pre) =>
  Object.fromEntries(Object.entries(obj).map(([k, v]) => [`${pre}${k}`, v]));

Object.assign(
  constants,
  prefix(defaultConstants.messageType, "STUN_"),
  prefix(defaultConstants.errorCode, "STUN_CODE_"),
  prefix(defaultConstants.errorReason, "STUN_REASON_"),
  prefix(defaultConstants.attributeType, "STUN_ATTR_"),
  prefix(defaultConstants.eventNames, "STUN_"),
  prefix(defaultConstants.passwordAlgorithm, "STUN_PASSWORD_ALGORITHM_"),
);
