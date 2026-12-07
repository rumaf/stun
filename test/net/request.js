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
  const fakeSocket = {
    on: mock.fn(),
    once: mock.fn(),
    removeListener: mock.fn(),
  };
  const server = new StunServer(fakeSocket);
  server.send = mock.fn();

  await assert.rejects(request(url, { server, retries: 0, timeout: 20 }), /timeout/);
  assert.equal(server.send.mock.callCount(), 1);
});

test("should use provided message", async () => {
  const server = createServer({ type: "udp4" });
  const message = createMessage(messageType.BINDING_REQUEST);

  try {
    const res = await request(url, { server, retries: 0, message: message });
    assert.deepEqual(res.transactionId, message.transactionId);
  } finally {
    server.close();
  }
});

test("retransmission schedule follows RFC 8489 section 6.2.1", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });

  const fakeSocket = { on: mock.fn(), once: mock.fn(), removeListener: mock.fn() };
  const server = new StunServer(fakeSocket);
  server.send = mock.fn();

  let outcome = "pending";
  request("127.0.0.1:9", { server }).catch((error) => {
    outcome = error.message;
  });

  // first transmission happens on the next tick
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(server.send.mock.callCount(), 1);

  // 7 transmissions in total: t = 0, 500, 1500, 3500, 7500, 15500, 31500
  let elapsed = 0;
  for (const [at, sent] of [
    [500, 2],
    [1500, 3],
    [3500, 4],
    [7500, 5],
    [15500, 6],
    [31500, 7],
  ]) {
    t.mock.timers.tick(at - elapsed);
    elapsed = at;
    assert.equal(server.send.mock.callCount(), sent, `sends at ${at}ms`);
  }

  // final wait is Rm * RTO = 8000ms, so the transaction fails at 39500ms
  t.mock.timers.tick(39499 - elapsed);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(outcome, "pending");

  t.mock.timers.tick(1);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(outcome, "timeout");
  assert.equal(server.send.mock.callCount(), 7);
});
