#!/usr/bin/env node
/**
 * Reproducible, deterministic Pro Solo & Agency ZIP packager for ComplyProof.
 * Guarantees byte-for-byte identical SHA-256 across repeated builds.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const PKG = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
const VERSION = PKG.version;
const FIXED_TIME = new Date("2026-12-08T12:00:00Z");
const RELEASE_DIR = join(ROOT, "release");

function sha256File(filePath) {
  return createHash("sha256").update(readFileSync(filePath)).digest("hex");
}

function collectFilesSorted(baseDir, currentDir = baseDir) {
  const entries = readdirSync(currentDir, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
  const files = [];
  for (const entry of entries) {
    const full = join(currentDir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectFilesSorted(baseDir, full));
    } else if (entry.isFile()) {
      files.push(relative(baseDir, full));
    }
  }
  return files;
}

function normalizeTimestamps(dirPath) {
  const entries = readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const full = join(dirPath, entry.name);
    if (entry.isDirectory()) {
      normalizeTimestamps(full);
    }
    utimesSync(full, FIXED_TIME, FIXED_TIME);
  }
  utimesSync(dirPath, FIXED_TIME, FIXED_TIME);
}

function createDeterministicZip(stageDir, zipPath) {
  if (existsSync(zipPath)) rmSync(zipPath, { force: true });
  normalizeTimestamps(stageDir);
  const relFiles = collectFilesSorted(stageDir);
  execFileSync("zip", ["-X", "-q", zipPath, "-@"], {
    cwd: stageDir,
    input: `${relFiles.join("\n")}\n`,
    stdio: ["pipe", "inherit", "inherit"],
  });
}

function copyTree(srcDir, dstDir) {
  mkdirSync(dstDir, { recursive: true });
  const entries = readdirSync(srcDir, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
  for (const entry of entries) {
    const src = join(srcDir, entry.name);
    const dst = join(dstDir, entry.name);
    if (entry.isDirectory()) {
      copyTree(src, dst);
    } else if (entry.isFile()) {
      copyFileSync(src, dst);
      if (entry.name.endsWith(".sh")) chmodSync(dst, 0o755);
    }
  }
}

function build() {
  const cliPath = join(ROOT, "dist", "cli.js");
  if (!existsSync(cliPath)) {
    throw new Error("dist/cli.js missing — run `npm run build:cli` first.");
  }
  mkdirSync(RELEASE_DIR, { recursive: true });

  const soloStage = join(RELEASE_DIR, ".stage-solo");
  const agencyStage = join(RELEASE_DIR, ".stage-agency");
  rmSync(soloStage, { recursive: true, force: true });
  rmSync(agencyStage, { recursive: true, force: true });
  mkdirSync(soloStage, { recursive: true });
  mkdirSync(agencyStage, { recursive: true });

  // Solo pack
  copyFileSync(cliPath, join(soloStage, "complyproof-cli.js"));
  chmodSync(join(soloStage, "complyproof-cli.js"), 0o755);
  copyFileSync(join(ROOT, "LICENSE"), join(soloStage, "LICENSE"));
  copyFileSync(
    join(ROOT, "pack-templates", "README-QUICKSTART.md"),
    join(soloStage, "README-QUICKSTART.md"),
  );
  copyFileSync(
    join(ROOT, "pack-templates", "complyproof-ci.yml"),
    join(soloStage, "complyproof-ci.yml"),
  );
  writeFileSync(
    join(soloStage, "README.txt"),
    [
      `ComplyProof Pro — Solo Auditor Pack & CLI (v${VERSION})`,
      "=======================================================",
      "100% local, zero-telemetry EU AI Act (2026/1744), DORA ICT Register & SOC 2 AI auditor.",
      "84 verified AI detectors (61 SDKs + 15 Docker images + 8 AI env vars).",
      "",
      "License keys accepted: ComplyProof Pro (CMPF-*) OR Oriancy DevSecOps Quartet (ORIQ-*).",
      "",
      "Quickstart (Node.js >= 20, zero npm dependencies):",
      "  node complyproof-cli.js --activate CMPF-XXXX-XXXX-XXXX   # or ORIQ-XXXX-XXXX-XXXX",
      "  node complyproof-cli.js . --pro --chatbot --out ./audit-pack",
      "  node complyproof-cli.js --verify-manifest ./audit-pack",
      "",
      "Support: https://complyproof.oriancy.com/support.html · support@oriancy.com",
      "",
    ].join("\n"),
    "utf8",
  );

  const soloZip = join(RELEASE_DIR, `complyproof-solo-v${VERSION}.zip`);
  createDeterministicZip(soloStage, soloZip);

  // Agency pack (Solo + 5 differentiated white-label multi-client templates)
  copyTree(soloStage, agencyStage);
  copyTree(join(ROOT, "agency-pack"), join(agencyStage, "agency-pack"));
  writeFileSync(
    join(agencyStage, "README.txt"),
    [
      `ComplyProof Agency — Multi-Client White-Label Pack & CLI (v${VERSION})`,
      "======================================================================",
      "100% local, zero-telemetry EU AI Act (2026/1744), DORA & SOC 2 multi-client auditor.",
      "84 verified AI detectors + 15 seats + 5 Agency white-label templates in ./agency-pack/.",
      "",
      "License keys accepted: ComplyProof Agency (CMPF-*) OR Oriancy DevSecOps Quartet (ORIQ-*).",
      "",
      "Included in ./agency-pack/:",
      "  - 01-client-scoping-intake-eu-ai-act-dora.md",
      "  - 02-executive-white-label-report-template.md",
      "  - 03-batch-scan-clients.sh (multi-repo client batch runner)",
      "  - 04-advisory-readiness-attestation-letter.md",
      "  - 05-enterprise-ai-rfp-25-answers-editable.md",
      "",
      "Quickstart (Node.js >= 20, zero npm dependencies):",
      "  node complyproof-cli.js --activate CMPF-XXXX-XXXX-XXXX   # or ORIQ-XXXX-XXXX-XXXX",
      '  ./agency-pack/03-batch-scan-clients.sh ./client-repos "Acme GmbH" "Your Practice" ./out',
      "",
      "Support: https://complyproof.oriancy.com/support.html · support@oriancy.com",
      "",
    ].join("\n"),
    "utf8",
  );

  const agencyZip = join(RELEASE_DIR, `complyproof-agency-v${VERSION}.zip`);
  createDeterministicZip(agencyStage, agencyZip);

  rmSync(soloStage, { recursive: true, force: true });
  rmSync(agencyStage, { recursive: true, force: true });

  console.log(`${soloZip}  ${statSync(soloZip).size} bytes  sha256=${sha256File(soloZip)}`);
  console.log(`${agencyZip}  ${statSync(agencyZip).size} bytes  sha256=${sha256File(agencyZip)}`);
}

build();
