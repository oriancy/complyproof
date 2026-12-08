#!/usr/bin/env node
/**
 * Reproducible, deterministic builder for the Oriancy DevSecOps Quartet bundle (v1.1.0).
 * Bundles fresh CLIs + templates from ComplyProof, RunnerProof, LeastProof + StackGuard v0.3.1 (74 rules)
 * + unified ORIQ-* universal license activation guide + internal SHA256SUMS.txt.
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
const COMPLYPROOF_ROOT = resolve(__dirname, "..");
const WORKSPACE_ROOT = resolve(COMPLYPROOF_ROOT, "..");
const RUNNERPROOF_ROOT = join(WORKSPACE_ROOT, "RunnerProof");
const LEASTPROOF_ROOT = join(WORKSPACE_ROOT, "LeastProof");
const STACKGUARD_ROOT = join(WORKSPACE_ROOT, "StackGuard");

const QUARTET_VERSION = "1.1.0";
const STACKGUARD_ZIP_NAME = "stackguard-pro-pack-v0.3.1.zip";
const FIXED_TIME = new Date("2026-12-08T12:00:00Z");
const RELEASE_DIR = join(COMPLYPROOF_ROOT, "release");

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
    if (entry.isDirectory()) normalizeTimestamps(full);
    utimesSync(full, FIXED_TIME, FIXED_TIME);
  }
  utimesSync(dirPath, FIXED_TIME, FIXED_TIME);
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

function build() {
  const required = [
    join(COMPLYPROOF_ROOT, "dist", "cli.js"),
    join(RUNNERPROOF_ROOT, "dist", "cli.js"),
    join(LEASTPROOF_ROOT, "dist", "cli.js"),
    join(STACKGUARD_ROOT, "dist-pro", STACKGUARD_ZIP_NAME),
  ];
  for (const file of required) {
    if (!existsSync(file)) {
      throw new Error(`Missing required Quartet artifact: ${file}`);
    }
  }

  mkdirSync(RELEASE_DIR, { recursive: true });
  const stageDir = join(RELEASE_DIR, ".stage-quartet");
  rmSync(stageDir, { recursive: true, force: true });
  mkdirSync(stageDir, { recursive: true });

  // 1. ComplyProof v1.1.0 (CLI + pack-templates + agency-pack)
  const cpDir = join(stageDir, "complyproof");
  mkdirSync(cpDir, { recursive: true });
  copyFileSync(join(COMPLYPROOF_ROOT, "dist", "cli.js"), join(cpDir, "complyproof-cli.js"));
  chmodSync(join(cpDir, "complyproof-cli.js"), 0o755);
  copyFileSync(join(COMPLYPROOF_ROOT, "LICENSE"), join(cpDir, "LICENSE"));
  copyTree(join(COMPLYPROOF_ROOT, "pack-templates"), join(cpDir, "pack-templates"));
  copyTree(join(COMPLYPROOF_ROOT, "agency-pack"), join(cpDir, "agency-pack"));

  // 2. RunnerProof v1.1.0 (CLI + team-pack)
  const rpDir = join(stageDir, "runnerproof");
  mkdirSync(rpDir, { recursive: true });
  copyFileSync(join(RUNNERPROOF_ROOT, "dist", "cli.js"), join(rpDir, "runnerproof-cli.js"));
  chmodSync(join(rpDir, "runnerproof-cli.js"), 0o755);
  copyFileSync(join(RUNNERPROOF_ROOT, "LICENSE"), join(rpDir, "LICENSE"));
  copyTree(join(RUNNERPROOF_ROOT, "team-pack"), join(rpDir, "team-pack"));

  // 3. LeastProof v1.1.0 (CLI + team-pack)
  const lpDir = join(stageDir, "leastproof");
  mkdirSync(lpDir, { recursive: true });
  copyFileSync(join(LEASTPROOF_ROOT, "dist", "cli.js"), join(lpDir, "leastproof-cli.js"));
  chmodSync(join(lpDir, "leastproof-cli.js"), 0o755);
  copyFileSync(join(LEASTPROOF_ROOT, "LICENSE"), join(lpDir, "LICENSE"));
  copyTree(join(LEASTPROOF_ROOT, "team-pack"), join(lpDir, "team-pack"));

  // 4. StackGuard Pro Pack v0.3.1 (74 rules)
  const sgDir = join(stageDir, "stackguard");
  mkdirSync(sgDir, { recursive: true });
  copyFileSync(
    join(STACKGUARD_ROOT, "dist-pro", STACKGUARD_ZIP_NAME),
    join(sgDir, STACKGUARD_ZIP_NAME),
  );
  copyFileSync(join(STACKGUARD_ROOT, "LICENSE"), join(sgDir, "LICENSE"));

  // 5. Unified Quartet README with ORIQ-* universal activation guide
  const readmeContent = `# Oriancy DevSecOps Quartet — Complete Pro & Team Bundle (v${QUARTET_VERSION})

> **4 Zero-Telemetry Local DevSecOps Scanners · 226 Total Rules & Detectors · 100% Local Node.js >= 20 · Zero Cloud Upload**

## Included Tools & Exact Versions

| Tool | Version | Scope | Coverage | Location |
|---|---|---|---|---|
| **StackGuard Pro** | \`v0.3.1\` | MCP, n8n, Docker Compose, Caddy/Traefik + VS Code VSIX | **74 security rules** | \`stackguard/${STACKGUARD_ZIP_NAME}\` |
| **ComplyProof Pro/Agency** | \`v1.1.0\` | EU AI Act (2026/1744), CycloneDX 1.5 AI-BOM, DORA, SOC 2 + Agency pack | **84 AI detectors** | \`complyproof/complyproof-cli.js\` |
| **RunnerProof Pro/Team** | \`v1.1.0\` | GitHub Actions supply-chain, IOCs, SHA auto-pinner + Team pack | **32 GHA rules** | \`runnerproof/runnerproof-cli.js\` |
| **LeastProof Pro/Team** | \`v1.1.0\` | AWS IAM JSON & Terraform (\`*.tf\`) least-privilege + Team pack | **36 IAM/TF rules** | \`leastproof/leastproof-cli.js\` |

---

## Unified License Activation (\`ORIQ-*\` Universal Key)

Your Polar.sh Quartet purchase delivers a universal **\`ORIQ-*\`** Quartet key (plus individual tool keys \`STKG-*\`, \`CMPF-*\`, \`RNPR-*\`, \`LSTP-*\`).
**All 4 CLIs natively accept your single \`ORIQ-*\` key** (14-day offline grace window, zero telemetry):

\`\`\`bash
# 1. ComplyProof (84 AI detectors · EU AI Act / DORA / SOC 2)
node complyproof/complyproof-cli.js --activate ORIQ-XXXX-XXXX-XXXX
node complyproof/complyproof-cli.js /path/to/repo --pro --out ./complyproof-audit

# 2. RunnerProof (32 GitHub Actions rules · SHA auto-pinner & SARIF)
node runnerproof/runnerproof-cli.js activate ORIQ-XXXX-XXXX-XXXX
node runnerproof/runnerproof-cli.js /path/to/repo --format pack --out ./runnerproof-audit

# 3. LeastProof (36 AWS IAM & Terraform rules · SARIF & CIS/SOC 2)
node leastproof/leastproof-cli.js activate ORIQ-XXXX-XXXX-XXXX
node leastproof/leastproof-cli.js audit /path/to/infra --out ./leastproof-audit

# 4. StackGuard v0.3.1 (74 MCP / n8n / Docker / Reverse-Proxy rules + VSIX)
unzip stackguard/${STACKGUARD_ZIP_NAME} -d ./stackguard-pro
export STACKGUARD_LICENSE_KEY="ORIQ-XXXX-XXXX-XXXX"
node ./stackguard-pro/stackguard-pro-pack-v0.3.1/bin/stackguard-cli.js scan /path/to/stack --html-out ./stackguard-audit.html
\`\`\`

> Prefer individual keys? \`CMPF-*\`, \`RNPR-*\`, \`LSTP-*\`, and \`STKG-*\` also work identically with their respective CLIs.

---

## Integrity Verification

Verify every file inside this Quartet archive against \`SHA256SUMS.txt\`:

\`\`\`bash
shasum -a 256 -c SHA256SUMS.txt
\`\`\`

## Support & Documentation
- Support: \`support@oriancy.com\`
- GitHub: \`https://github.com/oriancy\` (\`stackguard\`, \`complyproof\`, \`runnerproof\`, \`leastproof\`)
- Docs: \`https://oriancy.com\` · \`https://stackguard.oriancy.com\` · \`https://complyproof.oriancy.com\` · \`https://runnerproof.oriancy.com\` · \`https://leastproof.oriancy.com\`
`;
  writeFileSync(join(stageDir, "README-QUARTET.md"), readmeContent, "utf8");

  // 6. Internal SHA256SUMS.txt covering all staged files
  const relFiles = collectFilesSorted(stageDir);
  const checksumLines = relFiles.map((rel) => `${sha256File(join(stageDir, rel))}  ${rel}`);
  writeFileSync(join(stageDir, "SHA256SUMS.txt"), `${checksumLines.join("\n")}\n`, "utf8");

  const quartetZip = join(RELEASE_DIR, `oriancy-devsecops-quartet-v${QUARTET_VERSION}.zip`);
  createDeterministicZip(stageDir, quartetZip);
  rmSync(stageDir, { recursive: true, force: true });

  console.log(`${quartetZip}  ${statSync(quartetZip).size} bytes  sha256=${sha256File(quartetZip)}`);
}

build();
