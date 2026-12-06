export type SourceFileType =
  | "package.json"
  | "requirements.txt"
  | "pyproject.toml"
  | "mcp.json"
  | "docker-compose.yml";

export type ComponentCategory =
  | "llm-provider"
  | "agent-orchestration"
  | "vector-database"
  | "local-inference"
  | "mcp-server"
  | "ai-service"
  | "multimodal-ai";

export type AiRole = "deployer" | "provider";

export type RiskTier =
  | "Prohibited (Art. 5)"
  | "High-Risk (Annex III)"
  | "Transparency (Art. 50 — Active)"
  | "Minimal Risk";

export type DoraCriticality = "Critical" | "Important" | "Standard";

export interface DetectedComponent {
  id: string;
  name: string;
  rawPackage: string;
  version: string;
  category: ComponentCategory;
  vendor: string;
  assumedRole: "Deployer" | "Provider";
  dataTransferProfile:
    | "US/Non-EU Cloud API"
    | "EU/Self-Hosted"
    | "Local/Zero-Egress"
    | "External MCP Endpoint"
    | "Configurable Cloud";
  riskTierHint: "Prohibited" | "High-Risk" | "Transparency" | "Minimal";
  sourceFile: string;
  sourceType: SourceFileType;
  evidence: string;
  doraCriticality: DoraCriticality;
  securityFlags: string[];
  notes: string;
}

export interface ScanInputFile {
  filename: string;
  content: string;
  type?: SourceFileType;
}

export interface FileScanSummary {
  filename: string;
  sourceType: SourceFileType;
  totalEntriesInspected: number;
  aiComponentsFound: number;
  nonAiEntriesFiltered: number;
  parseWarnings: string[];
}

export interface StackScanResult {
  filesScanned: FileScanSummary[];
  components: DetectedComponent[];
  totalEntriesInspected: number;
  documentedNegativesCount: number;
  securityAlerts: string[];
}

export type SectorType =
  | "general-saas"
  | "financial-services"
  | "healthcare"
  | "hr-recruitment"
  | "education"
  | "critical-infrastructure"
  | "law-enforcement"
  | "public-sector";

export type AnnexIIIUseCase =
  | "none"
  | "biometrics"
  | "employment-hr"
  | "credit-scoring"
  | "education-grading"
  | "essential-services"
  | "critical-infra"
  | "law-enforcement";

export type ProhibitedPractice =
  | "none"
  | "subliminal-manipulation"
  | "social-scoring"
  | "untargeted-facial-scraping"
  | "workplace-emotion-inference"
  | "biometric-categorization-sensitive"
  | "omnibus-dec2026-prohibited";

export interface QuestionnaireInput {
  projectName?: string;
  sector: SectorType;
  userFacingChatbot: boolean;
  generatesSyntheticContent: boolean;
  annexIIIUseCase: AnnexIIIUseCase;
  prohibitedPractice: ProhibitedPractice;
  role: AiRole;
  annualTurnoverEur: number;
  isSmeOrStartup: boolean;
  servesEuFinancialEntities: boolean;
}

export interface FineCalculation {
  tierLabel: RiskTier;
  fixedCapEur: number;
  percentCap: number;
  turnoverPercentEur: number;
  applicableCapEur: number;
  standardEnterpriseCapEur: number;
  smeSavingsEur: number;
  ruleApplied:
    | "Art. 99(6) SME/Startup Protective Minimum"
    | "Art. 99 Standard Enterprise Maximum";
  legalBasis: string;
}

export interface MilestoneStatus {
  id: string;
  title: string;
  date: string;
  status: "ACTIVE" | "EXPIRED_GRACE" | "DEFERRED_OMNIBUS";
  regulationRef: string;
  summary: string;
}

export interface GapItem {
  id: string;
  priority: "P0" | "P1" | "P2";
  framework: "EU AI Act" | "DORA" | "SOC 2";
  controlRef: string;
  title: string;
  action: string;
  dueDate: string;
}

export interface DoraRegisterEntry {
  vendor: string;
  componentName: string;
  serviceCategory: string;
  criticality: DoraCriticality;
  dataTransferProfile: string;
  sourceFile: string;
  exitStrategyRequired: boolean;
  incidentSlaRequirement: string;
  contractualClauses: string;
}

export interface Soc2ControlMapping {
  soc2Control: string;
  soc2Domain: string;
  euAiActRef: string;
  doraRef: string;
  iso42001Ref: string;
  status: "Gap" | "Review Required" | "Baseline Ready";
  evidenceArtifact: string;
}

export interface ComplianceReport {
  toolVersion: string;
  projectName: string;
  generatedAtUtc: string;
  telemetryBytesSent: 0;
  disclaimer: string;
  scan: StackScanResult;
  questionnaire: QuestionnaireInput;
  classification: {
    riskTier: RiskTier;
    rationale: string;
    activeObligationsNow: string[];
    deferredObligations: string[];
    article50Applicable: boolean;
    article4Applicable: boolean;
  };
  fineCalculation: FineCalculation;
  milestones: MilestoneStatus[];
  readinessScore: {
    overall: number;
    euAiAct: number;
    dora: number;
    soc2: number;
  };
  gaps: GapItem[];
  doraRegister: DoraRegisterEntry[];
  soc2Crosswalk: Soc2ControlMapping[];
}

export interface AuditorPackOptions {
  clientName?: string;
  organizationName?: string;
  licenseKeyMasked?: string;
}

export interface GeneratedPackFile {
  path: string;
  content: string;
  sha256: string;
}

export interface GeneratedAuditorPack {
  files: GeneratedPackFile[];
  manifestContent: string;
  manifestSha256: string;
  generatedAtUtc: string;
}
