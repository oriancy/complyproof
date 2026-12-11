import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const core = require("../dist/core.cjs");

const baseQuestionnaire = {
  projectName: "Test AI Stack",
  sector: "general-saas",
  userFacingChatbot: false,
  generatesSyntheticContent: false,
  annexIIIUseCase: "none",
  prohibitedPractice: "none",
  role: "deployer",
  annualTurnoverEur: 2_000_000,
  isSmeOrStartup: true,
  servesEuFinancialEntities: false,
};

test("1. package.json parser detects AI SDKs with 0 false positives on standard web deps", () => {
  const cleanPkg = JSON.stringify({
    name: "plain-web-app",
    dependencies: {
      react: "^19.0.0",
      express: "^4.21.0",
      lodash: "^4.17.21",
      pg: "^8.13.0",
      zod: "^3.24.0",
    },
  });
  const cleanRes = core.parsePackageJson(cleanPkg, "package.json");
  assert.equal(cleanRes.components.length, 0);
  assert.equal(cleanRes.summary.totalEntriesInspected, 5);
  assert.equal(cleanRes.summary.nonAiEntriesFiltered, 5);
  assert.equal(cleanRes.summary.parseWarnings.length, 0);

  const aiPkg = JSON.stringify({
    name: "ai-app",
    dependencies: {
      openai: "^4.77.0",
      "@anthropic-ai/sdk": "^0.39.0",
      "@google/genai": "^0.8.0",
      langchain: "latest",
      "@modelcontextprotocol/sdk": "^1.4.0",
      react: "^19.0.0",
    },
  });
  const aiRes = core.parsePackageJson(aiPkg, "package.json");
  assert.equal(aiRes.components.length, 5);
  assert.equal(aiRes.summary.nonAiEntriesFiltered, 1);
  assert.ok(aiRes.components.some((c) => c.rawPackage === "openai" && c.vendor === "OpenAI, Inc."));
  assert.ok(aiRes.components.some((c) => c.rawPackage === "@anthropic-ai/sdk" && c.vendor === "Anthropic PBC"));
  assert.ok(aiRes.components.some((c) => c.rawPackage === "@google/genai"));
  assert.ok(aiRes.components.some((c) => c.rawPackage === "@modelcontextprotocol/sdk" && c.category === "mcp-server"));
  assert.ok(aiRes.alerts.some((a) => a.includes("langchain") && a.includes("latest")));
});

test("2. requirements.txt parser handles comments, extras, markers, and filters non-AI packages", () => {
  const req = [
    "# web stack",
    "-r base.txt",
    "fastapi==0.115.0",
    "requests>=2.32.0",
    "pytest==8.3.4",
    "openai>=1.60.0 ; python_version >= '3.10'",
    "llama-index[readers]==0.12.5",
    "transformers",
    "vllm==0.6.6",
    "qdrant-client>=1.12.0",
  ].join("\n");
  const res = core.parseRequirementsTxt(req, "requirements.txt");
  assert.equal(res.summary.totalEntriesInspected, 8);
  assert.equal(res.components.length, 5);
  assert.equal(res.summary.nonAiEntriesFiltered, 3);
  assert.ok(res.components.some((c) => c.rawPackage === "vllm" && c.category === "local-inference"));
  assert.ok(res.components.some((c) => c.rawPackage === "qdrant-client" && c.category === "vector-database"));
  assert.ok(res.alerts.some((a) => a.includes("transformers")));
});

test("3. pyproject.toml parser supports PEP 621 arrays and Poetry dependencies cleanly", () => {
  const toml = `
[project]
name = "rag-engine"
dependencies = [
  "fastapi>=0.115",
  "mistralai==1.2.5",
  "crewai>=0.86.0",
  "pgvector==0.3.6",
]

[tool.poetry.dependencies]
python = "^3.12"
uvicorn = "^0.32"
ollama = "^0.4.5"
mcp = { version = "^1.2.0" }
`;
  const res = core.parsePyprojectToml(toml, "pyproject.toml");
  assert.equal(res.components.length, 5);
  assert.equal(res.summary.nonAiEntriesFiltered, 2);
  assert.ok(res.components.some((c) => c.rawPackage === "mistralai" && c.dataTransferProfile === "EU/Self-Hosted"));
  assert.ok(res.components.some((c) => c.rawPackage === "ollama" && c.dataTransferProfile === "Local/Zero-Egress"));
  assert.ok(res.components.some((c) => c.rawPackage === "mcp" && c.category === "mcp-server"));
  assert.ok(res.components.some((c) => c.rawPackage === "crewai" && c.category === "agent-orchestration"));
});

