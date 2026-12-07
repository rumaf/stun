import { test } from "node:test";
import assert from "node:assert/strict";
import * as stun from "../src/index.js";

const skip = process.env.STUN_ONLINE ? false : "set STUN_ONLINE=1 to run";

const publicIp = /^\d{1,3}(\.\d{1,3}){3}$|:/;

test("UDP binding request to a public STUN server", { skip }, async () => {
  const res = await stun.request("stun.l.google.com:19302", { timeout: 500, retries: 3 });
  assert.match(res.getXorAddress().address, publicIp);
});

for (const url of ["stuns://stun.threema.ch:443", "stuns://stun.frozenmountain.com:443"]) {
  test(`stuns: binding request to ${url}`, { skip }, async () => {
    const res = await stun.request(url, { timeout: 5000 });
    assert.match(res.getXorAddress().address, publicIp);
  });
}
