import {
  AI_ENV_VAR_SIGNATURES,
  DOCKER_IMAGE_SIGNATURES,
  matchPackageSignature,
} from "../rules/signatures";
import type {
  DetectedComponent,
  FileScanSummary,
  ScanInputFile,
  SourceFileType,
  StackScanResult,
} from "../types";

export function detectFileType(filename: string, content: string): SourceFileType {
  const lower = filename.toLowerCase();
  if (lower.endsWith("package.json")) return "package.json";
  if (lower.endsWith("requirements.txt") || lower.includes("requirements")) return "requirements.txt";
  if (lower.endsWith("pyproject.toml") || lower.endsWith(".toml")) return "pyproject.toml";
  if (lower.includes("mcp") || lower.includes("claude_desktop_config")) return "mcp.json";
  if (lower.includes("compose") || lower.endsWith(".yml") || lower.endsWith(".yaml")) {
    return "docker-compose.yml";
  }

  const trimmed = content.trim();
  if (trimmed.startsWith("{")) {
    if (/"mcpServers"\s*:|"servers"\s*:/.test(trimmed)) return "mcp.json";
    return "package.json";
  }
  if (/^\s*\[(?:project|tool\.poetry|build-system)/m.test(trimmed)) {
    return "pyproject.toml";
  }
  if (/^\s*services\s*:/m.test(trimmed)) {
    return "docker-compose.yml";
  }
  return "requirements.txt";
}

function stripJsonc(input: string): string {
  let out = "";
  let inString = false;
  let escaped = false;
  let i = 0;

  while (i < input.length) {
    const ch = input[i];
    const next = input[i + 1];

    if (inString) {
      out += ch;
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      i++;
      continue;
    }

    if (ch === '"') {
      inString = true;
      out += ch;
      i++;
      continue;
    }

    if (ch === "/" && next === "/") {
      i += 2;
      while (i < input.length && input[i] !== "\n") i++;
      continue;
    }

    if (ch === "/" && next === "*") {
      i += 2;
      while (i < input.length && !(input[i] === "*" && input[i + 1] === "/")) i++;
      i += 2;
      continue;
    }

    out += ch;
    i++;
  }

  // Strip trailing commas before } or ]
  return out.replace(/,\s*([}\]])/g, "$1");
}

function slugId(parts: string[]): string {
  return parts
    .join("-")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function parsePackageJson(
  content: string,
  filename = "package.json",
): { components: DetectedComponent[]; summary: FileScanSummary; alerts: string[] } {
  const warnings: string[] = [];
  const components: DetectedComponent[] = [];
  const alerts: string[] = [];
  let totalEntries = 0;

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(stripJsonc(content)) as Record<string, unknown>;
  } catch (err) {
    warnings.push(`Invalid JSON in ${filename}: ${err instanceof Error ? err.message : "parse error"}`);
    return {
      components,
      alerts,
      summary: {
        filename,
        sourceType: "package.json",
        totalEntriesInspected: 0,
        aiComponentsFound: 0,
        nonAiEntriesFiltered: 0,
        parseWarnings: warnings,
      },
    };
  }

  const sections = [
    "dependencies",
    "devDependencies",
    "peerDependencies",
    "optionalDependencies",
  ] as const;

  const seen = new Set<string>();
  for (const section of sections) {
    const map = parsed[section];
    if (!map || typeof map !== "object" || Array.isArray(map)) continue;
    for (const [pkgName, rawVer] of Object.entries(map as Record<string, unknown>)) {
      totalEntries++;
      const version = typeof rawVer === "string" ? rawVer : "*";
      const sig = matchPackageSignature(pkgName);
      if (!sig) continue;
      const dedupeKey = pkgName.toLowerCase();
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const securityFlags: string[] = [];
      if (version === "*" || version === "latest") {
        securityFlags.push("Unpinned AI SDK version (SOC 2 CC8 change-control risk)");
        alerts.push(`${filename}: ${pkgName} uses unpinned version "${version}"`);
      }

      components.push({
        id: slugId(["pkg", pkgName, filename]),
        name: sig.displayName,
        rawPackage: pkgName,
        version,
        category: sig.category,
        vendor: sig.vendor,
        assumedRole: "Deployer",
        dataTransferProfile: sig.dataTransferProfile,
        riskTierHint: sig.riskTierHint,
        sourceFile: filename,
        sourceType: "package.json",
        evidence: `${section}.${pkgName}: ${version}`,
        doraCriticality: sig.doraCriticality,
        securityFlags,
        notes: sig.notes,
      });
    }
  }

  return {
    components,
    alerts,
    summary: {
      filename,
      sourceType: "package.json",
      totalEntriesInspected: totalEntries,
      aiComponentsFound: components.length,
      nonAiEntriesFiltered: Math.max(0, totalEntries - components.length),
      parseWarnings: warnings,
    },
  };
}