test("4. mcp.json parser detects external HTTP/SSE endpoints, unpinned npx -y, and hardcoded secrets", () => {
  const mcp = `{
    // comment allowed
    "mcpServers": {
      "unsafe-http": {
        "url": "http://mcp.untrusted.example/sse"
      },
      "unpinned-db": {
        "command": "npx",
        "args": ["-y", "@modelcontextprotocol/server-postgres"],
        "env": {
          "DATABASE_API_TOKEN": "sk-live-supersecret1234567890"
        }
      },
      "pinned-local": {
        "command": "npx",
        "args": ["-y", "@modelcontextprotocol/server-memory@0.6.2"]
      }
    },
  }`;
  const res = core.parseMcpJson(mcp, "mcp.json");
  assert.equal(res.components.length, 3);
  const unsafe = res.components.find((c) => c.name.includes("unsafe-http"));
  assert.equal(unsafe.doraCriticality, "Critical");
  assert.ok(unsafe.securityFlags.some((f) => f.includes("Unencrypted remote HTTP")));
  const unpinned = res.components.find((c) => c.name.includes("unpinned-db"));
  assert.ok(unpinned.securityFlags.some((f) => f.includes("Unpinned `npx -y`")));
  assert.ok(unpinned.securityFlags.some((f) => f.includes("Hardcoded credential")));
  const pinned = res.components.find((c) => c.name.includes("pinned-local"));
  assert.equal(pinned.securityFlags.length, 0);
});

test("5. docker-compose.yml parser detects AI containers, env keys, public ports, and docker.sock while filtering non-AI services", () => {
  const compose = `
services:
  nginx:
    image: nginx:1.27-alpine
    ports:
      - "80:80"
  redis:
    image: redis:7-alpine
  ollama:
    image: ollama/ollama:latest
    ports:
      - "11434:11434"
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
  gateway:
    image: ghcr.io/berriai/litellm:v1.55.0
    environment:
      - OPENAI_API_KEY=\${OPENAI_API_KEY}
      - ANTHROPIC_API_KEY=sk-ant-hardcodedsecretvalue123
`;
  const res = core.parseDockerCompose(compose, "docker-compose.yml");
  assert.equal(res.summary.totalEntriesInspected, 4);
  assert.equal(res.summary.nonAiEntriesFiltered, 2); // nginx + redis
  assert.equal(res.components.length, 4); // ollama + litellm + 2 env providers
  const ollama = res.components.find((c) => c.rawPackage === "ollama/ollama:latest");
  assert.ok(ollama.securityFlags.some((f) => f.includes("docker.sock")));
  assert.ok(ollama.securityFlags.some((f) => f.includes("Publicly exposed port")));
  assert.ok(ollama.securityFlags.some((f) => f.includes(":latest")));
  assert.ok(res.alerts.some((a) => a.includes("ANTHROPIC_API_KEY")));
});

test("6. EU AI Act decision tree post-Digital Omnibus (2026/1744) classifies all 4 tiers accurately", () => {
  const emptyScan = core.scanFiles([]);

  // Minimal Risk
  const minimal = core.classifyEuAiAct(baseQuestionnaire, emptyScan);
  assert.equal(minimal.riskTier, "Minimal Risk");
  assert.equal(minimal.article50Applicable, false);

  // Transparency Art. 50 Active
  const art50 = core.classifyEuAiAct(
    { ...baseQuestionnaire, userFacingChatbot: true, generatesSyntheticContent: true },
    emptyScan,
  );
  assert.equal(art50.riskTier, "Transparency (Art. 50 — Active)");
  assert.equal(art50.article50Applicable, true);
  assert.ok(art50.activeObligationsNow.some((o) => o.includes("2026-12-02")));

  // High-Risk Annex III (deferred to 2027-12-02 by Omnibus 2026/1744)
  const highRisk = core.classifyEuAiAct(
    { ...baseQuestionnaire, annexIIIUseCase: "employment-hr", role: "provider" },
    emptyScan,
  );
  assert.equal(highRisk.riskTier, "High-Risk (Annex III)");
  assert.ok(highRisk.deferredObligations.some((o) => o.includes("2027-12-02")));
  assert.ok(highRisk.deferredObligations.some((o) => o.includes("Provider Conformity Assessment")));

  // Prohibited Art. 5
  const prohibited = core.classifyEuAiAct(
    { ...baseQuestionnaire, prohibitedPractice: "social-scoring" },
    emptyScan,
  );
  assert.equal(prohibited.riskTier, "Prohibited (Art. 5)");
  assert.ok(prohibited.activeObligationsNow[0].includes("Art. 5 Prohibited Practice"));
});

