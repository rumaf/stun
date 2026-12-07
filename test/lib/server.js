"use strict";

const { test, mock } = require("node:test");
const assert = require("node:assert/strict");
const { isDeepStrictEqual } = require("node:util");
const Emitter = require("node:events");
const Server = require("../../src/net/dgram-server");
const { StunMessageError, StunResponseError } = require("../../src/lib/errors");
const { messageType } = require("../../src/lib/constants");
const { createMessage } = require("../../src/lib/create-message");

/**
 * Create fake udp socket.
 * @returns {Object}
 */
function socket() {
  return {
    on() {},
    once() {},
  };
}

test("do not throw exception on invalid message", () => {
  const server = new Server(socket());
  const message = Buffer.from([2, 0xff]);

  server.emit = mock.fn();

  server.process(message, {});

  assert.deepEqual(server.emit.mock.calls.at(-1).arguments, [
    "error",
    new StunMessageError(message, {}),
  ]);
});

test("emit StunResponseError for an error messages", () => {
  const server = new Server(socket());
  server.emit = mock.fn();

  const message = createMessage();

  message.setType(messageType.BINDING_ERROR_RESPONSE);
  message.addError(300, "hello world");

  server.process(message.toBuffer(), {});

  const [event, error] = server.emit.mock.calls.at(-1).arguments;
  assert.equal(event, "error");
  assert.ok(error instanceof StunResponseError);
  assert.equal(error.message, new StunResponseError(message, {}).message);
});

test("should listen", () => {
  const sock = socket();
  sock.bind = mock.fn();

  const server = new Server(sock);
  server.once = mock.fn();

  server.listen(123);
  assert.ok(sock.bind.mock.calls.some((c) => isDeepStrictEqual(c.arguments, [123, undefined])));

  server.listen(123, "localhost");
  assert.ok(sock.bind.mock.calls.some((c) => isDeepStrictEqual(c.arguments, [123, "localhost"])));

  const callback = mock.fn();
  server.listen(123, "localhost", callback);
  assert.ok(sock.bind.mock.calls.some((c) => isDeepStrictEqual(c.arguments, [123, "localhost"])));
  assert.deepEqual(server.once.mock.calls.at(-1).arguments, ["listening", callback]);
});

test("should call callbacks for `listening`", () => {
  const sock = socket();
  sock.bind = mock.fn();

  const server = new Server(sock);

  const callback = mock.fn();
  server.listen(123, "localhost", callback);

  server.emit("listening");
  assert.equal(callback.mock.callCount(), 1);
});

test("should emit `listening` event", () => {
  const sock = new Emitter();
  const server = new Server(sock);
  server.emit = mock.fn();

  sock.emit("listening");
  assert.ok(server.emit.mock.calls.some((c) => isDeepStrictEqual(c.arguments, ["listening"])));

  sock.emit("listening");
  assert.equal(server.emit.mock.callCount(), 1);
});

test("server drops datagrams without the magic cookie", () => {
  const sock = new Emitter();
  const server = new Server(sock);
  server.process = mock.fn();

  const withCookie = createMessage(messageType.BINDING_REQUEST).toBuffer();
  const legacy = Buffer.from(withCookie);
  legacy.writeUInt32BE(0, 4);

  sock.emit("message", legacy, {});
  sock.emit("message", Buffer.alloc(3), {});
  sock.emit("message", Buffer.from("not stun at all, just noise!!"), {});
  assert.equal(server.process.mock.callCount(), 0);

  sock.emit("message", withCookie, {});
  assert.equal(server.process.mock.callCount(), 1);
});