function parsePep508Requirement(line: string): { name: string; version: string } | null {
  const withoutComment = line.split("#")[0].trim();
  if (!withoutComment) return null;
  if (
    withoutComment.startsWith("-") ||
    withoutComment.startsWith("http://") ||
    withoutComment.startsWith("https://") ||
    withoutComment.startsWith("git+")
  ) {
    return null;
  }
  const withoutMarker = withoutComment.split(";")[0].trim();
  const m = withoutMarker.match(/^([A-Za-z0-9][A-Za-z0-9._-]*)(?:\[[^\]]+\])?\s*(.*)$/);
  if (!m) return null;
  const name = m[1];
  const version = (m[2] || "*").trim() || "*";
  return { name, version };
}

export function parseRequirementsTxt(
  content: string,
  filename = "requirements.txt",
): { components: DetectedComponent[]; summary: FileScanSummary; alerts: string[] } {
  const components: DetectedComponent[] = [];
  const alerts: string[] = [];
  const warnings: string[] = [];
  let totalEntries = 0;
  const seen = new Set<string>();

  for (const rawLine of content.split(/\r?\n/)) {
    const req = parsePep508Requirement(rawLine);
    if (!req) continue;
    totalEntries++;

    const sig = matchPackageSignature(req.name);
    if (!sig) continue;
    const dedupeKey = req.name.toLowerCase().replace(/_/g, "-");
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const securityFlags: string[] = [];
    if (req.version === "*" || !/[=<>~!]/.test(req.version)) {
      securityFlags.push("Unpinned Python AI dependency (reproducibility / SOC 2 CC8 risk)");
      alerts.push(`${filename}: ${req.name} has no version constraint`);
    }

    components.push({
      id: slugId(["py", req.name, filename]),
      name: sig.displayName,
      rawPackage: req.name,
      version: req.version,
      category: sig.category,
      vendor: sig.vendor,
      assumedRole: "Deployer",
      dataTransferProfile: sig.dataTransferProfile,
      riskTierHint: sig.riskTierHint,
      sourceFile: filename,
      sourceType: "requirements.txt",
      evidence: rawLine.trim(),
      doraCriticality: sig.doraCriticality,
      securityFlags,
      notes: sig.notes,
    });
  }

  return {
    components,
    alerts,
    summary: {
      filename,
      sourceType: "requirements.txt",
      totalEntriesInspected: totalEntries,
      aiComponentsFound: components.length,
      nonAiEntriesFiltered: Math.max(0, totalEntries - components.length),
      parseWarnings: warnings,
    },
  };
}

