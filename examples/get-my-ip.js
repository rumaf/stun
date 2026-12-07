"use strict";

const stun = require("..");

(async () => {
  const response = await stun.request("stun.l.google.com:19302", { timeout: 250, retries: 2 });
  console.log("your ip:", response.getXorAddress().address);
})().catch(console.error);
