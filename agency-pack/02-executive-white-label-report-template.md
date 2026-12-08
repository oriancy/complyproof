# Executive AI Governance & DORA Readiness Brief — [Client Name]

- **Prepared by:** `[Your Advisory Practice]`
- **Client:** `[Client Legal Entity]`
- **Assessment Engine:** ComplyProof v1.1.0 (84 AI Detectors · 100% Local Zero-Upload Static Analysis)
- **Date:** `[YYYY-MM-DD]`
- **Evidence Integrity Seal:** Verify via `shasum -a 256 -c MANIFEST.sha256`

---

## 1. Executive Summary
- **Overall Readiness Score:** `[XX / 100]`
- **EU AI Act Preliminary Risk Tier:** `[Minimal | Transparency (Art. 50) | High-Risk Candidate (Annex III)]`
- **AI Components Detected:** `[N]` verified AI SDKs, inference runtimes, vector stores, and MCP servers across `[M]` repositories (`0` false positives on standard web dependencies; negative findings preserved in Documented-Negative Log).
- **DORA ICT Third-Party Providers Mapped:** `[N]` external AI/LLM vendors with concentration & exit-strategy controls.

## 2. Priority Remediation Roadmap (30 / 60 / 90 Days)
| Priority | Control Framework | Gap Identified | Owner | Target Date |
|---|---|---|---|---|
| **P0** | EU AI Act Art. 50 | Publish machine-readable synthetic content disclosure & chatbot notice | `[Engineering]` | `[+14 days]` |
| **P0** | EU AI Act Art. 4 | Complete signed AI literacy attestation log (`03-article-4-ai-literacy-log.md`) | `[HR / Legal]` | `[+30 days]` |
| **P1** | DORA Art. 28–30 | Export signed ICT Third-Party Register (`04-dora-ict-third-party-register.csv`) | `[CISO / Procurement]` | `[+45 days]` |
| **P1** | SOC 2 CC8 / CC9 | Pin CI/CD evidence generation on every release (`complyproof-ci.yml`) | `[Platform]` | `[+60 days]` |

## 3. Attached Cryptographically Sealed Artifacts
1. `01-ai-bom-cyclonedx.json` (CycloneDX 1.5 AI-BOM)
2. `01-ai-system-inventory.csv` (Inventory + Documented-Negative Log)
3. `02-eu-ai-act-annex-iv-and-art50.md` (Annex IV + Art. 50 scaffold)
4. `03-article-4-ai-literacy-log.md` (AI Literacy Policy & Attestation)
5. `04-dora-ict-third-party-register.csv` & `.md` (DORA Register + Exit Matrix)
6. `05-soc2-cc8-cc9-ai-crosswalk.md` (SOC 2 / ISO 42001 Crosswalk)
7. `06-enterprise-ai-security-rfp-answers.md` (25 Enterprise RFP Answers)
8. `MANIFEST.sha256` (Tamper-evident SHA-256 checksum manifest)

*Disclaimer: Engineering readiness and evidence automation deliverable — not formal legal advice.*