export function parsePyprojectToml(
  content: string,
  filename = "pyproject.toml",
): { components: DetectedComponent[]; summary: FileScanSummary; alerts: string[] } {
  const components: DetectedComponent[] = [];
  const alerts: string[] = [];
  const warnings: string[] = [];
  let totalEntries = 0;
  const seen = new Set<string>();

  const lines = content.split(/\r?\n/);
  let currentSection = "";
  let inDepsArray = false;

  const inspectPackage = (name: string, version: string, evidence: string) => {
    totalEntries++;
    const sig = matchPackageSignature(name);
    if (!sig) return;
    const dedupeKey = name.toLowerCase().replace(/_/g, "-");
    if (seen.has(dedupeKey)) return;
    seen.add(dedupeKey);

    const securityFlags: string[] = [];
    if (version === "*") {
      securityFlags.push("Unpinned Python AI dependency");
    }

    components.push({
      id: slugId(["toml", name, filename]),
      name: sig.displayName,
      rawPackage: name,
      version,
      category: sig.category,
      vendor: sig.vendor,
      assumedRole: "Deployer",
      dataTransferProfile: sig.dataTransferProfile,
      riskTierHint: sig.riskTierHint,
      sourceFile: filename,
      sourceType: "pyproject.toml",
      evidence,
      doraCriticality: sig.doraCriticality,
      securityFlags,
      notes: sig.notes,
    });
  };

  for (const rawLine of lines) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) continue;

    const sectionMatch = line.match(/^\[([^\]]+)\]$/);
    if (sectionMatch) {
      currentSection = sectionMatch[1].trim().toLowerCase();
      inDepsArray = false;
      continue;
    }

    // PEP 621 [project] dependencies = [...] or [project.optional-dependencies]
    if (
      currentSection === "project" ||
      currentSection === "project.optional-dependencies" ||
      currentSection === "dependency-groups"
    ) {
      if (/^(?:dependencies|[a-z0-9_-]+)\s*=\s*\[/i.test(line)) {
        const inlineStrings = line.match(/["']([^"']+)["']/g) || [];
        for (const str of inlineStrings) {
          const req = parsePep508Requirement(str.slice(1, -1));
          if (req) inspectPackage(req.name, req.version, `${currentSection}: ${str.slice(1, -1)}`);
        }
        inDepsArray = !line.includes("]");
        continue;
      }

      if (inDepsArray) {
        const inlineStrings = line.match(/["']([^"']+)["']/g) || [];
        for (const str of inlineStrings) {
          const req = parsePep508Requirement(str.slice(1, -1));
          if (req) inspectPackage(req.name, req.version, `${currentSection}: ${str.slice(1, -1)}`);
        }
        if (line.includes("]")) inDepsArray = false;
        continue;
      }
    }

    // Poetry [tool.poetry.dependencies] or [tool.poetry.group.*.dependencies]
    if (
      currentSection === "tool.poetry.dependencies" ||
      (currentSection.startsWith("tool.poetry.group.") && currentSection.endsWith(".dependencies")) ||
      currentSection === "tool.poetry.dev-dependencies"
    ) {
      const kv = line.match(/^([A-Za-z0-9][A-Za-z0-9._-]*)\s*=\s*(.+)$/);
      if (!kv) continue;
      const pkg = kv[1];
      if (pkg.toLowerCase() === "python") continue;
      let ver = "*";
      const qMatch = kv[2].match(/^["']([^"']+)["']/);
      const vObjMatch = kv[2].match(/version\s*=\s*["']([^"']+)["']/);
      if (qMatch) ver = qMatch[1];
      else if (vObjMatch) ver = vObjMatch[1];
      inspectPackage(pkg, ver, `${currentSection}.${pkg} = ${ver}`);
    }
  }

  return {
    components,
    alerts,
    summary: {
      filename,
      sourceType: "pyproject.toml",
      totalEntriesInspected: totalEntries,
      aiComponentsFound: components.length,
      nonAiEntriesFiltered: Math.max(0, totalEntries - components.length),
      parseWarnings: warnings,
    },
  };
}

