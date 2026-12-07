'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { messageType } = require('../../src/lib/constants');

test('rfc5766 message types', () => {
  // These constants taken from webrtc source code at
  // https://chromium.googlesource.com/external/webrtc/+/master/p2p/base/stun.h

  assert.deepEqual(messageType.ALLOCATE_REQUEST, 0x0003);
  assert.deepEqual(messageType.ALLOCATE_RESPONSE, 0x0103);
  assert.deepEqual(messageType.ALLOCATE_ERROR_RESPONSE, 0x0113);
  assert.deepEqual(messageType.REFRESH_REQUEST, 0x0004);
  assert.deepEqual(messageType.REFRESH_RESPONSE, 0x0104);
  assert.deepEqual(messageType.REFRESH_ERROR_RESPONSE, 0x0114);
  assert.deepEqual(messageType.SEND_INDICATION, 0x0016);
  assert.deepEqual(messageType.DATA_INDICATION, 0x0017);
  assert.deepEqual(messageType.CREATE_PERMISSION_REQUEST, 0x0008);
  assert.deepEqual(messageType.CREATE_PERMISSION_RESPONSE, 0x0108);
  assert.deepEqual(messageType.CREATE_PERMISSION_ERROR_RESPONSE, 0x0118);
  assert.deepEqual(messageType.CHANNEL_BIND_REQUEST, 0x0009);
  assert.deepEqual(messageType.CHANNEL_BIND_RESPONSE, 0x0109);
  assert.deepEqual(messageType.CHANNEL_BIND_ERROR_RESPONSE, 0x0119);
});
