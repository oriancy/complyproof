import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

function getInput(name: string, fallback = ""): string {
  const envKey = `INPUT_${name.replace(/ /g, "_").toUpperCase()}`;
  const val = process.env[envKey];
  return val !== undefined && val.trim().length > 0 ? val.trim() : fallback;
}

function setOutput(name: string, value: string): void {
  const outPath = process.env.GITHUB_OUTPUT;
  if (!outPath) return;
  fs.appendFileSync(outPath, `${name}=${value}${os.EOL}`, "utf8");
}

function main(): void {
  const targetPath = getInput("path", ".");
  const project = getInput("project", "");
  const sector = getInput("sector", "general-saas");
  const outDir = getInput("out", "./complyproof-out");
  const failOn = getInput("fail-on", "none");
  const licenseKey = getInput("license-key", process.env.COMPLYPROOF_LICENSE_KEY || "");

  const cliScript = path.resolve(__dirname, "cli.js");
  const env: NodeJS.ProcessEnv = { ...process.env };
  if (licenseKey) {
    env.COMPLYPROOF_LICENSE_KEY = licenseKey;
  }

  const baseArgs = [cliScript, targetPath, "--sector", sector];
  if (project) {
    baseArgs.push("--project", project);
  }

  // First run local JSON scan (0 network) to extract risk tier, readiness score & gap counts
  const jsonRun = spawnSync(process.execPath, [...baseArgs, "--json"], {
    encoding: "utf8",
    env,
  });

  let riskTier = "minimal";
  let readinessScore = 100;
  let gapsCount = 0;
  let highPriorityGaps = 0;

  if (jsonRun.status === 0 && jsonRun.stdout) {
    try {
      const report = JSON.parse(jsonRun.stdout) as {
        classification?: { riskTier?: string };
        readinessScore?: { overall?: number };
        gaps?: Array<{ priority?: string }>;
      };
      if (report.classification?.riskTier) riskTier = report.classification.riskTier;
      if (typeof report.readinessScore?.overall === "number") {
        readinessScore = report.readinessScore.overall;
      }
      if (Array.isArray(report.gaps)) {
        gapsCount = report.gaps.length;
        highPriorityGaps = report.gaps.filter(
          (g) => g.priority === "CRITICAL" || g.priority === "HIGH" || g.priority === "P0",
        ).length;
      }
    } catch {
      // Ignore parse error
    }
  }

  // Export Free or Pro pack into outDir
  const exportArgs = [...baseArgs, licenseKey ? "--pro" : "--free", "--out", outDir];
  const exportRun = spawnSync(process.execPath, exportArgs, {
    stdio: "inherit",
    env,
  });

  setOutput("risk-tier", riskTier);
  setOutput("readiness-score", String(readinessScore));
  setOutput("findings-count", String(gapsCount));
  setOutput("out-dir", outDir);

  if ((exportRun.status ?? 1) !== 0) {
    process.exit(exportRun.status ?? 1);
  }
  if (failOn === "error" && (riskTier === "prohibited" || highPriorityGaps > 0)) {
    process.exit(1);
  }
  if (failOn === "warning" && gapsCount > 0) {
    process.exit(1);
  }
  process.exit(0);
}

main();
