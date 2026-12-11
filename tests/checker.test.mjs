import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SITE_DIR = path.join(ROOT, "site");

function loadCheckerModule() {
  const code = fs.readFileSync(path.join(SITE_DIR, "checker-ui.js"), "utf8");
  const sandbox = { module: { exports: {} }, exports: {}, window: {} };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(code, sandbox);
  return { code, api: sandbox.module.exports };
}

test("site/checker.html meets CSP, SEO, JSON-LD, matte v5.0 & link-magnet requirements", () => {
  const html = fs.readFileSync(path.join(SITE_DIR, "checker.html"), "utf8");
  const sitemap = fs.readFileSync(path.join(SITE_DIR, "sitemap.xml"), "utf8");
  const llms = fs.readFileSync(path.join(SITE_DIR, "llms.txt"), "utf8");
  const indexHtml = fs.readFileSync(path.join(SITE_DIR, "index.html"), "utf8");

  const canonical = "https://complyproof.oriancy.com/checker.html";
  assert.ok(html.includes(`<link rel="canonical" href="${canonical}" />`), "exact canonical required");
  assert.ok(html.includes('href="/favicon.ico"'), "favicon.ico required");
  assert.ok(html.includes("https://complyproof.oriancy.com/og.png"), "og.png required");
  assert.ok(html.includes('<script defer src="/checker-ui.js"></script>'), "external /checker-ui.js required");

  // Strict CSP: 0 inline executable scripts & 0 inline event handlers
  const scriptTags = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  for (const [, attrs, body] of scriptTags) {
    const isJsonLd = /type=["']application\/ld\+json["']/i.test(attrs);
    const hasSrc = /\bsrc=/i.test(attrs);
    assert.ok(isJsonLd || (hasSrc && body.trim() === ""), `Inline JS forbidden under strict CSP: ${attrs}`);
  }
  assert.ok(!/\bon(?:click|change|input|submit|load)\s*=/i.test(html), "0 inline event handlers allowed");

  // Zero neon glow (strict matte v5.0)
  assert.ok(!/radial-gradient|feGaussianBlur|drop-shadow\s*\(\s*0\s+0|text-shadow\s*:\s*0\s+0|box-shadow\s*:\s*(?:inset\s+)?0\s+0/i.test(html), "0 neon glow allowed");

  // Presets, CLI, Action, CTAs
  assert.ok(html.includes('data-checker-preset="noncompliant-node-ci"'));
  assert.ok(html.includes('data-checker-preset="noncompliant-docker-deps"'));
  assert.ok(html.includes('data-checker-preset="ready-cra-soc2"'));
  assert.ok(html.includes("npx complyproof@1.1.1"));
  assert.ok(html.includes("uses: oriancy/complyproof@v1"));
  assert.ok(html.includes('href="/go/pro"'));
  assert.ok(html.includes('href="/go/agency"'));
  assert.ok(html.toLowerCase().includes("not legal advice"));

  // JSON-LD WebApplication + FAQPage
  const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(ldMatch, "JSON-LD required");
  const ld = JSON.parse(ldMatch[1]);
  assert.equal(ld["@context"], "https://schema.org");
  assert.ok(Array.isArray(ld["@graph"]));
  const types = new Set(ld["@graph"].map((n) => n["@type"]));
  assert.ok(types.has("WebApplication"), "WebApplication JSON-LD required");
  assert.ok(types.has("FAQPage"), "FAQPage JSON-LD required");

  // Discovery links
  assert.ok(sitemap.includes(`<loc>${canonical}</loc>`), "sitemap.xml must include /checker.html");
  assert.ok(llms.includes(canonical), "llms.txt must include /checker.html");
  assert.ok(indexHtml.includes('href="/checker.html"'), "index.html must link to /checker.html");
});

test("site/checker-ui.js scores all 3 presets and 10 compliance controls deterministically", () => {
  const { code, api } = loadCheckerModule();
  assert.ok(!code.includes("innerHTML"), "checker-ui.js must not use innerHTML");

  // Preset 1: non-compliant package.json + workflow
  const r1 = api.analyzeManifest(api.PRESETS["noncompliant-node-ci"].content);
  assert.equal(r1.totalChecks, 10);
  assert.equal(r1.badge, "GAP_CRITICAL");
  assert.equal(r1.score, 0);
  assert.equal(r1.failedCount, 10);

  // Preset 2: non-compliant Dockerfile + deps
  const r2 = api.analyzeManifest(api.PRESETS["noncompliant-docker-deps"].content);
  assert.equal(r2.totalChecks, 10);
  assert.equal(r2.badge, "GAP_CRITICAL");
  assert.equal(r2.score, 0);

  // Preset 3: CRA/SOC2-ready manifest
  const r3 = api.analyzeManifest(api.PRESETS["ready-cra-soc2"].content);
  assert.equal(r3.totalChecks, 10);
  assert.equal(r3.badge, "AUDIT_READY");
  assert.equal(r3.score, 100);
  assert.equal(r3.failedCount, 0);

  // Verify every check maps to SOC2 CC8.1, EU CRA Art. 13, and NIS2 Art. 21
  for (const chk of r3.checks) {
    assert.ok(chk.frameworks.includes("SOC2 CC8.1"), `${chk.id} missing SOC2 CC8.1`);
    assert.ok(chk.frameworks.includes("EU CRA Art. 13"), `${chk.id} missing EU CRA Art. 13`);
    assert.ok(chk.frameworks.includes("NIS2 Art. 21"), `${chk.id} missing NIS2 Art. 21`);
  }

  // Partial readiness case (5-7 checks passing)
  const partialInput = JSON.stringify({
    name: "partial-app",
    license: "MIT",
    engines: { node: "20.18.1" },
    dependencies: { express: "4.21.2" },
  }) + "\n# SECURITY.md\n# run: osv-scanner --lockfile=package-lock.json\n";
  const rPartial = api.analyzeManifest(partialInput);
  assert.equal(rPartial.badge, "PARTIAL");
  assert.ok(rPartial.score >= 50 && rPartial.score < 85, `Expected PARTIAL score, got ${rPartial.score}`);
});

test("ComplyProof autoFixManifest hardens both vulnerable presets from 0/100 to 100/100 and exports strict SARIF 2.1.0", () => {
  const { api } = loadCheckerModule();
  assert.equal(typeof api.autoFixManifest, "function");
  assert.equal(typeof api.buildSarif210, "function");

  for (const key of ["noncompliant-node-ci", "noncompliant-docker-deps"]) {
    const raw = api.PRESETS[key].content;
    const before = api.analyzeManifest(raw);
    assert.equal(before.score, 0, `${key} must start at 0/100`);

    const fix = api.autoFixManifest(raw);
    assert.equal(fix.changed, true, `${key} must change on auto-fix`);
    assert.ok(fix.changes.length >= 5, `Expected >= 5 changes for ${key}, got ${fix.changes.length}`);
    assert.ok(fix.diffLines.some((d) => d.type === "added"));

    const after = api.analyzeManifest(fix.fixed);
    const failedIds = after.checks.filter((c) => !c.passed).map((c) => c.id);
    assert.equal(after.failedCount, 0, `Expected 0 gaps after autoFix on ${key}, remaining: ${failedIds.join(", ")}`);
    assert.equal(after.score, 100, `Expected 100/100 after autoFix on ${key}, got ${after.score}`);
    assert.equal(after.badge, "AUDIT_READY");

    const sarif = api.buildSarif210(before, api.PRESETS[key].filename);
    assert.equal(sarif.version, "2.1.0");
    assert.equal(sarif.$schema, "https://json.schemastore.org/sarif-2.1.0.json");
    assert.equal(sarif.runs[0].tool.driver.name, "ComplyProof");
    assert.equal(sarif.runs[0].results.length, before.failedCount);
  }

  const html = fs.readFileSync(path.join(SITE_DIR, "checker.html"), "utf8");
  for (const token of [
    'id="checker-preview-diff"',
    'id="checker-apply-fix"',
    'id="checker-copy-fixed"',
    'id="checker-download-sarif"',
    'id="checker-download-json"',
    'id="checker-print-report"',
    'href="/go/quartet"',
  ]) {
    assert.ok(html.includes(token), `ComplyProof checker.html missing ${token}`);
  }
});
