# ComplyProof

**100% local, zero-upload EU AI Act (post-Digital Omnibus `Reg. (EU) 2026/1744`), DORA ICT Third-Party Register, SOC 2 CC6–CC9 & CycloneDX 1.5 AI-BOM scanner.**

[![CI](https://github.com/oriancy/complyproof/actions/workflows/ci.yml/badge.svg)](https://github.com/oriancy/complyproof/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/complyproof.svg)](https://www.npmjs.com/package/complyproof)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Release: v1.1.0](https://img.shields.io/badge/Release-v1.1.0-1e3a5f.svg)](https://github.com/oriancy/complyproof/releases/tag/v1.1.0)
[![Detectors: 84 AI Detectors](https://img.shields.io/badge/AI%20Detectors-84%20Detectors-0f172a.svg)](https://complyproof.oriancy.com/rules.html)
[![Zero Telemetry](https://img.shields.io/badge/Egress-0%20bytes-brightgreen.svg)](https://complyproof.oriancy.com/#scanner)

> **[Try Free 0-Upload Browser Scanner (90s Audit, 0 Signup)](https://complyproof.oriancy.com/#scanner)** · **[Full Controls & 84 Detectors Hub (`/rules.html`)](https://complyproof.oriancy.com/rules.html)** · **[ComplyProof vs Manual DORA / Vanta](https://complyproof.oriancy.com/complyproof-vs-manual-dora-nis2.html)** · **[Unlock Pro Auditor Pack ($59 Solo / $149 Agency · Polar.sh)](https://buy.polar.sh/polar_cl_kaCzarfNUC0jcV74WCv0HUxutN3KXU90pgFLd2Qun1S)**

*Disclaimer: ComplyProof is an engineering readiness and evidence automation toolkit — not legal advice.*

Verify the zero-egress guarantee yourself: open **DevTools → Network** on [complyproof.oriancy.com](https://complyproof.oriancy.com/#scanner) and drop or paste any manifest — **0 bytes** leave your browser (enforced by a strict `Content-Security-Policy` and `0` runtime dependencies).

---

## Free Core (MIT) vs. Pro Auditor Pack ($59 Solo / $149 Agency)

| Capability | Free Core (MIT · `$0`) | Pro Solo (`$59` one-time) / Agency (`$149`) |
|---|---|---|
| Browser 0-upload scanner & Digital Omnibus `Reg. (EU) 2026/1744` classifier | **Included** | **Included** |
| Exact Art. 99(6) SME / Startup vs. Enterprise penalty calculator | **Included** | **Included** |
| Risk Summary JSON (SHA-256) & Art. 50 Transparency Notice Markdown | **Included** | **Included** |
| Standalone MIT CLI (`complyproof-cli --free`) & GitHub Action | **Included** | **Included** |
| Full 8-file Auditor Pack (CycloneDX 1.5 AI-BOM, OWASP-safe CSVs, Annex IV scaffold, Art. 4 Literacy Log, DORA ICT Register, SOC 2 Crosswalk, 25 RFP Answers) | Preview | **Included + `MANIFEST.sha256`** |
| Agency white-label (`--client-name`, `--org-name`) & seats | MIT (`$0`) | **3 seats (`$59`) / 15 seats (`$149`)** |

- **ComplyProof Pro Solo (`$59` one-time, 3 seats):** [Buy via Polar.sh](https://buy.polar.sh/polar_cl_kaCzarfNUC0jcV74WCv0HUxutN3KXU90pgFLd2Qun1S) · [See pricing details](https://complyproof.oriancy.com/#pricing)
- **ComplyProof Agency Multi-Client (`$149` one-time, 15 seats):** [Buy via Polar.sh](https://buy.polar.sh/polar_cl_TzqYeiaGlAspFTSXTxbinYHM0wW3zhs6MELt13eskYc)
- **Oriancy DevSecOps Quartet Bundle** ([StackGuard](https://github.com/oriancy/stackguard) + ComplyProof + [RunnerProof](https://github.com/oriancy/runnerproof) + [LeastProof](https://github.com/oriancy/leastproof)): [Solo `$139` (save `$47`)](https://buy.polar.sh/polar_cl_xiP6MgTNEa7FvtiUf53Vh8FB3UvMM1QYjR0mH0VbT6Y) · [Team `$249` (save `$147`)](https://buy.polar.sh/polar_cl_hnJpkutnVnBghDVEi8mMHl9kWItLkTCf6kN440UiWh1) · Instant Polar.sh MoR VAT invoice · **14-day money-back guarantee**.

---

## 10-Second CLI Quickstart

Requires Node.js `>= 20` (tested on Node 22). Zero runtime dependencies, zero backend, zero signup.

```bash
# Run free 0-telemetry triage + Art. 50 Transparency Notice + SHA-256 Risk Summary JSON
npx complyproof@1.1.0 . --free --chatbot --turnover 2000000 --out ./complyproof-out

# Print structured JSON report to stdout
npx complyproof@1.1.0 . --free --json

# Or install globally via Homebrew (macOS / Linux)
brew install oriancy/tap/complyproof
```

### GitHub Action & `pre-commit`

Use the built-in `action.yml` in any workflow (Node 20 native, 0 external action dependencies):

```yaml
- name: ComplyProof EU AI Act & AI-BOM Audit
  uses: oriancy/complyproof@v1 # pin to full 40-char commit SHA in production
  with:
    path: "."
    sector: "general-saas"
    out: "./complyproof-out"
    # Optional Pro input for full 8-file SHA-256 Auditor Pack:
    # license-key: ${{ secrets.COMPLYPROOF_LICENSE_KEY }}
```

Or enable shift-left scanning via `.pre-commit-config.yaml`:

```yaml
repos:
  - repo: https://github.com/oriancy/complyproof
    rev: v1.1.0
    hooks:
      - id: complyproof
```

### Pro / Agency Auditor Pack (`CMPF-*` / `ORIQ-*`)

```bash
COMPLYPROOF_LICENSE_KEY="CMPF-..." npx complyproof@1.1.0 . --pro --chatbot --financial --out ./auditor-pack
npx complyproof@1.1.0 --verify-manifest ./auditor-pack
```

---

## Engineering Guides & Live Documentation

- [ComplyProof Live 0-Upload Scanner & Docs](https://complyproof.oriancy.com/)
- [EU CRA & NIS2 CycloneDX AI-BOM in GitHub Actions (2026)](https://complyproof.oriancy.com/guides/cra-nis2-sbom-github-actions.html)
- [SOC 2 CI/CD Evidence Automation Without SaaS OAuth (2026)](https://complyproof.oriancy.com/guides/soc2-cicd-evidence-automation.html)
- [All 84 AI Detectors & Regulatory Rules Hub](https://complyproof.oriancy.com/rules.html)

---

## Scanners, Signatures & Regulatory Coverage

| Dimension | Coverage | Details |
|---|---|---|
| **Local Manifest Parsers** | 5 formats | `package.json`, `requirements.txt`, `pyproject.toml` (PEP 621 & Poetry), `mcp.json`, `docker-compose.yml` |
| **AI / Agent / Vector Signatures** | 84 verified detectors (61 SDKs + 15 Docker images + 8 AI env vars) | LLM SDKs (`openai`, `@anthropic-ai/sdk`, `@google/genai`, Mistral, Cohere), orchestration (`langchain`, `llamaindex`, `crewai`), local inference (`ollama`, `vllm`, `transformers`, `llama.cpp`), vector DBs (`qdrant`, `pinecone`, `pgvector`), MCP servers & AI containers — `0` false positives on standard web deps + **Documented-Negative** log |
| **EU AI Act (`Reg. (EU) 2026/1744`)** | Post-Digital Omnibus calendar | Classifies **Prohibited (Art. 5)**, **Art. 4 AI Literacy**, **Transparency (Art. 50 — active, legacy synthetic marking grace expired 2026-12-02)**, **High-Risk Annex III (deferred 2027-12-02)**, **Annex I (2028-08-02)**, and **Minimal Risk** |
| **Art. 99(6) Fine Cap Engine** | Exact SME vs. Enterprise math | Computes SME/Startup protective ceiling `min(fixed_eur, %_turnover)` vs. Enterprise `max(...)` (e.g., `€60,000` vs. `€15M` for a `€2M` SME under Art. 50) |
| **DORA & SOC 2 Crosswalk** | Art. 28–30 & CC6–CC9 | Maps detected cloud/local AI vendors to DORA ICT Third-Party Register fields (jurisdiction, exit/portability posture, sub-processors) and SOC 2 `CC6.1` / `CC8.1` / `CC9.2` controls |
| **Supply-Chain & Evidence Integrity** | CycloneDX 1.5 + FIPS 180-4 | CycloneDX 1.5 AI-BOM JSON, OWASP CSV formula-injection neutralization (`=`, `+`, `-`, `@`, TAB, CR), and verifiable `MANIFEST.sha256` |

---

## Development & Verification

```bash
npm ci
npm run typecheck
npm test
npm audit --omit=dev
```

## Privacy & Zero-Telemetry Guarantee

- Zero source files, manifests, or scan findings are ever transmitted to any server.
- Optional Pro/Agency license keys (`CMPF-*`) are validated client-side directly against Polar.sh's public Customer Portal API (`POST https://api.polar.sh/v1/customer-portal/license-keys/validate`) with a 14-day offline grace period.

## License & Publisher

MIT License — see [LICENSE](LICENSE).

Published by [Oriancy](https://oriancy.com/) · [Legal notice](https://oriancy.com/legal.html) · `support@oriancy.com`
