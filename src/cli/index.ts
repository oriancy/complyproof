import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { evaluateCompliance, TOOL_VERSION } from "../compliance/doraSoc2";
import {
  formatEur,
  generateArt50TransparencyNoticeMd,
  generateFreeRiskSummaryJson,
  generateProAuditorPack,
  verifyManifest,
} from "../export/packGenerator";
import {
  activatePolarLicenseKey,
  maskLicenseKey,
  type StoredLicenseState,
  validatePolarLicenseKey,
  verifyStoredLicenseWithGrace,
} from "../licensing/polarLicense";
import { detectFileType, scanFiles } from "../parsers/stackParsers";
import type {
  AnnexIIIUseCase,
  ProhibitedPractice,
  QuestionnaireInput,
  ScanInputFile,
  SectorType,
} from "../types";

const IGNORED_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  ".next",
  ".venv",
  "venv",
  "__pycache__",
  ".wrangler",
  "coverage",
]);

const TARGET_FILENAMES = new Set([
  "package.json",
  "requirements.txt",
  "pyproject.toml",
  "mcp.json",
  "claude_desktop_config.json",
  "docker-compose.yml",
  "docker-compose.yaml",
  "compose.yml",
  "compose.yaml",
]);

function discoverFiles(rootDir: string, maxDepth = 4): ScanInputFile[] {
  const results: ScanInputFile[] = [];

  function walk(dir: string, depth: number) {
    if (depth > maxDepth) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (IGNORED_DIRS.has(entry.name)) continue;
        walk(fullPath, depth + 1);
      } else if (entry.isFile()) {
        const lower = entry.name.toLowerCase();
        const isMatch =
          TARGET_FILENAMES.has(lower) ||
          (lower.startsWith("docker-compose") && (lower.endsWith(".yml") || lower.endsWith(".yaml"))) ||
          (lower.startsWith("requirements") && lower.endsWith(".txt"));
        if (!isMatch) continue;
        try {
          const content = fs.readFileSync(fullPath, "utf8");
          const rel = path.relative(rootDir, fullPath) || entry.name;
          results.push({
            filename: rel,
            content,
            type: detectFileType(rel, content),
          });
        } catch {
          // ignore unreadable file
        }
      }
    }
  }

  const stat = fs.statSync(rootDir);
  if (stat.isFile()) {
    const content = fs.readFileSync(rootDir, "utf8");
    const base = path.basename(rootDir);
    return [{ filename: base, content, type: detectFileType(base, content) }];
  }

  walk(rootDir, 0);
  return results;
}

function licenseStorePath(): string {
  return path.join(os.homedir(), ".complyproof", "license.json");
}

function loadStoredLicense(): StoredLicenseState | null {
  try {
    const raw = fs.readFileSync(licenseStorePath(), "utf8");
    return JSON.parse(raw) as StoredLicenseState;
  } catch {
    return null;
  }
}

function saveStoredLicense(state: StoredLicenseState): void {
  const filePath = licenseStorePath();
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(state, null, 2), { mode: 0o600 });
}

function printHelp(): void {
  console.log(`ComplyProof CLI v${TOOL_VERSION} — 100% Local Zero-Telemetry EU AI Act / DORA / SOC 2 Scanner

Usage:
  complyproof-cli [target-dir-or-file] [options]
  complyproof-cli --verify-manifest <pack-dir>

Options:
  --free                      Export free Risk Summary JSON + Art. 50 Notice Markdown (0 telemetry)
  --pro                       Generate full 8-file Auditor Pack + SHA-256 Manifest (requires Polar CMPF-* or Quartet ORIQ-* key)
  --license-key <CMPF-...|ORIQ-...> Polar.sh Pro/Agency or Quartet license key (or env COMPLYPROOF_LICENSE_KEY)
  --activate <CMPF-...|ORIQ-...>       Activate and cache a Polar.sh license key (14-day offline grace)
  --out <dir>                 Output directory (default: ./complyproof-out)
  --project <name>            Project or system name
  --client-name <name>        Agency white-label client name (Pro/Agency pack)
  --org-name <name>           Your consultancy / organization name
  --turnover <eur>            Annual global turnover in EUR for Art. 99(6) calculator (default: 2000000)
  --enterprise                Use large enterprise fine cap (default: SME/Startup Art. 99(6) protective cap)
  --chatbot                   User-facing AI chatbot / interactive AI (triggers Art. 50(1))
  --synthetic                 Generates synthetic text/image/audio/video (triggers Art. 50(2)/(4))
  --annex-iii <category>      none|biometrics|employment-hr|credit-scoring|education-grading|essential-services|critical-infra|law-enforcement
  --prohibited <practice>     none|subliminal-manipulation|social-scoring|untargeted-facial-scraping|workplace-emotion-inference|biometric-categorization-sensitive
  --role <role>               deployer|provider (default: deployer)
  --sector <sector>           general-saas|financial-services|healthcare|hr-recruitment|education|critical-infrastructure|public-sector
  --financial                 Flag as ICT supplier to EU financial entities (DORA strict mode)
  --json                      Print structured JSON report to stdout
  --verify-manifest <dir>     Verify SHA-256 integrity of a generated Auditor Pack directory
  -h, --help                  Show this help message
`);
}

