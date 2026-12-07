'use strict';

const { test, mock } = require('node:test');
const assert = require('node:assert/strict');
const { request } = require('../../src/net/request');
const StunResponse = require('../../src/message/response');
const { createMessage } = require('../../src/lib/create-message');
const { messageType } = require('../../src/lib/constants');
const StunServer = require('../../src/net/dgram-server');
const { createServer } = require('../../src/net/create-server');

test('should work', (t, done) => {

  request('stun://stun.l.google.com:19302', (error, res) => {
    assert.equal(error, null);
    assert.ok(res instanceof StunResponse);

    done();
  });
});

test('should work as promise', async () => {
  const res = await request('stun://stun.l.google.com:19302');
  assert.ok(res instanceof StunResponse);
});

test('url normalization should work', (t, done) => {

  request('stun.l.google.com:19302', (error, res) => {
    assert.equal(error, null);
    assert.ok(res instanceof StunResponse);

    done();
  });
});

test('should use provided STUN server', (t, done) => {

  const socket = {
    on: mock.fn(),
    once: mock.fn(),
    removeListener: mock.fn(),
  };
  const server = new StunServer(socket);
  server.send = mock.fn();

  request('stun.l.google.com:19302', { server, retries: 0 }, () => {
    assert.equal(server.send.mock.callCount(), 1);
    done();
  });
});

test('should use provided message', (t, done) => {

  const server = createServer({ type: 'udp4' });
  const request_ = createMessage(messageType.BINDING_REQUEST);

  const options = {
    server,
    retries: 0,
    message: request_,
  };

  request('stun.l.google.com:19302', options, (error, res) => {
    assert.equal(error, null);
    assert.deepEqual(res.transactonId, request_.transactonId);
    server.close();
    done();
  });
});
