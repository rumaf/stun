import { test, mock, before, after } from "node:test";
import assert from "node:assert/strict";
import dgram from "node:dgram";
import Emitter from "node:events";
import { request } from "../../src/net/request.js";
import StunResponse from "../../src/message/response.js";
import { createMessage } from "../../src/lib/create-message.js";
import { messageType, eventNames } from "../../src/lib/constants.js";
import StunServer from "../../src/net/dgram-server.js";
import { createServer } from "../../src/net/create-server.js";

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

  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(server.send.mock.callCount(), 1);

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

  t.mock.timers.tick(39499 - elapsed);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(outcome, "pending");

  t.mock.timers.tick(1);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(outcome, "timeout");
  assert.equal(server.send.mock.callCount(), 7);
});

test("a server error rejects the request", async () => {
  const fake = Object.assign(new Emitter(), { send: mock.fn() });
  const server = new StunServer(fake);

  const pending = request("127.0.0.1:9", { server, retries: 0 });
  await new Promise((resolve) => setImmediate(resolve));
  server.emit("error", new Error("boom"));

  await assert.rejects(pending, /boom/);
});

test("responses with another transaction id are ignored", async () => {
  const fake = Object.assign(new Emitter(), { send: mock.fn() });
  const server = new StunServer(fake);
  const message = createMessage(messageType.BINDING_REQUEST);

  const pending = request("127.0.0.1:9", { server, message, retries: 0 });
  await new Promise((resolve) => setImmediate(resolve));

  const stranger = createMessage(messageType.BINDING_RESPONSE);
  fake.emit("message", stranger.toBuffer(), { address: "127.0.0.1", port: 9 });

  const answer = createMessage(messageType.BINDING_RESPONSE, message.transactionId);
  fake.emit("message", answer.toBuffer(), { address: "127.0.0.1", port: 9 });

  const response = await pending;
  assert.deepEqual(response.transactionId, message.transactionId);
});

test("the default port is 3478 when the URL has none", async () => {
  const fake = Object.assign(new Emitter(), { send: mock.fn() });
  const server = new StunServer(fake);

  await assert.rejects(request("127.0.0.1", { server, retries: 0, timeout: 10 }), /timeout/);

  const [, port, address] = fake.send.mock.calls[0].arguments;
  assert.equal(port, 3478);
  assert.equal(address, "127.0.0.1");
});
