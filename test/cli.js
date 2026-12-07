"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const dgram = require("node:dgram");
const { spawn } = require("node:child_process");
const { request } = require("../src/net/request");

function freePort() {
  return new Promise((resolve) => {
    const socket = dgram.createSocket("udp4");
    socket.bind(0, () => {
      const { port } = socket.address();
      socket.close(() => resolve(port));
    });
  });
}

test("cli server answers a binding request", async () => {
  const port = await freePort();
  const child = spawn(process.execPath, ["src/cli.js", "-p", String(port)]);

  try {
    await new Promise((resolve, reject) => {
      child.once("error", reject);
      child.stdout.once("data", resolve);
    });

    const res = await request(`stun://127.0.0.1:${port}`, { retries: 1, timeout: 500 });
    assert.equal(res.getXorAddress().address, "127.0.0.1");
  } finally {
    child.kill();
  }
});
