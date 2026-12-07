import { test } from "node:test";
import assert from "node:assert/strict";
import dgram from "node:dgram";
import { createServer } from "../../src/net/create-server.js";
import { createMessage } from "../../src/lib/create-message.js";
import { messageType, eventNames, errorCode } from "../../src/lib/constants.js";
import { StunResponseError } from "../../src/lib/errors.js";

function listen(server) {
  return new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
}

function once(emitter, name) {
  return new Promise((resolve) => emitter.once(name, (...args) => resolve(args)));
}

test("dispatches each STUN message class to its event", async () => {
  const socket = dgram.createSocket("udp4");
  const server = createServer({ type: "udp4", socket });
  await listen(server);
  const { port } = socket.address();
  const client = dgram.createSocket("udp4");

  const events = [
    [messageType.BINDING_REQUEST, eventNames.EVENT_BINDING_REQUEST],
    [messageType.BINDING_INDICATION, eventNames.EVENT_BINDING_INDICATION],
    [messageType.BINDING_RESPONSE, eventNames.EVENT_BINDING_RESPONSE],
  ];

  try {
    const sent = events.map(([type, eventName]) => {
      const message = createMessage(type);
      return { message, received: once(server, eventName) };
    });
    for (const { message } of sent) {
      client.send(message.toBuffer(), port, "127.0.0.1");
    }

    const results = await Promise.all(sent.map(({ received }) => received));
    results.forEach(([response, rinfo], index) => {
      assert.deepEqual(response.transactionId, sent[index].message.transactionId);
      assert.equal(rinfo.address, "127.0.0.1");
    });

    const failure = createMessage(messageType.BINDING_ERROR_RESPONSE);
    failure.addError(errorCode.BAD_REQUEST);
    const gotEvent = once(server, eventNames.EVENT_BINDING_ERROR_RESPONSE);
    const gotError = once(server, "error");
    client.send(failure.toBuffer(), port, "127.0.0.1");
    await gotEvent;
    const [error] = await gotError;
    assert.ok(error instanceof StunResponseError);
  } finally {
    client.close();
    server.close();
    socket.close();
  }
});

test("send() reports false for non-requests and after close", async () => {
  const socket = dgram.createSocket("udp4");
  const server = createServer({ type: "udp4", socket });
  await listen(server);

  assert.equal(server.send({}, 1, "127.0.0.1"), false);

  const sent = new Promise((resolve) => {
    assert.equal(
      server.send(createMessage(messageType.BINDING_REQUEST), 9, "127.0.0.1", resolve),
      true,
    );
  });
  await sent;

  server.close();
  server.close();
  assert.equal(server.send(createMessage(messageType.BINDING_REQUEST), 9, "127.0.0.1"), false);
  socket.close();
});

test("closing the server emits close once and detaches from the socket", async () => {
  const socket = dgram.createSocket("udp4");
  const server = createServer({ type: "udp4", socket });
  await listen(server);

  let closed = 0;
  server.on("close", () => closed++);
  server.close();
  server.close();

  assert.equal(closed, 1);
  assert.equal(socket.listenerCount("message"), 0);
  socket.close();
});

test("listen() accepts an address-less callback form", async () => {
  const server = createServer({ type: "udp4" });
  await new Promise((resolve) => server.listen(0, resolve));
  server.close();
});

test("createServer validates the type and supports udp6", () => {
  assert.throws(() => createServer({ type: "tcp" }), /Invalid server type/);
  assert.throws(() => createServer(), /Invalid server type/);

  const server = createServer({ type: "udp6" });
  server.close();
});

test("an owned socket forwards its errors to the server", async () => {
  const taken = dgram.createSocket("udp4");
  await new Promise((resolve) => taken.bind(0, "127.0.0.1", resolve));

  const server = createServer({ type: "udp4" });
  const failed = once(server, "error");
  server.listen(taken.address().port, "127.0.0.1");
  const [error] = await failed;

  assert.equal(error.code, "EADDRINUSE");
  server.close();
  taken.close();
});
