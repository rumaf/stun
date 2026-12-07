import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import tls from "node:tls";
import { request } from "../../src/net/request.js";
import decode from "../../src/message/decode.js";
import StunResponse from "../../src/message/response.js";
import { createMessage } from "../../src/lib/create-message.js";
import { messageType } from "../../src/lib/constants.js";

const key = fs.readFileSync(path.join(import.meta.dirname, "../fixtures/key.pem"));
const cert = fs.readFileSync(path.join(import.meta.dirname, "../fixtures/cert.pem"));

let server;
let port;
let mode = "ok";

before(async () => {
  server = tls.createServer({ key, cert }, (socket) => {
    socket.on("data", (data) => {
      if (mode === "silent") return;

      const req = decode(data);
      const res = createMessage(
        messageType.BINDING_RESPONSE,
        mode === "wrong-id" ? undefined : req.transactionId,
      );
      res.addXorAddress("203.0.113.7", 4242);
      const bytes = res.toBuffer();
      const split = { "split-header": 5, "split-body": 20 }[mode];
      if (split === undefined) {
        socket.write(bytes);
        return;
      }
      socket.write(bytes.subarray(0, split));
      setTimeout(() => socket.write(bytes.subarray(split)), 30);
    });
    socket.on("error", () => {});
  });
  await new Promise((resolve) => server.listen(0, resolve));
  port = server.address().port;
});

after(() => server.close());

test("stuns: resolves over TLS", async () => {
  mode = "ok";
  const res = await request(`stuns://localhost:${port}`, { ca: cert });

  assert.ok(res instanceof StunResponse);
  assert.deepEqual(res.getXorAddress(), { address: "203.0.113.7", family: "IPv4", port: 4242 });
});

test("stuns: rejects an untrusted certificate by default", async () => {
  mode = "ok";
  await assert.rejects(request(`stuns://localhost:${port}`), /self.signed|unable to verify/i);
});

test("stuns: rejectUnauthorized false accepts it", async () => {
  mode = "ok";
  const res = await request(`stuns://localhost:${port}`, { rejectUnauthorized: false });
  assert.ok(res instanceof StunResponse);
});

test("stuns: rejects a mismatched transaction id", async () => {
  mode = "wrong-id";
  await assert.rejects(request(`stuns://localhost:${port}`, { ca: cert }), /transaction id/);
});

test("stuns: times out", async () => {
  mode = "silent";
  await assert.rejects(request(`stuns://localhost:${port}`, { ca: cert, timeout: 200 }), /timeout/);
});

test("non-stun protocols are rejected", async () => {
  await assert.rejects(request("http://127.0.0.1:1"), /Invalid protocol/);
});

test("stuns: rejects IP literals (RFC 8489 section 8)", async () => {
  await assert.rejects(request("stuns://127.0.0.1:5349"), /host name/);
  await assert.rejects(request("stuns://[::1]:5349"), /host name/);
});

test("stuns: reassembles a response split inside the header", async () => {
  mode = "split-header";
  const res = await request(`stuns://localhost:${port}`, { ca: cert });
  assert.equal(res.getXorAddress().address, "203.0.113.7");
});

test("stuns: reassembles a response split between header and body", async () => {
  mode = "split-body";
  const res = await request(`stuns://localhost:${port}`, { ca: cert });
  assert.equal(res.getXorAddress().port, 4242);
});
