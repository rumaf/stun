// Compile-time check of the published typings; run with `npm run test:types`.
import {
  request,
  createMessage,
  decode,
  constants,
  StunRequest,
  StunResponse,
  StunError,
} from "stun";

export async function typecheck(): Promise<void> {
  const res: StunResponse = await request("stun.l.google.com:19302", { timeout: 300, retries: 2 });
  const addr: { address: string; port: number } | undefined = res.getXorAddress();

  await request("stuns://example.org", { rejectUnauthorized: false, ca: "pem" });

  const msg: StunRequest = createMessage(constants.STUN_BINDING_REQUEST as number);
  msg.addUsername("u");
  msg.addMessageIntegritySha256("k");
  msg.addUserhash("u", "realm");
  msg.addPasswordAlgorithms([{ algorithm: 2 }]);

  const decoded: StunResponse = decode(msg.toBuffer());
  const userhash: Buffer | undefined = decoded.getUserhash();
  const algorithms: Array<{ algorithm: number; params: Buffer }> | undefined =
    decoded.getPasswordAlgorithms();
  const failure: StunError | undefined = undefined;

  void [addr, userhash, algorithms, failure];
}

// @ts-expect-error timeout must be a number
request("x", { timeout: "fast" });
// @ts-expect-error request() no longer takes a callback
request("x", {}, () => {});
