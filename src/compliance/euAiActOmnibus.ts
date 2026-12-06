import type {
  FineCalculation,
  MilestoneStatus,
  QuestionnaireInput,
  RiskTier,
  StackScanResult,
} from "../types";

export const OMNIBUS_MILESTONES: MilestoneStatus[] = [
  {
    id: "art4-art5",
    title: "Art. 4 AI Literacy & Art. 5 Prohibited AI Practices",
    date: "2025-02-02",
    status: "ACTIVE",
    regulationRef: "Reg. (EU) 2024/1689 Art. 4 & Art. 5",
    summary: "Mandatory staff AI literacy and ban on unacceptable-risk AI practices are in force.",
  },
  {
    id: "gpai-chapter-v",
    title: "GPAI Model Governance Obligations",
    date: "2025-08-02",
    status: "ACTIVE",
    regulationRef: "Reg. (EU) 2024/1689 Chapter V",
    summary: "General-purpose AI model obligations apply to model providers and downstream integrators.",
  },
  {
    id: "omnibus-2026-1744",
    title: "Digital Omnibus on AI Entered into Force",
    date: "2026-07-27",
    status: "ACTIVE",
    regulationRef: "Reg. (EU) 2026/1744 (OJEU 2026-07-24)",
    summary: "Deferred Annex III High-Risk deadline to 2027-12-02 while preserving Art. 50 enforcement.",
  },
  {
    id: "art50-transparency",
    title: "Article 50 Transparency Obligations",
    date: "2026-08-02",
    status: "ACTIVE",
    regulationRef: "Reg. (EU) 2024/1689 Art. 50",
    summary: "Direct user-facing AI interaction notices and synthetic content disclosures are actively enforced.",
  },
  {
    id: "art50-grace-expired",
    title: "Legacy Synthetic Marking Grace Expired & 2 Omnibus Prohibitions Active",
    date: "2026-12-02",
    status: "EXPIRED_GRACE",
    regulationRef: "Reg. (EU) 2026/1744 & Art. 50(2)",
    summary: "Grace period for machine-readable marking (e.g. C2PA / metadata) on legacy generative systems ended on 2 Dec 2026.",
  },
  {
    id: "annex-iii-high-risk",
    title: "Annex III High-Risk AI Systems (Deferred by Omnibus)",
    date: "2027-12-02",
    status: "DEFERRED_OMNIBUS",
    regulationRef: "Reg. (EU) 2026/1744 amending Art. 113",
    summary: "HR, credit scoring, education, biometrics, and essential-services High-Risk controls deferred to 2 Dec 2027.",
  },
  {
    id: "annex-i-product-safety",
    title: "Annex I Product-Embedded High-Risk AI Systems",
    date: "2028-08-02",
    status: "DEFERRED_OMNIBUS",
    regulationRef: "Reg. (EU) 2024/1689 Annex I & Art. 113",
    summary: "AI embedded in regulated physical safety products (medical devices, machinery, aviation).",
  },
];

export function calculateArticle99Fine(
  riskTier: RiskTier,
  annualTurnoverEur: number,
  isSmeOrStartup: boolean,
): FineCalculation {
  const safeTurnover = Number.isFinite(annualTurnoverEur) && annualTurnoverEur > 0 ? annualTurnoverEur : 0;

  let fixedCapEur: number;
  let percentCap: number;
  let legalBasis: string;

  switch (riskTier) {
    case "Prohibited (Art. 5)":
      fixedCapEur = 35_000_000;
      percentCap = 0.07;
      legalBasis = "EU AI Act Art. 99(3) — Prohibited AI practices (up to €35M or 7% global annual turnover)";
      break;
    case "High-Risk (Annex III)":
      fixedCapEur = 15_000_000;
      percentCap = 0.03;
      legalBasis = "EU AI Act Art. 99(4) — High-Risk obligations (up to €15M or 3% global annual turnover)";
      break;
    case "Transparency (Art. 50 — Active)":
      fixedCapEur = 15_000_000;
      percentCap = 0.03;
      legalBasis = "EU AI Act Art. 99(4)(g) — Article 50 transparency obligations (up to €15M or 3% global annual turnover)";
      break;
    case "Minimal Risk":
    default:
      fixedCapEur = 7_500_000;
      percentCap = 0.01;
      legalBasis = "EU AI Act Art. 99(5) — Incorrect/misleading info to authorities only (up to €7.5M or 1% turnover); Minimal Risk itself carries €0 baseline fine";
      break;
  }

  const turnoverPercentEur = Math.round(safeTurnover * percentCap);
  const standardEnterpriseCapEur = Math.max(fixedCapEur, turnoverPercentEur);
  const applicableCapEur = isSmeOrStartup
    ? Math.min(fixedCapEur, turnoverPercentEur)
    : standardEnterpriseCapEur;
  const smeSavingsEur = isSmeOrStartup
    ? Math.max(0, standardEnterpriseCapEur - applicableCapEur)
    : 0;

  return {
    tierLabel: riskTier,
    fixedCapEur,
    percentCap,
    turnoverPercentEur,
    applicableCapEur,
    standardEnterpriseCapEur,
    smeSavingsEur,
    ruleApplied: isSmeOrStartup
      ? "Art. 99(6) SME/Startup Protective Minimum"
      : "Art. 99 Standard Enterprise Maximum",
    legalBasis: isSmeOrStartup
      ? `${legalBasis}; Art. 99(6) caps SME/startup fines at whichever amount is LOWER.`
      : `${legalBasis}; large enterprise cap uses whichever amount is HIGHER.`,
  };
}