test("7. Art. 99(6) SME/Startup fine cap calculator applies MIN for SMEs and MAX for Enterprises", () => {
  // SME €2M turnover on Art. 50 (3% or €15M) -> min(15M, 60k) = €60,000
  const smeArt50 = core.calculateArticle99Fine("Transparency (Art. 50 — Active)", 2_000_000, true);
  assert.equal(smeArt50.applicableCapEur, 60_000);
  assert.equal(smeArt50.standardEnterpriseCapEur, 15_000_000);
  assert.equal(smeArt50.smeSavingsEur, 14_940_000);
  assert.equal(smeArt50.ruleApplied, "Art. 99(6) SME/Startup Protective Minimum");

  // Enterprise €2M turnover on Art. 50 -> max(15M, 60k) = €15,000,000
  const entSmall = core.calculateArticle99Fine("Transparency (Art. 50 — Active)", 2_000_000, false);
  assert.equal(entSmall.applicableCapEur, 15_000_000);
  assert.equal(entSmall.smeSavingsEur, 0);

  // Large Enterprise €1B turnover on Prohibited Art. 5 (7% or €35M) -> max(35M, 70M) = €70,000,000
  const entHuge = core.calculateArticle99Fine("Prohibited (Art. 5)", 1_000_000_000, false);
  assert.equal(entHuge.applicableCapEur, 70_000_000);

  // SME €1M turnover on Prohibited Art. 5 -> min(35M, 70k) = €70,000
  const smeProh = core.calculateArticle99Fine("Prohibited (Art. 5)", 1_000_000, true);
  assert.equal(smeProh.applicableCapEur, 70_000);

  // Edge case: 0 or negative turnover
  const zeroSme = core.calculateArticle99Fine("High-Risk (Annex III)", -500, true);
  assert.equal(zeroSme.applicableCapEur, 0);
  assert.equal(zeroSme.turnoverPercentEur, 0);
});

test("8. CSV formula injection sanitizer neutralizes =, +, -, @, TAB, CR, and leading whitespace payloads", () => {
  assert.equal(core.sanitizeCsvCell("=CMD|' /C calc'!A0"), `"'=CMD|' /C calc'!A0"`);
  assert.equal(core.sanitizeCsvCell("+1+1"), `"'+1+1"`);
  assert.equal(core.sanitizeCsvCell("-2+3"), `"'-2+3"`);
  assert.equal(core.sanitizeCsvCell("@SUM(A1:A5)"), `"'@SUM(A1:A5)"`);
  assert.equal(core.sanitizeCsvCell("\t=1+1"), `"'\t=1+1"`);
  assert.equal(core.sanitizeCsvCell("\r=1+1"), `"'\r=1+1"`);
  assert.equal(core.sanitizeCsvCell("   =HYPERLINK(\"http://evil\")"), `"'   =HYPERLINK(""http://evil"")"`);
  assert.equal(core.sanitizeCsvCell('normal, "quoted" text'), `"""normal, ""quoted"" text"""`.replace('"""normal', '"normal').replace('text"""', 'text"'));
  assert.equal(core.sanitizeCsvCell("OpenAI, Inc."), `"OpenAI, Inc."`);
});