function detectKnownVulnerableMcpPackage(
  args: string[],
): { pkg: string; version: string; cves: string; fixedIn: string } | null {
  for (const arg of args) {
    const m = arg.match(
      /^(@modelcontextprotocol\/server-filesystem|mcp-server-filesystem)@(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/i,
    );
    if (!m) continue;
    const [, pkg, majStr, minStr, patStr] = m;
    const major = Number(majStr);
    const minor = Number(minStr);
    const patch = Number(patStr);
    const isVulnerableZeroLine = major === 0 && (minor < 6 || (minor === 6 && patch < 4));
    const isVulnerableCalverLine =
      major >= 2024 && (major < 2025 || (major === 2025 && (minor < 7 || (minor === 7 && patch < 1))));
    if (isVulnerableZeroLine || isVulnerableCalverLine) {
      return {
        pkg,
        version: `${major}.${minor}.${patch}`,
        cves: "CVE-2025-53109, CVE-2025-53110",
        fixedIn: "@modelcontextprotocol/server-filesystem@2.4.3",
      };
    }
  }
  return null;
}

export function parseMcpJson(
  content: string,
  filename = "mcp.json",
): { components: DetectedComponent[]; summary: FileScanSummary; alerts: string[] } {
  const components: DetectedComponent[] = [];
  const alerts: string[] = [];
  const warnings: string[] = [];

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(stripJsonc(content)) as Record<string, unknown>;
  } catch (err) {
    warnings.push(`Invalid JSON in ${filename}: ${err instanceof Error ? err.message : "parse error"}`);
    return {
      components,
      alerts,
      summary: {
        filename,
        sourceType: "mcp.json",
        totalEntriesInspected: 0,
        aiComponentsFound: 0,
        nonAiEntriesFiltered: 0,
        parseWarnings: warnings,
      },
    };
  }

  const serversObj = (parsed.mcpServers ?? parsed.servers ?? {}) as Record<string, unknown>;
  if (!serversObj || typeof serversObj !== "object" || Array.isArray(serversObj)) {
    return {
      components,
      alerts,
      summary: {
        filename,
        sourceType: "mcp.json",
        totalEntriesInspected: 0,
        aiComponentsFound: 0,
        nonAiEntriesFiltered: 0,
        parseWarnings: warnings,
      },
    };
  }

  const entries = Object.entries(serversObj);
  for (const [serverName, rawCfg] of entries) {
    if (!rawCfg || typeof rawCfg !== "object") continue;
    const cfg = rawCfg as Record<string, unknown>;
    const command = typeof cfg.command === "string" ? cfg.command : "";
    const args = Array.isArray(cfg.args) ? cfg.args.map(String) : [];
    const url = typeof cfg.url === "string" ? cfg.url : typeof cfg.serverUrl === "string" ? cfg.serverUrl : "";
    const env = cfg.env && typeof cfg.env === "object" ? (cfg.env as Record<string, unknown>) : {};

    const securityFlags: string[] = [];
    const combined = `${serverName} ${command} ${args.join(" ")} ${url}`.toLowerCase();

    const isRemoteHttp = /^https?:\/\//i.test(url) && !/^https?:\/\/(?:localhost|127\.0\.0\.1)/i.test(url);
    const isPlainHttp = /^http:\/\//i.test(url) && !/^http:\/\/(?:localhost|127\.0\.0\.1)/i.test(url);

    if (isPlainHttp) {
      securityFlags.push("Unencrypted remote HTTP MCP endpoint (DORA / SOC 2 CC6 encryption risk)");
      alerts.push(`${filename} [${serverName}]: uses unencrypted remote HTTP MCP URL`);
    } else if (isRemoteHttp) {
      securityFlags.push("External remote MCP endpoint — verify DPA, auth, and DORA ICT vendor entry");
      alerts.push(`${filename} [${serverName}]: connects AI agent to external MCP host (${url})`);
    }

    if (command === "npx" && args.includes("-y")) {
      const pkgArg = args.find((a) => !a.startsWith("-")) || "";
      if (pkgArg && !/@\d+\.\d+/.test(pkgArg)) {
        securityFlags.push("Unpinned `npx -y` MCP server (supply-chain / SOC 2 CC8 risk)");
        alerts.push(`${filename} [${serverName}]: runs unpinned npx -y package "${pkgArg}"`);
      }
    }

    const knownVuln = detectKnownVulnerableMcpPackage(args);
    if (knownVuln) {
      securityFlags.push(
        `Known-CVE MCP package ${knownVuln.pkg}@${knownVuln.version} (${knownVuln.cves} — upgrade to ${knownVuln.fixedIn}; SOC 2 CC8 / EU AI Act Art. 15)`,
      );
      alerts.push(
        `${filename} [${serverName}]: uses known-vulnerable ${knownVuln.pkg}@${knownVuln.version} (${knownVuln.cves}) — upgrade to ${knownVuln.fixedIn}`,
      );
    }

    if (/(?:shell|bash|exec|terminal|filesystem|postgres|mysql|sqlite|github|stripe|slack)/.test(combined)) {
      securityFlags.push("Privileged tool surface (filesystem/DB/shell/SaaS) — require human-in-the-loop approval");
    }

    for (const [k, v] of Object.entries(env)) {
      if (typeof v === "string" && v.length >= 16 && !v.includes("${") && !/^your[-_]|^placeholder|^changeme/i.test(v)) {
        if (/(?:KEY|TOKEN|SECRET|PASSWORD|AUTH)/i.test(k)) {
          securityFlags.push(`Hardcoded credential in MCP env (${k})`);
          alerts.push(`${filename} [${serverName}]: potential hardcoded secret in env.${k}`);
        }
      }
    }

    const vendor = isRemoteHttp
      ? (() => {
          try {
            return new URL(url).hostname;
          } catch {
            return "External MCP Provider";
          }
        })()
      : "Local / Stdio MCP Server";

    components.push({
      id: slugId(["mcp", serverName, filename]),
      name: `MCP Server: ${serverName}`,
      rawPackage: url || [command, ...args].filter(Boolean).join(" ") || serverName,
      version: isRemoteHttp ? "remote" : "stdio",
      category: "mcp-server",
      vendor,
      assumedRole: "Deployer",
      dataTransferProfile: isRemoteHttp ? "External MCP Endpoint" : "Local/Zero-Egress",
      riskTierHint: "Transparency",
      sourceFile: filename,
      sourceType: "mcp.json",
      evidence: url ? `url=${url}` : `${command} ${args.join(" ")}`.trim(),
      doraCriticality: isRemoteHttp ? "Critical" : "Important",
      securityFlags,
      notes: isRemoteHttp
        ? "External Model Context Protocol server; audit data egress and tool execution scope."
        : "Local Model Context Protocol server exposing tools/context to AI agents.",
    });
  }

  return {
    components,
    alerts,
    summary: {
      filename,
      sourceType: "mcp.json",
      totalEntriesInspected: entries.length,
      aiComponentsFound: components.length,
      nonAiEntriesFiltered: 0,
      parseWarnings: warnings,
    },
  };
}

