import { calculateArticle99Fine, classifyEuAiAct, OMNIBUS_MILESTONES } from "./euAiActOmnibus";
import type {
  ComplianceReport,
  DoraRegisterEntry,
  GapItem,
  QuestionnaireInput,
  Soc2ControlMapping,
  StackScanResult,
} from "../types";

export const TOOL_VERSION = "1.1.1";
export const LEGAL_DISCLAIMER =
  "Engineering readiness & evidence automation toolkit — not legal advice or formal legal certification. Validate final regulatory filings with qualified EU legal counsel.";

export function buildDoraRegister(
  scan: StackScanResult,
  servesEuFinancialEntities: boolean,
): DoraRegisterEntry[] {
  const entries: DoraRegisterEntry[] = [];
  const seen = new Set<string>();

  for (const comp of scan.components) {
    const key = `${comp.vendor.toLowerCase()}::${comp.rawPackage.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const isExternalCloud =
      comp.dataTransferProfile === "US/Non-EU Cloud API" ||
      comp.dataTransferProfile === "External MCP Endpoint" ||
      comp.dataTransferProfile === "Configurable Cloud";

    const criticality =
      servesEuFinancialEntities && isExternalCloud && comp.doraCriticality === "Important"
        ? "Critical"
        : comp.doraCriticality;

    entries.push({
      vendor: comp.vendor,
      componentName: comp.name,
      serviceCategory: comp.category,
      criticality,
      dataTransferProfile: comp.dataTransferProfile,
      sourceFile: comp.sourceFile,
      exitStrategyRequired: criticality === "Critical",
      incidentSlaRequirement:
        criticality === "Critical"
          ? "Major ICT incident notification <= 4h initial / <= 72h intermediate (DORA Art. 19 & Art. 30)"
          : "Standard security incident notice <= 24h",
      contractualClauses: isExternalCloud
        ? "DORA Art. 30(2)-(3): EU/SCC transfer clause, audit access right, sub-processor list, termination & data-portability exit plan"
        : "Self-hosted/Local: document patching cadence, SBOM/AI-BOM pinning, and backup/recovery RPO/RTO",
    });
  }

  return entries;
}

export function buildSoc2Crosswalk(
  scan: StackScanResult,
  classificationTier: string,
  hasDoraVendors: boolean,
): Soc2ControlMapping[] {
  const hasUnpinned = scan.components.some((c) =>
    c.securityFlags.some((f) => /unpinned|latest/i.test(f)),
  );
  const hasSecretsOrHttp = scan.components.some((c) =>
    c.securityFlags.some((f) => /hardcoded|unencrypted|docker\.sock|publicly exposed|known-cve/i.test(f)),
  );

  return [
    {
      soc2Control: "CC6.1 / CC6.6",
      soc2Domain: "Logical Access & Network Boundaries",
      euAiActRef: "Art. 15 (Accuracy, Robustness & Cybersecurity)",
      doraRef: "Art. 9 (Protection & Prevention)",
      iso42001Ref: "A.6.2.6 / A.7.4",
      status: hasSecretsOrHttp ? "Gap" : "Review Required",
      evidenceArtifact: "MCP/Docker boundary hardening log + zero-hardcoded-key policy",
    },
    {
      soc2Control: "CC7.2 / CC7.3",
      soc2Domain: "System Monitoring & Incident Response",
      euAiActRef: "Art. 12 & Art. 73 (Logging & Serious Incident Reporting)",
      doraRef: "Art. 17–19 (ICT Incident Management & Reporting)",
      iso42001Ref: "Clause 9.1 / A.9.3",
      status: scan.components.length > 0 ? "Review Required" : "Baseline Ready",
      evidenceArtifact: "LLM trace retention policy + 4h/72h DORA incident runbook",
    },
    {
      soc2Control: "CC8.1",
      soc2Domain: "Change Management (Models, Prompts & AI SDKs)",
      euAiActRef: "Art. 11 & Annex IV (Technical Docs & Version Traceability)",
      doraRef: "Art. 8–10 (ICT Asset & Change Control)",
      iso42001Ref: "Clause 6.3 / A.6.2.5",
      status: hasUnpinned ? "Gap" : "Review Required",
      evidenceArtifact: "01-ai-bom-cyclonedx.json + SHA-256 sealed MANIFEST.sha256",
    },
    {
      soc2Control: "CC9.2",
      soc2Domain: "Vendor & Business Partner Risk Management",
      euAiActRef: "Art. 25–26 (AI Value-Chain & Deployer Responsibilities)",
      doraRef: "Art. 28–30 (ICT Third-Party Risk & Register of Information)",
      iso42001Ref: "A.10.2 / A.10.3 (Suppliers & Customers)",
      status: hasDoraVendors ? "Review Required" : "Baseline Ready",
      evidenceArtifact: "04-dora-ict-third-party-register.csv + Vendor DPA/Exit Matrix",
    },
    {
      soc2Control: "CC2.2 / CC2.3",
      soc2Domain: "Internal & External Communication (Transparency)",
      euAiActRef: "Art. 4 (AI Literacy) & Art. 50 (User Transparency)",
      doraRef: "Art. 14 (Crisis Communication)",
      iso42001Ref: "Clause 7.3–7.4 / A.8.2",
      status: classificationTier.includes("Minimal") ? "Baseline Ready" : "Gap",
      evidenceArtifact: "02-eu-ai-act-annex-iv-and-art50.md + 03-article-4-ai-literacy-log.md",
    },
  ];
}

export function evaluateCompliance(
  scan: StackScanResult,
  questionnaire: QuestionnaireInput,
  nowIso: string = new Date().toISOString(),
): ComplianceReport {
  const classification = classifyEuAiAct(questionnaire, scan);
  const fineCalculation = calculateArticle99Fine(
    classification.riskTier,
    questionnaire.annualTurnoverEur,
    questionnaire.isSmeOrStartup,
  );
  const doraRegister = buildDoraRegister(scan, questionnaire.servesEuFinancialEntities);
  const soc2Crosswalk = buildSoc2Crosswalk(scan, classification.riskTier, doraRegister.length > 0);

  const gaps: GapItem[] = [];

  if (classification.riskTier === "Prohibited (Art. 5)") {
    gaps.push({
      id: "GAP-EU-001",
      priority: "P0",
      framework: "EU AI Act",
      controlRef: "Art. 5 / Reg. 2026/1744",
      title: "Prohibited AI Practice Flagged",
      action:
        "Halt EU release of the flagged capability immediately and redesign with legal counsel to remove prohibited functionality.",
      dueDate: "Immediate (In Force)",
    });
  }

  if (classification.article50Applicable) {
    gaps.push({
      id: "GAP-EU-050",
      priority: "P0",
      framework: "EU AI Act",
      controlRef: "Art. 50(1)-(4)",
      title: "Publish User-Facing Article 50 Transparency Notice & Machine-Readable Marking",
      action:
        "Display a clear AI interaction disclosure in the UI and embed detectable provenance metadata (C2PA / JSON header / watermark) on synthetic outputs (legacy grace ended 2026-12-02).",
      dueDate: "Immediate (Active since 2026-08-02)",
    });
  }

  if (classification.article4Applicable) {
    gaps.push({
      id: "GAP-EU-004",
      priority: "P1",
      framework: "EU AI Act",
      controlRef: "Art. 4",
      title: "Document Staff AI Literacy Policy & Training Log",
      action:
        "Maintain an approved internal AI usage policy and annual team sign-off log (03-article-4-ai-literacy-log.md).",
      dueDate: "Immediate (Active since 2025-02-02)",
    });
  }

  if (classification.riskTier === "High-Risk (Annex III)") {
    gaps.push({
      id: "GAP-EU-III",
      priority: "P1",
      framework: "EU AI Act",
      controlRef: "Annex III / Annex IV (Omnibus 2026/1744)",
      title: "Assemble Annex IV Technical Documentation & Human Oversight Design",
      action:
        "Complete system architecture, dataset governance, Art. 9 risk register, and Art. 14 human oversight procedures ahead of the Omnibus 2027-12-02 enforcement date.",
      dueDate: "2027-12-02 (Omnibus Deferred)",
    });
  }

  const externalVendors = doraRegister.filter(
    (e) =>
      e.dataTransferProfile === "US/Non-EU Cloud API" ||
      e.dataTransferProfile === "External MCP Endpoint" ||
      e.dataTransferProfile === "Configurable Cloud",
  );
  if (externalVendors.length > 0) {
    gaps.push({
      id: "GAP-DORA-028",
      priority: questionnaire.servesEuFinancialEntities ? "P0" : "P1",
      framework: "DORA",
      controlRef: "Reg. (EU) 2022/2554 Art. 28–30",
      title: `Register ${externalVendors.length} External AI/ICT Third-Party Vendor(s) & Exit Plan`,
      action:
        "Export the DORA ICT Third-Party Register CSV, verify DPAs/SCCs for non-EU API transfers, and document model fallback/exit strategy.",
      dueDate: questionnaire.servesEuFinancialEntities
        ? "Immediate (DORA In Force since Jan 2025)"
        : "Before next Enterprise RFP",
    });
  }

  if (scan.securityAlerts.length > 0) {
    gaps.push({
      id: "GAP-SOC2-CC6-CC8",
      priority: "P0",
      framework: "SOC 2",
      controlRef: "CC6.1 / CC8.1",
      title: `Remediate ${scan.securityAlerts.length} Stack Hardening & Version-Pinning Alert(s)`,
      action:
        "Pin unpinned AI SDKs/containers, eliminate hardcoded API keys, bind AI containers to 127.0.0.1, and avoid unencrypted remote MCP endpoints.",
      dueDate: "Immediate",
    });
  } else if (scan.components.length > 0) {
    gaps.push({
      id: "GAP-SOC2-CC8",
      priority: "P2",
      framework: "SOC 2",
      controlRef: "CC8.1 / CC9.2",
      title: "Seal AI-BOM & Vendor Matrix with SHA-256 Audit Manifest",
      action:
        "Run complyproof-cli in CI on every release to archive a timestamped, SHA-256 verified AI-BOM + SOC 2 crosswalk for enterprise audits.",
      dueDate: "Next Release Cycle",
    });
  }

  // Deterministic transparent readiness scoring (0–100)
  let euScore = 88;
  if (classification.riskTier === "Prohibited (Art. 5)") euScore = 15;
  else if (classification.riskTier === "High-Risk (Annex III)") euScore = 48;
  else if (classification.riskTier === "Transparency (Art. 50 — Active)") euScore = 62;
  else if (scan.components.length === 0) euScore = 92;

  let doraScore = 90;
  doraScore -= Math.min(40, externalVendors.length * 10);
  if (questionnaire.servesEuFinancialEntities && externalVendors.length > 0) {
    doraScore -= 12;
  }
  doraScore = Math.max(20, doraScore);

  let soc2Score = 88;
  soc2Score -= Math.min(45, scan.securityAlerts.length * 15);
  if (scan.components.length > 0) soc2Score -= 8; // baseline evidence generation needed
  soc2Score = Math.max(20, soc2Score);

  const overall = Math.round(euScore * 0.45 + doraScore * 0.3 + soc2Score * 0.25);

  return {
    toolVersion: TOOL_VERSION,
    projectName: questionnaire.projectName?.trim() || "Local AI Stack",
    generatedAtUtc: nowIso,
    telemetryBytesSent: 0,
    disclaimer: LEGAL_DISCLAIMER,
    scan,
    questionnaire,
    classification,
    fineCalculation,
    milestones: OMNIBUS_MILESTONES,
    readinessScore: {
      overall,
      euAiAct: euScore,
      dora: doraScore,
      soc2: soc2Score,
    },
    gaps,
    doraRegister,
    soc2Crosswalk,
  };
}
