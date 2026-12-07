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

test("should work", (t, done) => {
  request(`stun://${url}`, (error, res) => {
    assert.equal(error, null);
    assert.ok(res instanceof StunResponse);

    done();
  });
});

test("should work as promise", async () => {
  const res = await request(`stun://${url}`);
  assert.ok(res instanceof StunResponse);
});

test("url normalization should work", (t, done) => {
  request(url, (error, res) => {
    assert.equal(error, null);
    assert.ok(res instanceof StunResponse);

    done();
  });
});

test("should use provided STUN server", (t, done) => {
  const socket = {
    on: mock.fn(),
    once: mock.fn(),
    removeListener: mock.fn(),
  };
  const server = new StunServer(socket);
  server.send = mock.fn();

  request(url, { server, retries: 0 }, () => {
    assert.equal(server.send.mock.callCount(), 1);
    done();
  });
});

test("should use provided message", (t, done) => {
  const server = createServer({ type: "udp4" });
  const request_ = createMessage(messageType.BINDING_REQUEST);

  const options = {
    server,
    retries: 0,
    message: request_,
  };

  request(url, options, (error, res) => {
    assert.equal(error, null);
    assert.deepEqual(res.transactionId, request_.transactionId);
    server.close();
    done();
  });
});