interface ParsedComposeService {
  name: string;
  image: string;
  ports: string[];
  volumes: string[];
  envVars: Array<{ key: string; value: string }>;
}

function parseComposeServices(content: string): ParsedComposeService[] {
  const lines = content.split(/\r?\n/);
  const services: ParsedComposeService[] = [];
  let inServices = false;
  let servicesIndent = -1;
  let currentService: ParsedComposeService | null = null;
  let serviceIndent = -1;
  let currentBlock: "" | "ports" | "volumes" | "environment" = "";

  for (const rawLine of lines) {
    const stripped = rawLine.replace(/#.*$/, "");
    if (!stripped.trim()) continue;

    const indent = stripped.search(/\S/);
    const trimmed = stripped.trim();

    if (!inServices) {
      if (/^services\s*:\s*$/.test(trimmed)) {
        inServices = true;
        servicesIndent = indent;
      }
      continue;
    }

    // Left services block
    if (indent <= servicesIndent && /^[A-Za-z0-9_-]+\s*:/.test(trimmed)) {
      inServices = false;
      continue;
    }

    // New service definition
    if (serviceIndent === -1 || indent === serviceIndent) {
      const svcMatch = trimmed.match(/^([A-Za-z0-9._-]+)\s*:\s*$/);
      if (svcMatch) {
        serviceIndent = indent;
        currentService = {
          name: svcMatch[1],
          image: "",
          ports: [],
          volumes: [],
          envVars: [],
        };
        services.push(currentService);
        currentBlock = "";
        continue;
      }
    }

    if (!currentService) continue;

    // Service-level keys
    const keyMatch = trimmed.match(/^([a-zA-Z0-9_-]+)\s*:\s*(.*)$/);
    if (keyMatch && indent > serviceIndent && !trimmed.startsWith("-")) {
      const key = keyMatch[1].toLowerCase();
      const val = keyMatch[2].trim().replace(/^["']|["']$/g, "");
      if (key === "image") {
        currentService.image = val;
        currentBlock = "";
      } else if (key === "ports" || key === "volumes" || key === "environment") {
        currentBlock = key;
      } else if (currentBlock === "environment" && indent >= serviceIndent + 4) {
        currentService.envVars.push({ key: keyMatch[1], value: val });
      } else {
        currentBlock = "";
      }
      continue;
    }

    // List items under ports / volumes / environment
    if (trimmed.startsWith("- ")) {
      const item = trimmed.slice(2).trim().replace(/^["']|["']$/g, "");
      if (currentBlock === "ports") {
        currentService.ports.push(item);
      } else if (currentBlock === "volumes") {
        currentService.volumes.push(item);
      } else if (currentBlock === "environment") {
        const eqIdx = item.indexOf("=");
        if (eqIdx > 0) {
          currentService.envVars.push({
            key: item.slice(0, eqIdx).trim(),
            value: item.slice(eqIdx + 1).trim(),
          });
        } else {
          currentService.envVars.push({ key: item, value: "" });
        }
      }
    }
  }

  return services;
}

export function parseDockerCompose(
  content: string,
  filename = "docker-compose.yml",
): { components: DetectedComponent[]; summary: FileScanSummary; alerts: string[] } {
  const services = parseComposeServices(content);
  const components: DetectedComponent[] = [];
  const alerts: string[] = [];
  const warnings: string[] = [];

  for (const svc of services) {
    const imgSig = DOCKER_IMAGE_SIGNATURES.find((sig) => sig.match.test(svc.image));
    const matchedEnvSigs = svc.envVars
      .map((ev) => ({
        ev,
        sig: AI_ENV_VAR_SIGNATURES.find((s) => s.pattern.test(ev.key)),
      }))
      .filter((x): x is { ev: { key: string; value: string }; sig: (typeof AI_ENV_VAR_SIGNATURES)[number] } => Boolean(x.sig));

    const hasDockerSock = svc.volumes.some((v) => v.includes("/var/run/docker.sock"));
    const exposedPublicPorts = svc.ports.filter(
      (p) => !p.startsWith("127.0.0.1:") && !p.startsWith("localhost:") && /^\d+:|^0\.0\.0\.0:/.test(p),
    );

    if (imgSig) {
      const securityFlags: string[] = [];
      if (hasDockerSock) {
        securityFlags.push("Mounts /var/run/docker.sock (critical host container-escape risk)");
        alerts.push(`${filename} [${svc.name}]: mounts /var/run/docker.sock`);
      }
      if (exposedPublicPorts.length > 0) {
        securityFlags.push(`Publicly exposed port binding (${exposedPublicPorts.join(", ")}) — bind to 127.0.0.1`);
        alerts.push(`${filename} [${svc.name}]: exposes AI/vector service publicly on ${exposedPublicPorts.join(", ")}`);
      }
      if (!svc.image.includes(":") || svc.image.endsWith(":latest")) {
        securityFlags.push("Unpinned container tag (:latest) — pin digest or version for SOC 2 CC8");
      }

      components.push({
        id: slugId(["dkr", svc.name, filename]),
        name: `${imgSig.displayName} (${svc.name})`,
        rawPackage: svc.image,
        version: svc.image.includes(":") ? svc.image.split(":").slice(1).join(":") : "latest",
        category: imgSig.category,
        vendor: imgSig.vendor,
        assumedRole: "Deployer",
        dataTransferProfile: imgSig.dataTransferProfile,
        riskTierHint: imgSig.riskTierHint,
        sourceFile: filename,
        sourceType: "docker-compose.yml",
        evidence: `service.${svc.name}.image: ${svc.image}`,
        doraCriticality: imgSig.doraCriticality,
        securityFlags,
        notes: imgSig.notes,
      });
    }

    for (const { ev, sig } of matchedEnvSigs) {
      const securityFlags: string[] = [];
      if (ev.value && !ev.value.includes("${") && ev.value.length >= 12 && !/^changeme|^replace|^your_/i.test(ev.value)) {
        securityFlags.push(`Hardcoded API key in compose environment (${ev.key})`);
        alerts.push(`${filename} [${svc.name}]: hardcoded ${ev.key} detected`);
      }
      if (hasDockerSock && !imgSig) {
        securityFlags.push("Service with AI credentials mounts /var/run/docker.sock");
        alerts.push(`${filename} [${svc.name}]: AI-connected service mounts /var/run/docker.sock`);
      }

      components.push({
        id: slugId(["dkr-env", svc.name, ev.key, filename]),
        name: `${sig.displayName} (${svc.name})`,
        rawPackage: ev.key,
        version: "env",
        category: "llm-provider",
        vendor: sig.vendor,
        assumedRole: "Deployer",
        dataTransferProfile: sig.dataTransferProfile,
        riskTierHint: "Transparency",
        sourceFile: filename,
        sourceType: "docker-compose.yml",
        evidence: `service.${svc.name}.environment: ${ev.key}`,
        doraCriticality: "Critical",
        securityFlags,
        notes: `Detected AI provider credentials injected into Docker service "${svc.name}".`,
      });
    }
  }

  return {
    components,
    alerts,
    summary: {
      filename,
      sourceType: "docker-compose.yml",
      totalEntriesInspected: services.length,
      aiComponentsFound: components.length,
      nonAiEntriesFiltered: Math.max(0, services.length - new Set(components.map((c) => c.evidence.split(".")[1])).size),
      parseWarnings: warnings,
    },
  };
}

export function scanFiles(files: ScanInputFile[]): StackScanResult {
  const summaries: FileScanSummary[] = [];
  const allComponents: DetectedComponent[] = [];
  const allAlerts: string[] = [];

  for (const file of files) {
    if (!file.content || !file.content.trim()) continue;
    const type = file.type ?? detectFileType(file.filename, file.content);
    let res: { components: DetectedComponent[]; summary: FileScanSummary; alerts: string[] };

    switch (type) {
      case "package.json":
        res = parsePackageJson(file.content, file.filename);
        break;
      case "requirements.txt":
        res = parseRequirementsTxt(file.content, file.filename);
        break;
      case "pyproject.toml":
        res = parsePyprojectToml(file.content, file.filename);
        break;
      case "mcp.json":
        res = parseMcpJson(file.content, file.filename);
        break;
      case "docker-compose.yml":
        res = parseDockerCompose(file.content, file.filename);
        break;
    }

    summaries.push(res.summary);
    allComponents.push(...res.components);
    allAlerts.push(...res.alerts);
  }

  const totalEntriesInspected = summaries.reduce((acc, s) => acc + s.totalEntriesInspected, 0);
  const documentedNegativesCount = summaries.reduce((acc, s) => acc + s.nonAiEntriesFiltered, 0);

  return {
    filesScanned: summaries,
    components: allComponents,
    totalEntriesInspected,
    documentedNegativesCount,
    securityAlerts: Array.from(new Set(allAlerts)),
  };
}