test("9. FIPS 180-4 SHA-256 matches Node crypto and Pro Auditor Pack MANIFEST.sha256 verifies & detects tampering", () => {
  for (const sample of ["", "abc", "ComplyProof EU AI Act Omnibus 2026/1744 — €60,000"]) {
    const expected = crypto.createHash("sha256").update(sample, "utf8").digest("hex");
    assert.equal(core.sha256Hex(sample), expected);
  }

  const scan = core.scanFiles([
    {
      filename: "package.json",
      content: JSON.stringify({ dependencies: { openai: "^4.77.0", "@anthropic-ai/sdk": "^0.39.0" } }),
    },
  ]);
  const report = core.evaluateCompliance(
    scan,
    { ...baseQuestionnaire, userFacingChatbot: true, servesEuFinancialEntities: true },
    "2026-12-06T18:00:00.000Z",
  );
  assert.equal(report.telemetryBytesSent, 0);
  assert.ok(report.doraRegister.length >= 2);
  assert.ok(report.soc2Crosswalk.some((c) => c.soc2Control === "CC8.1"));
  assert.ok(report.soc2Crosswalk.some((c) => c.soc2Control === "CC9.2"));

  const pack = core.generateProAuditorPack(report, { clientName: "Acme Bank EU" });
  assert.equal(pack.files.length, 8);
  const bomFile = pack.files.find((f) => f.path === "01-ai-bom-cyclonedx.json");
  const bomJson = JSON.parse(bomFile.content);
  assert.equal(bomJson.bomFormat, "CycloneDX");
  assert.equal(bomJson.specVersion, "1.5");
  assert.equal(bomJson.components.length, 2);

  const fileMap = Object.fromEntries(pack.files.map((f) => [f.path, f.content]));
  const okCheck = core.verifyManifest(pack.manifestContent, fileMap);
  assert.equal(okCheck.valid, true);
  assert.equal(okCheck.checked, 8);
  assert.equal(okCheck.mismatches.length, 0);

  // Tamper test
  fileMap["01-ai-bom-cyclonedx.json"] += "\n// tampered";
  const badCheck = core.verifyManifest(pack.manifestContent, fileMap);
  assert.equal(badCheck.valid, false);
  assert.equal(badCheck.mismatches.length, 1);
});

test("10. Polar.sh client-side license validation & 14-day offline grace (mocked fetch)", async () => {
  // Invalid prefix rejected locally without network call
  let calls = 0;
  const badFmt = await core.validatePolarLicenseKey("WRONG-123456", {
    fetchFn: async () => {
      calls++;
      return { ok: true, status: 200, json: async () => ({ status: "granted" }) };
    },
  });
  assert.equal(badFmt.valid, false);
  assert.equal(calls, 0);

  // Valid key returns true and sends exact org ID
  let sentBody = null;
  let sentUrl = "";
  const okRes = await core.validatePolarLicenseKey("CMPF-ABCD-1234-EFGH", {
    fetchFn: async (url, init) => {
      sentUrl = url;
      sentBody = JSON.parse(init.body);
      return {
        ok: true,
        status: 200,
        json: async () => ({ status: "granted", expires_at: null }),
      };
    },
  });
  assert.equal(okRes.valid, true);
  assert.equal(sentUrl, "https://api.polar.sh/v1/customer-portal/license-keys/validate");
  assert.equal(sentBody.organization_id, "72a6eaf3-66b1-4f2a-aa01-a299d40b95db");

  // DevSecOps Quartet ORIQ-* universal key accepted and validated
  assert.equal(core.isValidKeyFormat("ORIQ-QUARTET-1234-EFGH"), true);
  assert.equal(core.maskLicenseKey("ORIQ-123"), "ORIQ-****");
  let quartetBody = null;
  const quartetRes = await core.validatePolarLicenseKey("ORIQ-QUARTET-1234-EFGH", {
    fetchFn: async (_url, init) => {
      quartetBody = JSON.parse(init.body);
      return {
        ok: true,
        status: 200,
        json: async () => ({ status: "granted", expires_at: null }),
      };
    },
  });
  assert.equal(quartetRes.valid, true);
  assert.equal(quartetBody.key, "ORIQ-QUARTET-1234-EFGH");
  assert.equal(quartetBody.organization_id, "72a6eaf3-66b1-4f2a-aa01-a299d40b95db");
  const quartetActivated = await core.activatePolarLicenseKey("ORIQ-QUARTET-1234-EFGH", "ci-node", {
    fetchFn: async () => ({
      ok: true,
      status: 200,
      json: async () => ({ id: "act_oriq_cp", license_key: { status: "granted", expires_at: null } }),
    }),
  });
  assert.equal(quartetActivated.activationId, "act_oriq_cp");
  assert.equal(quartetActivated.key, "ORIQ-QUARTET-1234-EFGH");

  // Revoked key rejected
  const revokedRes = await core.validatePolarLicenseKey("CMPF-REVOKED-9999", {
    fetchFn: async () => ({
      ok: true,
      status: 200,
      json: async () => ({ status: "revoked" }),
    }),
  });
  assert.equal(revokedRes.valid, false);

  // 404 key rejected
  const notFoundRes = await core.validatePolarLicenseKey("CMPF-UNKNOWN-0000", {
    fetchFn: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  });
  assert.equal(notFoundRes.valid, false);

  // Offline grace honored within 14 days on network error
  const now = Date.parse("2026-12-06T18:00:00Z");
  const storedWithinGrace = {
    key: "CMPF-OFFLINE-1111",
    status: "granted",
    lastVerifiedAt: now - 5 * 24 * 60 * 60 * 1000,
  };
  const graceOk = await core.verifyStoredLicenseWithGrace(storedWithinGrace, {
    nowMs: now,
    fetchFn: async () => {
      throw new Error("ENOTFOUND");
    },
  });
  assert.equal(graceOk.valid, true);
  assert.equal(graceOk.offlineGrace, true);

  // Offline grace expired after 15 days
  const storedExpiredGrace = {
    key: "CMPF-OFFLINE-1111",
    status: "granted",
    lastVerifiedAt: now - 15 * 24 * 60 * 60 * 1000,
  };
  const graceExpired = await core.verifyStoredLicenseWithGrace(storedExpiredGrace, {
    nowMs: now,
    fetchFn: async () => {
      throw new Error("ENOTFOUND");
    },
  });
  assert.equal(graceExpired.valid, false);
});

