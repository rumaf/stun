#!/usr/bin/env node

import dgram from "node:dgram";
import { parseArgs } from "node:util";
import * as stun from "./index.js";
import pkg from "../package.json" with { type: "json" };
const { version } = pkg;

const { values: options } = parseArgs({
  strict: false, // ignore unknown flags, like minimist did
  options: {
    port: { type: "string", short: "p" },
    help: { type: "boolean", short: "h" },
  },
});

if (options.help) {
  process.stdout.write(`
  Session Traversal Utilities for NAT (STUN) client and server.

  Usage:
    $ stun [-p <port>]

  Options:
    --port, -p      Specified a port on which the STUN server are bound
                    Default port is 3478 defined in RFC8489.
  `);

  process.exit(0);
}

/**
 * Check if argument is valid port.
 * @param {number} port
 * @returns {boolean}
 */
const isLegalPort = (port) => Number.isInteger(port) && port > 0 && port <= 0xffff;

const cliPort = Number(options.port);

const socket = dgram.createSocket("udp4");
const server = stun.createServer({ type: "udp4", socket });

const { STUN_BINDING_RESPONSE, STUN_EVENT_BINDING_REQUEST } = stun.constants;
const userAgent = `node/${process.version} stun/v${version}`;

server.on(STUN_EVENT_BINDING_REQUEST, (request, rinfo) => {
  const message = stun.createMessage(STUN_BINDING_RESPONSE, request.transactionId);

  message.addXorAddress(rinfo.address, rinfo.port);
  message.addSoftware(userAgent);

  server.send(message, rinfo.port, rinfo.address);
});

server.on("error", (error) => {
  process.stderr.write(error.message);

  if (error instanceof stun.StunError) {
    const { address, port } = error.sender;

    process.stderr.write(` received from ${address}:${port}`);
  }

  process.stderr.write("\n");
});

socket.bind(isLegalPort(cliPort) ? cliPort : 3478, () => {
  const { address, port } = socket.address();

  process.stdout.write(`stun server started at ${address}:${port}\n`);
});