function parseArgs(argv: string[]) {
  const opts: Record<string, string | boolean> = {};
  const positional: string[] = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") {
      opts.help = true;
    } else if (
      arg === "--free" ||
      arg === "--pro" ||
      arg === "--enterprise" ||
      arg === "--chatbot" ||
      arg === "--synthetic" ||
      arg === "--financial" ||
      arg === "--json"
    ) {
      opts[arg.slice(2)] = true;
    } else if (arg.startsWith("--") && i + 1 < argv.length) {
      opts[arg.slice(2)] = argv[++i];
    } else if (!arg.startsWith("-")) {
      positional.push(arg);
    }
  }
  return { opts, positional };
}

async function main(): Promise<void> {
  const { opts, positional } = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    process.exit(0);
  }

  if (typeof opts["verify-manifest"] === "string") {
    const dir = path.resolve(opts["verify-manifest"]);
    const manifestPath = path.join(dir, "MANIFEST.sha256");
    if (!fs.existsSync(manifestPath)) {
      console.error(`Error: MANIFEST.sha256 not found in ${dir}`);
      process.exit(1);
    }
    const manifestContent = fs.readFileSync(manifestPath, "utf8");
    const files: Record<string, string> = {};
    for (const name of fs.readdirSync(dir)) {
      if (name === "MANIFEST.sha256") continue;
      const fp = path.join(dir, name);
      if (fs.statSync(fp).isFile()) {
        files[name] = fs.readFileSync(fp, "utf8");
      }
    }
    const check = verifyManifest(manifestContent, files);
    if (check.valid) {
      console.log(`PASS: Verified ${check.checked} files against MANIFEST.sha256 (0 mismatches).`);
      process.exit(0);
    } else {
      console.error(`FAIL: Manifest integrity error:\n- ${check.mismatches.join("\n- ")}`);
      process.exit(2);
    }
  }

  if (typeof opts.activate === "string") {
    const label = `${os.hostname()}-${process.platform}`;
    const state = await activatePolarLicenseKey(opts.activate, label);
    saveStoredLicense(state);
    console.log(`Activated ComplyProof Pro license (${maskLicenseKey(state.key)}) on ${label}. 14-day offline grace enabled.`);
    process.exit(0);
  }

  const target = path.resolve(positional[0] || ".");
  if (!fs.existsSync(target)) {
    console.error(`Error: target path does not exist: ${target}`);
    process.exit(1);
  }

  const files = discoverFiles(target);
  const scan = scanFiles(files);

  const questionnaire: QuestionnaireInput = {
    projectName:
      typeof opts.project === "string" ? opts.project : path.basename(target) || "Local AI Stack",
    sector: (typeof opts.sector === "string" ? opts.sector : "general-saas") as SectorType,
    userFacingChatbot: Boolean(opts.chatbot),
    generatesSyntheticContent: Boolean(opts.synthetic),
    annexIIIUseCase: (typeof opts["annex-iii"] === "string"
      ? opts["annex-iii"]
      : "none") as AnnexIIIUseCase,
    prohibitedPractice: (typeof opts.prohibited === "string"
      ? opts.prohibited
      : "none") as ProhibitedPractice,
    role: opts.role === "provider" ? "provider" : "deployer",
    annualTurnoverEur:
      typeof opts.turnover === "string" ? Number(opts.turnover) || 2_000_000 : 2_000_000,
    isSmeOrStartup: !opts.enterprise,
    servesEuFinancialEntities: Boolean(opts.financial) || opts.sector === "financial-services",
  };

  const report = evaluateCompliance(scan, questionnaire);

  if (opts.pro) {
    const providedKey =
      (typeof opts["license-key"] === "string" ? opts["license-key"] : undefined) ||
      process.env.COMPLYPROOF_LICENSE_KEY;

    let validatedKey = "";
    if (providedKey) {
      const check = await validatePolarLicenseKey(providedKey);
      if (!check.valid) {
        console.error(`License Error: ${check.reason}`);
        process.exit(3);
      }
      validatedKey = providedKey;
    } else {
      const stored = loadStoredLicense();
      const check = await verifyStoredLicenseWithGrace(stored);
      if (!check.valid || !stored) {
        console.error(
          `Pro License Required: ${check.reason}\nActivate via --activate CMPF-... (or ORIQ-...) or pass --license-key CMPF-.../ORIQ-...`,
        );
        process.exit(3);
      }
      validatedKey = stored.key;
    }

    const outDir = path.resolve(typeof opts.out === "string" ? opts.out : "./complyproof-out");
    fs.mkdirSync(outDir, { recursive: true });
    const pack = generateProAuditorPack(report, {
      clientName: typeof opts["client-name"] === "string" ? opts["client-name"] : undefined,
      organizationName: typeof opts["org-name"] === "string" ? opts["org-name"] : undefined,
      licenseKeyMasked: maskLicenseKey(validatedKey),
    });

    for (const file of pack.files) {
      fs.writeFileSync(path.join(outDir, file.path), file.content, "utf8");
    }
    fs.writeFileSync(path.join(outDir, "MANIFEST.sha256"), pack.manifestContent, "utf8");

    console.log(
      `Generated ComplyProof Pro Auditor Pack (${pack.files.length} artifacts + MANIFEST.sha256) in ${outDir}`,
    );
    console.log(`Manifest SHA-256: ${pack.manifestSha256}`);
    return;
  }

  if (opts.free) {
    const outDir = path.resolve(typeof opts.out === "string" ? opts.out : "./complyproof-out");
    fs.mkdirSync(outDir, { recursive: true });
    const riskJson = generateFreeRiskSummaryJson(report);
    const noticeMd = generateArt50TransparencyNoticeMd(report);
    fs.writeFileSync(path.join(outDir, "complyproof-risk-summary.json"), riskJson, "utf8");
    fs.writeFileSync(path.join(outDir, "article-50-transparency-notice.md"), noticeMd, "utf8");
    console.log(`Exported free Risk Summary JSON + Art. 50 Notice to ${outDir} (0 bytes uploaded).`);
    return;
  }

  if (opts.json) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  console.log(`ComplyProof v${TOOL_VERSION} — Local Zero-Telemetry Compliance Report`);
  console.log(`Project:        ${report.projectName}`);
  console.log(`Files Scanned:  ${report.scan.filesScanned.length} (${report.scan.components.length} AI components, ${report.scan.documentedNegativesCount} non-AI filtered)`);
  console.log(`EU AI Act Tier: ${report.classification.riskTier}`);
  console.log(`Art. 99(6) Cap: ${formatEur(report.fineCalculation.applicableCapEur)} (${report.fineCalculation.ruleApplied})`);
  console.log(`Readiness:      ${report.readinessScore.overall}/100 (EU AI Act ${report.readinessScore.euAiAct} · DORA ${report.readinessScore.dora} · SOC 2 ${report.readinessScore.soc2})`);
  if (report.gaps.length > 0) {
    console.log(`\nPriority Gaps (${report.gaps.length}):`);
    for (const g of report.gaps) {
      console.log(`  [${g.priority}] ${g.framework} ${g.controlRef}: ${g.title}`);
    }
  }
  const tipDir = fs.statSync(target).isDirectory() ? target : path.dirname(target);
  if (fs.existsSync(path.join(tipDir, ".github", "workflows"))) {
    console.log("\nTip: .github/workflows detected — audit GitHub Actions supply-chain & SHA pinning locally with RunnerProof (https://runnerproof.oriancy.com/)");
  } else if (fs.existsSync(path.join(tipDir, "mcp.json")) || fs.existsSync(path.join(tipDir, "docker-compose.yml"))) {
    console.log("\nTip: MCP/Docker configs detected — audit 72 security rules locally with StackGuard (https://stackguard.oriancy.com/)");
  } else {
    console.log("\nTip: Oriancy DevSecOps Quartet (StackGuard · RunnerProof · LeastProof) — 100% local CLI tools → https://oriancy.com/#quartet-bundles");
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