test("11. complyproof-cli end-to-end free export & manifest verification", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "complyproof-cli-test-"));
  const outDir = path.join(tmpDir, "out");
  fs.writeFileSync(
    path.join(tmpDir, "package.json"),
    JSON.stringify({ name: "demo", dependencies: { openai: "^4.77.0", express: "^4.21.0" } }),
  );
  const cliPath = path.resolve("dist/cli.js");
  const stdout = execFileSync(
    process.execPath,
    [cliPath, tmpDir, "--free", "--chatbot", "--out", outDir],
    { encoding: "utf8" },
  );
  assert.ok(stdout.includes("0 bytes uploaded"));
  const riskJson = JSON.parse(fs.readFileSync(path.join(outDir, "complyproof-risk-summary.json"), "utf8"));
  assert.equal(riskJson.telemetryBytesSent, 0);
  assert.equal(riskJson.detectedAiComponentsCount, 1);
  assert.equal(riskJson.documentedNegativesCount, 1);
  assert.match(riskJson.integritySha256, /^[0-9a-f]{64}$/);
  const noticeMd = fs.readFileSync(path.join(outDir, "article-50-transparency-notice.md"), "utf8");
  assert.ok(noticeMd.includes("Article 50"));
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test("12. Site SEO pages (AI-BOM & EU AI Act Penalty Calculator), sitemap, llms.txt & JSON-LD integrity", () => {
  const siteDir = path.resolve("site");
  const requiredFiles = [
    "index.html",
    "ai-bom-generator-2026.html",
    "eu-ai-act-penalty-calculator-2026.html",
    "eu-ai-act-scanner.html",
    "dora-ict-register-generator.html",
    "support.html",
    "privacy.html",
    "sitemap.xml",
    "llms.txt",
    "robots.txt",
  ];
  for (const f of requiredFiles) {
    assert.ok(fs.existsSync(path.join(siteDir, f)), `missing site/${f}`);
  }

  const soloUrl = "https://buy.polar.sh/polar_cl_kaCzarfNUC0jcV74WCv0HUxutN3KXU90pgFLd2Qun1S";
  const agencyUrl = "https://buy.polar.sh/polar_cl_TzqYeiaGlAspFTSXTxbinYHM0wW3zhs6MELt13eskYc";

  for (const page of ["ai-bom-generator-2026.html", "eu-ai-act-penalty-calculator-2026.html"]) {
    const html = fs.readFileSync(path.join(siteDir, page), "utf8");
    assert.ok(html.includes(`https://complyproof.oriancy.com/${page}`), `${page} missing canonical`);
    assert.ok(html.includes(soloUrl), `${page} missing Polar Solo $59 CTA`);
    assert.ok(html.includes(agencyUrl), `${page} missing Polar Agency $149 CTA`);
    assert.ok(html.includes("https://oriancy.com/"), `${page} missing Oriancy link`);
    assert.ok(html.includes("/complyproof-bundle.js") && html.includes("/app.js"), `${page} missing local scripts`);
    assert.ok(!/\bonclick\s*=|\bonchange\s*=/i.test(html), `${page} must have 0 inline event handlers (CSP)`);
    assert.ok(html.toLowerCase().includes("not legal advice"), `${page} missing non-legal-advice disclaimer`);

    const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert.ok(ldMatch, `${page} missing JSON-LD`);
    const ldRaw = JSON.parse(ldMatch[1]);
    const ld = Array.isArray(ldRaw) ? ldRaw : Array.isArray(ldRaw["@graph"]) ? ldRaw["@graph"] : [ldRaw];
    assert.ok(ld.some((n) => n["@type"] === "WebApplication"), `${page} missing WebApplication JSON-LD`);
    assert.ok(ld.some((n) => n["@type"] === "FAQPage" && Array.isArray(n.mainEntity) && n.mainEntity.length >= 3), `${page} missing FAQPage JSON-LD`);
  }

  const indexHtml = fs.readFileSync(path.join(siteDir, "index.html"), "utf8");
  assert.ok(indexHtml.includes("/ai-bom-generator-2026.html"));
  assert.ok(indexHtml.includes("/eu-ai-act-penalty-calculator-2026.html"));
  assert.ok(indexHtml.includes("https://oriancy.com/"));

  const sitemap = fs.readFileSync(path.join(siteDir, "sitemap.xml"), "utf8");
  assert.ok(sitemap.includes("https://complyproof.oriancy.com/ai-bom-generator-2026.html"));
  assert.ok(sitemap.includes("https://complyproof.oriancy.com/eu-ai-act-penalty-calculator-2026.html"));

  const llms = fs.readFileSync(path.join(siteDir, "llms.txt"), "utf8");
  assert.ok(llms.includes("https://complyproof.oriancy.com/ai-bom-generator-2026.html"));
  assert.ok(llms.includes("https://complyproof.oriancy.com/eu-ai-act-penalty-calculator-2026.html"));
  assert.ok(llms.includes("https://oriancy.com/"));
});

