"use strict";

const { test, mock, before, after } = require("node:test");
const assert = require("node:assert/strict");
const dgram = require("node:dgram");
const { request } = require("../../src/net/request");
const StunResponse = require("../../src/message/response");
const { createMessage } = require("../../src/lib/create-message");
const { messageType, eventNames } = require("../../src/lib/constants");
const StunServer = require("../../src/net/dgram-server");
const { createServer } = require("../../src/net/create-server");

// Local STUN server so the tests need no internet.
let local;
let socket;
let url;

before(async () => {
  socket = dgram.createSocket("udp4");
  local = createServer({ type: "udp4", socket });
  local.on(eventNames.EVENT_BINDING_REQUEST, (req, rinfo) => {
    const res = createMessage(messageType.BINDING_RESPONSE, req.transactionId);
    res.addXorAddress(rinfo.address, rinfo.port);
    local.send(res, rinfo.port, rinfo.address);
  });
  await new Promise((resolve) => local.listen(0, "127.0.0.1", resolve));
  url = `127.0.0.1:${socket.address().port}`;
});

after(() => socket.close());

test("should work", async () => {
  const res = await request(`stun://${url}`);
  assert.ok(res instanceof StunResponse);
});

test("url normalization should work", async () => {
  const res = await request(url);
  assert.ok(res instanceof StunResponse);
});

test("should use provided STUN server", async () => {
  const socket = {
    on: mock.fn(),
    once: mock.fn(),
    removeListener: mock.fn(),
  };
  const server = new StunServer(socket);
  server.send = mock.fn();

  await assert.rejects(request(url, { server, retries: 0, timeout: 20 }), /timeout/);
  assert.equal(server.send.mock.callCount(), 1);
});

test("should use provided message", async () => {
  const server = createServer({ type: "udp4" });
  const request_ = createMessage(messageType.BINDING_REQUEST);

  try {
    const res = await request(url, { server, retries: 0, message: request_ });
    assert.deepEqual(res.transactionId, request_.transactionId);
  } finally {
    server.close();
  }
});
