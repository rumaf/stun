'use strict';

const { createMessageType, ntop } = require('lib/util');
const { classType, methods } = require('lib/constants');

test('createMessageType', () => {
  const BINDING_REQUEST = 0x0001;
  const BINDING_INDICATION = 0x0011;
  const BINDING_RESPONSE = 0x0101;
  const BINDING_ERROR_RESPONSE = 0x0111;

  // First 4 bits.
  expect(createMessageType(methods.BINDING, classType.REQUEST)).toBe(BINDING_REQUEST);
  expect(createMessageType(methods.BINDING, classType.INDICATION)).toBe(BINDING_INDICATION);
  expect(createMessageType(methods.BINDING, classType.RESPONSE)).toBe(BINDING_RESPONSE);
  expect(createMessageType(methods.BINDING, classType.ERROR)).toBe(BINDING_ERROR_RESPONSE);

  // Bits 4 - 6.
  expect(createMessageType(0b11111, classType.ERROR)).toBe(0b100111111);

  // Bits 7 - 11.
  expect(createMessageType(0x02ff, classType.ERROR)).toBe(0b101111111111);
});

test('ntop', () => {
  const v6 = (a) => Buffer.from(a.map((n) => [n >> 8, n & 0xff]).flat());

  expect(ntop(Buffer.from([127, 0, 0, 1]))).toBe('127.0.0.1');
  expect(ntop(v6([0x2001, 0xdb8, 0, 0, 0, 0, 0, 1]))).toBe('2001:db8::1');
  expect(ntop(v6([0, 0, 0, 0, 0, 0, 0, 1]))).toBe('::1');
  expect(ntop(v6([0, 0, 0, 0, 0, 0, 0, 0]))).toBe('::');
  expect(ntop(v6([1, 0, 0, 0, 0, 0, 0, 0]))).toBe('1::');
  expect(ntop(v6([1, 0, 2, 0, 0, 3, 0, 4]))).toBe('1:0:2::3:0:4');
  expect(ntop(v6([1, 0, 2, 3, 4, 5, 6, 7]))).toBe('1:0:2:3:4:5:6:7');
  expect(ntop(v6([0, 0, 0, 0, 0, 0xffff, 0x7f00, 1]))).toBe('::ffff:7f00:1');
  expect(() => ntop(Buffer.alloc(5))).toThrow(TypeError);
});
