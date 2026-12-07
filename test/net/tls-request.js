import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import tls from "node:tls";
import { request } from "../../src/net/request.js";
import decode from "../../src/message/decode.js";
import StunResponse from "../../src/message/response.js";
import { createMessage } from "../../src/lib/create-message.js";
import { messageType } from "../../src/lib/constants.js";

const OPENSSL_CONFIG = `[req]
distinguished_name = dn
x509_extensions = ext
prompt = no
[dn]
CN = localhost
[ext]
subjectAltName = DNS:localhost,IP:127.0.0.1
`;

function opensslAvailable() {
  try {
    execFileSync("openssl", ["version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

const skip = opensslAvailable() ? false : "the openssl CLI is not available";

let directory;
let key;
let cert;
let server;
let port;
let mode = "ok";

before(async () => {
  if (skip) return;

  directory = fs.mkdtempSync(path.join(os.tmpdir(), "stun-tls-"));
  const config = path.join(directory, "openssl.cnf");
  fs.writeFileSync(config, OPENSSL_CONFIG);
  const args = [
    "req",
    "-x509",
    "-newkey",
    "ec",
    "-pkeyopt",
    "ec_paramgen_curve:prime256v1",
    "-nodes",
    "-keyout",
    path.join(directory, "key.pem"),
    "-out",
    path.join(directory, "cert.pem"),
    "-days",
    "2",
    "-config",
    config,
  ];
  execFileSync("openssl", args, { stdio: "ignore" });
  key = fs.readFileSync(path.join(directory, "key.pem"));
  cert = fs.readFileSync(path.join(directory, "cert.pem"));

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

after(() => {
  server?.close();
  if (directory) fs.rmSync(directory, { recursive: true, force: true });
});

test("stuns: resolves over TLS", { skip }, async () => {
  mode = "ok";
  const res = await request(`stuns://localhost:${port}`, { ca: cert });

  assert.ok(res instanceof StunResponse);
  assert.deepEqual(res.getXorAddress(), { address: "203.0.113.7", family: "IPv4", port: 4242 });
});

test("stuns: rejects an untrusted certificate by default", { skip }, async () => {
  mode = "ok";
  await assert.rejects(request(`stuns://localhost:${port}`), /self.signed|unable to verify/i);
});

test("stuns: rejectUnauthorized false accepts it", { skip }, async () => {
  mode = "ok";
  const res = await request(`stuns://localhost:${port}`, { rejectUnauthorized: false });
  assert.ok(res instanceof StunResponse);
});

test("stuns: rejects a mismatched transaction id", { skip }, async () => {
  mode = "wrong-id";
  await assert.rejects(request(`stuns://localhost:${port}`, { ca: cert }), /transaction id/);
});

test("stuns: times out", { skip }, async () => {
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

test("stuns: reassembles a response split inside the header", { skip }, async () => {
  mode = "split-header";
  const res = await request(`stuns://localhost:${port}`, { ca: cert });
  assert.equal(res.getXorAddress().address, "203.0.113.7");
});

test("stuns: reassembles a response split between header and body", { skip }, async () => {
  mode = "split-body";
  const res = await request(`stuns://localhost:${port}`, { ca: cert });
  assert.equal(res.getXorAddress().port, 4242);
});
