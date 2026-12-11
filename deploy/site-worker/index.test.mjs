import assert from "node:assert/strict";
import { test } from "node:test";
import worker from "./index.mjs";

test("ComplyProof /go/* preserves customer_email, discount_code, utm_* and ?s= on Polar only with Referrer-Policy no-referrer", async () => {
  const res = await worker.fetch(
    new Request("https://complyproof.oriancy.com/go/team?customer_email=CISO@ACME.IO&discount_code=founding&s=yt_desc&utm_campaign=dora"),
    { ASSETS: { fetch: async () => new Response("ok") } }
  );
  assert.equal(res.status, 302);
  assert.equal(res.headers.get("Referrer-Policy"), "no-referrer");
  const loc = new URL(res.headers.get("Location"));
  assert.equal(loc.hostname, "buy.polar.sh");
  assert.equal(loc.searchParams.get("customer_email"), "ciso@acme.io");
  assert.equal(loc.searchParams.get("discount_code"), "FOUNDING");
  assert.equal(loc.searchParams.get("utm_source"), "yt_desc");
  assert.equal(loc.searchParams.get("utm_campaign"), "dora");

  // Non-Polar redirect must NOT leak customer_email or utm
  const gh = await worker.fetch(
    new Request("https://complyproof.oriancy.com/go/github?customer_email=ciso@acme.io&s=test"),
    { ASSETS: { fetch: async () => new Response("ok") } }
  );
  assert.equal(gh.status, 302);
  assert.equal(gh.headers.get("Location"), "https://github.com/oriancy/complyproof");
});