export function classifyEuAiAct(
  questionnaire: QuestionnaireInput,
  scan: StackScanResult,
): {
  riskTier: RiskTier;
  rationale: string;
  activeObligationsNow: string[];
  deferredObligations: string[];
  article50Applicable: boolean;
  article4Applicable: boolean;
} {
  const hasAiComponents = scan.components.length > 0;
  const hasMultimodalOrGenAi = scan.components.some(
    (c) =>
      c.category === "llm-provider" ||
      c.category === "multimodal-ai" ||
      c.category === "agent-orchestration" ||
      c.category === "local-inference",
  );

  const article4Applicable = hasAiComponents || questionnaire.userFacingChatbot || questionnaire.generatesSyntheticContent || questionnaire.annexIIIUseCase !== "none";
  const article50Applicable =
    questionnaire.userFacingChatbot ||
    questionnaire.generatesSyntheticContent ||
    scan.components.some((c) => c.category === "multimodal-ai");

  const activeObligationsNow: string[] = [];
  const deferredObligations: string[] = [];

  if (article4Applicable) {
    activeObligationsNow.push(
      "Art. 4 AI Literacy (ACTIVE since 2025-02-02): maintain documented AI usage guidance & staff training log.",
    );
  }

  if (questionnaire.prohibitedPractice !== "none") {
    activeObligationsNow.unshift(
      `Art. 5 Prohibited Practice (${questionnaire.prohibitedPractice}) — ACTIVE NOW: must immediately cease or redesign the prohibited capability before EU deployment.`,
    );
    return {
      riskTier: "Prohibited (Art. 5)",
      rationale: `Selected practice "${questionnaire.prohibitedPractice}" falls under Art. 5 / Digital Omnibus (Reg. 2026/1744) prohibited AI practices, which are actively enforceable now.`,
      activeObligationsNow,
      deferredObligations,
      article50Applicable,
      article4Applicable: true,
    };
  }

  if (article50Applicable) {
    activeObligationsNow.push(
      "Art. 50(1) Interactive AI Notice (ACTIVE since 2026-08-02): inform natural persons clearly that they are interacting with an AI system.",
    );
    if (questionnaire.generatesSyntheticContent || scan.components.some((c) => c.category === "multimodal-ai")) {
      activeObligationsNow.push(
        "Art. 50(2)/(4) Machine-Readable Marking & Deepfake Disclosure (LEGACY GRACE EXPIRED 2026-12-02): embed detectable provenance metadata (e.g. C2PA / watermark) and label synthetic audio/image/video/text.",
      );
    }
  }

  if (questionnaire.annexIIIUseCase !== "none") {
    deferredObligations.push(
      `Annex III High-Risk (${questionnaire.annexIIIUseCase}) — Deferred by Digital Omnibus (Reg. 2026/1744) to 2027-12-02: prepare Annex IV technical documentation, Art. 9 risk management, Art. 14 human oversight, and Art. 12 logging.`,
    );
    if (questionnaire.role === "provider") {
      deferredObligations.push(
        "Art. 16 / Art. 43 Provider Conformity Assessment & EU Database Registration (due 2027-12-02).",
      );
    } else {
      deferredObligations.push(
        "Art. 26 / Art. 27 Deployer Monitoring, Workplace Notice & Fundamental Rights Impact Assessment (where applicable, due 2027-12-02).",
      );
    }

    return {
      riskTier: "High-Risk (Annex III)",
      rationale: `Use case "${questionnaire.annexIIIUseCase}" maps to EU AI Act Annex III High-Risk. Under Digital Omnibus Reg. (EU) 2026/1744, full Annex III enforcement is deferred until 2027-12-02, while Art. 4 and applicable Art. 50 transparency rules are enforceable today.`,
      activeObligationsNow,
      deferredObligations,
      article50Applicable,
      article4Applicable: true,
    };
  }

  if (article50Applicable || hasMultimodalOrGenAi) {
    if (!article50Applicable && hasMultimodalOrGenAi) {
      activeObligationsNow.push(
        "Verify whether detected generative AI/LLM components face EU end-users; if purely internal/back-office, record a Documented-Negative Art. 50 rationale.",
      );
    }
    return {
      riskTier: "Transparency (Art. 50 — Active)",
      rationale: article50Applicable
        ? "System exposes user-facing AI interaction or synthetic content generation subject to EU AI Act Article 50 (active since 2026-08-02; legacy marking grace period ended 2026-12-02)."
        : "Generative AI / LLM components were detected in the local stack. Confirm whether outputs reach end-users under Article 50 or record a Documented-Negative exemption.",
      activeObligationsNow,
      deferredObligations,
      article50Applicable: true,
      article4Applicable: true,
    };
  }

  activeObligationsNow.push(
    "Record a Documented-Negative AI Inventory Log to prove to enterprise procurement and auditors that no Annex III or Art. 50 AI system is deployed.",
  );

  return {
    riskTier: "Minimal Risk",
    rationale:
      "No prohibited, Annex III high-risk, or user-facing generative AI obligations triggered based on scanned files and questionnaire inputs.",
    activeObligationsNow,
    deferredObligations,
    article50Applicable: false,
    article4Applicable,
  };
}