test("13. Wave 4 compliance guide pages have TechArticle + FAQPage JSON-LD, Polar/Quartet CTAs, embedded scanners, sitemap, llms.txt & index links", () => {
  const siteDir = path.resolve("site");
  const soloUrl = "https://buy.polar.sh/polar_cl_kaCzarfNUC0jcV74WCv0HUxutN3KXU90pgFLd2Qun1S";
  const agencyUrl = "https://buy.polar.sh/polar_cl_TzqYeiaGlAspFTSXTxbinYHM0wW3zhs6MELt13eskYc";
  const quartetSolo = "https://buy.polar.sh/polar_cl_xiP6MgTNEa7FvtiUf53Vh8FB3UvMM1QYjR0mH0VbT6Y";
  const quartetTeam = "https://buy.polar.sh/polar_cl_hnJpkutnVnBghDVEi8mMHl9kWItLkTCf6kN440UiWh1";

  const pages = [
    { file: "eu-ai-act-article-50-saas-checklist.html", scannerId: 'id="cp-input"' },
    { file: "eu-ai-act-annex-iv-technical-documentation.html", scannerId: 'id="cp-input"' },
    { file: "dora-article-28-ict-third-party-register.html", scannerId: 'id="cp-input"' },
    { file: "cyclonedx-ai-bom-tutorial-nodejs-python.html", scannerId: 'id="aibom-input"' },
  ];

  const indexHtml = fs.readFileSync(path.join(siteDir, "index.html"), "utf8");
  const sitemap = fs.readFileSync(path.join(siteDir, "sitemap.xml"), "utf8");
  const llms = fs.readFileSync(path.join(siteDir, "llms.txt"), "utf8");

  for (const p of pages) {
    const html = fs.readFileSync(path.join(siteDir, p.file), "utf8");
    const canonical = `https://complyproof.oriancy.com/${p.file}`;
    assert.ok(html.includes(`<link rel="canonical" href="${canonical}" />`), `${p.file} missing canonical`);
    assert.ok(html.includes(p.scannerId), `${p.file} missing embedded scanner ${p.scannerId}`);
    assert.ok(html.includes('data-cta="free-scan"'), `${p.file} missing free-scan hero CTA`);
    assert.ok(html.includes('data-cta="paid-pro"'), `${p.file} missing paid-pro hero CTA`);
    assert.ok(html.includes(soloUrl), `${p.file} missing Polar Solo $59 CTA`);
    assert.ok(html.includes(agencyUrl), `${p.file} missing Polar Agency $149 CTA`);
    assert.ok(html.includes(quartetSolo), `${p.file} missing Quartet Solo $139 CTA`);
    assert.ok(html.includes(quartetTeam), `${p.file} missing Quartet Team $249 CTA`);
    assert.ok(html.includes("diff-head-bad") && html.includes("diff-head-good"), `${p.file} missing before/after diff`);
    assert.ok(html.includes("/complyproof-bundle.js") && html.includes("/app.js"), `${p.file} missing local scripts`);
    assert.ok(!/\bonclick\s*=|\bonchange\s*=/i.test(html), `${p.file} must have 0 inline event handlers (CSP)`);
    assert.ok(html.toLowerCase().includes("not legal advice"), `${p.file} missing non-legal-advice disclaimer`);
    assert.doesNotMatch(html, /\b\d{1,4}\s+(?:rue|avenue|boulevard|all[ée]e|impasse|chemin)\b/i);

    const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert.ok(ldMatch, `${p.file} missing JSON-LD`);
    const ld = JSON.parse(ldMatch[1]);
    assert.equal(ld["@context"], "https://schema.org");
    assert.ok(Array.isArray(ld["@graph"]), `${p.file} JSON-LD must use @graph`);
    const types = new Set(ld["@graph"].map((n) => n["@type"]));
    assert.ok(types.has("TechArticle"), `${p.file} JSON-LD must include TechArticle`);
    assert.ok(types.has("FAQPage"), `${p.file} JSON-LD must include FAQPage`);

    assert.ok(indexHtml.includes(`/${p.file}`), `index.html missing link to /${p.file}`);
    assert.ok(sitemap.includes(`<loc>${canonical}</loc>`), `sitemap.xml missing ${canonical}`);
    assert.ok(llms.includes(canonical), `llms.txt missing ${canonical}`);
  }
});

