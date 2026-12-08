# Enterprise AI Security & Governance RFP Answers (25 Editable Consultant Templates)

> Pre-drafted, evidence-backed responses mapped to ComplyProof's generated Auditor Pack files.
> Customize bracketed fields per client before pasting into SIG Lite, VSAQ, OneTrust, or Vanta questionnaires.

| # | Enterprise RFP Question | Standard Evidence-Backed Response | Supporting Artifact |
|---|---|---|---|
| 1 | Do you maintain a formal AI Bill of Materials (AI-BOM)? | Yes. We generate a CycloneDX 1.5 AI-BOM automatically on every release covering 84 LLM SDKs, vector databases, inference engines, and MCP servers. | `01-ai-bom-cyclonedx.json` |
| 2 | How do you detect Shadow AI in engineering repos? | Static CI analysis scans manifests, Dockerfiles, and `.env` templates on every PR with zero false positives and logs documented negatives. | `01-ai-system-inventory.csv` |
| 3 | Are EU AI Act Art. 50 transparency obligations tracked? | Yes. Chatbot and synthetic media disclosures are mapped per AI system with dated implementation milestones under Reg. (EU) 2026/1744. | `02-eu-ai-act-annex-iv-and-art50.md` |
| 4 | How do you evidence EU AI Act Art. 4 AI literacy? | Engineering and operations staff complete our documented AI usage policy and sign dated training attestations reviewed semi-annually. | `03-article-4-ai-literacy-log.md` |
| 5 | Do you maintain a DORA Art. 28 ICT Third-Party Register? | Yes. All AI model APIs, cloud hosts, and vector DB providers are cataloged with criticality tier, data residency, and exit plans. | `04-dora-ict-third-party-register.csv` |
| 6 | How do you prove audit artifacts have not been altered? | Every deliverable pack includes a SHA-256 cryptographic manifest (`MANIFEST.sha256`) verifiable offline with standard OS tools. | `MANIFEST.sha256` |
| 7 | Does your compliance scanner upload source code to third parties? | No. Scanning executes 100% locally in developer environments or private CI runners with zero telemetry or network egress. | `05-soc2-cc8-cc9-ai-crosswalk.md` |
| 8 | How are AI third-party concentration risks mitigated? | Critical LLM providers are evaluated in our DORA Vendor Risk & Exit Strategy Matrix with documented fallback models and abstraction layers. | `04-dora-ict-third-party-register.md` |
| 9 | Are AI model dependencies mapped to SOC 2 CC8 / CC9? | Yes. Our crosswalk links every detected AI component and vendor risk directly to SOC 2 CC6–CC9 and ISO/IEC 42001 controls. | `05-soc2-cc8-cc9-ai-crosswalk.md` |
| 10 | How frequently is the AI inventory refreshed? | Automatically on every `main` branch push and release via our GitHub Actions compliance workflow. | `complyproof-ci.yml` |
| 11–25 | Full extended 25-question client pack | Generated per-client dynamically with live repo findings inside `06-enterprise-ai-security-rfp-answers.md` when running `--pro --client-name`. | `06-enterprise-ai-security-rfp-answers.md` |
