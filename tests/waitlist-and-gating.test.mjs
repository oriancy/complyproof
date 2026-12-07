import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

test("ComplyProof scanner enforces PREVIEW_LINE_LIMIT = 3 on Pro exports while preserving PR badge copy", () => {
  const js = fs.readFileSync(path.join(ROOT, "site", "app.js"), "utf8");
  assert.ok(js.includes("const PREVIEW_LINE_LIMIT = 3"), "PREVIEW_LINE_LIMIT = 3 defined");
  assert.ok(js.includes("slicePreviewLines("), "slicePreviewLines helper used");
  assert.ok(js.includes("pro-export-gate"), "pro-export-gate present");
  assert.ok(!js.includes('truncateLines(aiBomFile ? aiBomFile.content : "{}", 30'), "old 30-line AI-BOM leak removed");
  assert.ok(!js.includes('truncateLines(dossierFile ? dossierFile.content : "", 26'), "old 26-line dossier leak removed");
  assert.ok(js.includes("cp-copy-pr-badge"), "Copy README Badge & PR Security Summary intact");
  assert.ok(js.includes("OriancyUnlockProviders.complyproof"), "dynamic local checklist provider registered");
});

test("waitlist.js v2 unlocks complyproof-dora-nis2-readiness-checklist-2026.md via Blob & prefills Polar customer_email", () => {
  const code = fs.readFileSync(path.join(ROOT, "site", "waitlist.js"), "utf8");
  assert.ok(!code.includes("innerHTML"), "waitlist.js must not use innerHTML");
  const sandbox = {
    window: { location: { origin: "https://complyproof.oriancy.com" } },
    URL,
    Blob,
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(code, sandbox);

  const api = sandbox.OriancyWaitlist;
  const pack = api.resolvePack({ dataset: { product: "complyproof", source: "complyproof-home" } });
  assert.equal(pack.filename, "complyproof-dora-nis2-readiness-checklist-2026.md");
  const polarUrl = api.buildPolarPrefillUrl(pack.polarUrl, "dpo@acme.eu", "complyproof", "complyproof-home");
  assert.ok(polarUrl.startsWith("https://buy.polar.sh/polar_cl_kaCzarfNUC0jcV74WCv0HUxutN3KXU90pgFLd2Qun1S"));
  assert.ok(polarUrl.includes("customer_email=dpo%40acme.eu"));
  const payload = api.buildChecklistPayload(pack, "dpo@acme.eu");
  assert.ok(payload.content.includes("CycloneDX 1.5") && payload.content.includes("DORA"));
});