test("14. parseMcpJson flags known-CVE server-filesystem (<0.6.4 / <2025.7.1) and allows patched >=2025.7.1 & 2.4.3", () => {
  const mcp = JSON.stringify({
    mcpServers: {
      vulnZero: { command: "npx", args: ["-y", "@modelcontextprotocol/server-filesystem@0.6.2", "/srv/docs"] },
      vulnCalver: { command: "npx", args: ["-y", "@modelcontextprotocol/server-filesystem@2025.3.28", "/srv/docs"] },
      safeCalver: { command: "npx", args: ["-y", "@modelcontextprotocol/server-filesystem@2025.7.1", "/srv/docs"] },
      safeSemver: { command: "npx", args: ["-y", "@modelcontextprotocol/server-filesystem@2.4.3", "/srv/docs"] },
    },
  });
  const res = core.parseMcpJson(mcp, "mcp.json");
  const byName = (n) => res.components.find((c) => c.name.includes(n));

  assert.ok(byName("vulnZero").securityFlags.some((f) => f.includes("CVE-2025-53109") && f.includes("2.4.3")));
  assert.ok(byName("vulnCalver").securityFlags.some((f) => f.includes("CVE-2025-53109")));
  assert.equal(byName("safeCalver").securityFlags.some((f) => f.includes("CVE-2025-53109")), false);
  assert.equal(byName("safeSemver").securityFlags.some((f) => f.includes("CVE-2025-53109")), false);
  assert.equal(res.alerts.filter((a) => a.includes("CVE-2025-53109")).length, 2);

  // Verify browser bundle preset agentic-mcp-docker actively flags local-fs-tools
  const bundleCode = fs.readFileSync(path.resolve("site/complyproof-bundle.js"), "utf8");
  assert.ok(bundleCode.includes("CVE-2025-53109"), "browser bundle must include CVE-2025-53109 detection");
  assert.ok(bundleCode.includes("@modelcontextprotocol/server-filesystem@2.4.3"), "browser bundle must recommend 2.4.3");
});
