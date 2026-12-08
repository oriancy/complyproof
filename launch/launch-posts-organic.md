# ComplyProof — Organic Launch Pack & Pre-J0 Kill / Park / Scale Gates

> **Product**: `ComplyProof` (`https://complyproof.oriancy.com/`)  
> **Public GitHub (MIT Core & CLI)**: `https://github.com/oriancy/complyproof`  
> **Paid SKUs (Polar.sh LIVE — 0 € fixed cost)**:  
> - Solo Auditor Pack + CLI (`$59` one-time, 3 seats, `CMPF-*`): `https://buy.polar.sh/polar_cl_kaCzarfNUC0jcV74WCv0HUxutN3KXU90pgFLd2Qun1S`  
> - Agency Multi-Client Pack + CLI (`$149` one-time, 15 seats, `CMPF-*`): `https://buy.polar.sh/polar_cl_TzqYeiaGlAspFTSXTxbinYHM0wW3zhs6MELt13eskYc`  
> **Legal Disclaimer**: Engineering readiness & evidence automation toolkit — not legal advice.  
> **Anti-Spam Rule**: No link-dumping, no fake social proof, no urgency hype, no email-gate on the free tool. Share real technical utility first; mention the one-time CLI/Auditor Pack transparently in 1 line at the end.

---

## 1. Hacker News — `Show HN` (J+1)

- **Title (77 chars — strictly `<= 80` chars)**:
  `Show HN: ComplyProof – Local 0-upload EU AI Act (2026/1744) & DORA AI scanner`
- **URL**: `https://complyproof.oriancy.com/`
- **First Comment (Author Context — calm, technical, transparent)**:

```text
Hi HN, I built ComplyProof (https://complyproof.oriancy.com/ · GitHub MIT Core: https://github.com/oriancy/complyproof) after noticing two annoying gaps while preparing EU AI Act / DORA security questionnaires for small B2B SaaS stacks:

1. Most online checklists still reflect the 2024–2025 timeline and miss the Digital Omnibus on AI (Regulation (EU) 2026/1744, published OJEU July 2026), which deferred Annex III High-Risk enforcement to Dec 2, 2027 while keeping Article 50 transparency active since Aug 2, 2026 (with the legacy synthetic marking grace period ending Dec 2, 2026).
2. Existing compliance SaaS scanners require an email signup and want you to upload your package.json, mcp.json, or AI inventory to a third-party backend.

How it works:
- 100% static client-side JS bundle (~74 KB, zero runtime dependencies) with a strict CSP (`connect-src https://api.polar.sh` only — used strictly if you paste a paid license key). During any scan, 0 bytes leave the browser (verifiable in DevTools Network).
- Deterministic local parsers for `package.json`, `requirements.txt`, `pyproject.toml`, `mcp.json`, and `docker-compose.yml` matching 84 AI detectors (61 package SDKs, 15 Docker images, 8 env vars), vector DBs, agent frameworks, local runtimes (Ollama/vLLM), and remote MCP endpoints — while filtering non-AI dependencies into a Documented-Negative count.
- Includes an exact Article 99(6) SME vs. Enterprise fine cap calculator (SMEs are capped at `min(fixed_eur, %_turnover)` instead of `max`, e.g. €60k vs €15M for a €2M SME on Art. 50).
- Free tier exports a SHA-256 Risk Summary JSON and an Art. 50 Transparency Notice Markdown with no login.

To fund maintenance, I sell a one-time standalone zero-dependency Node CLI + 8-file Auditor Pack (CycloneDX 1.5 AI-BOM, OWASP formula-safe CSV inventories, Annex IV scaffold, DORA ICT Third-Party Register, SOC 2 CC8/CC9 crosswalk, and `MANIFEST.sha256`) for $59 (or $149 for multi-client consultancies). Note: engineering readiness toolkit, not legal advice.

Would appreciate feedback on missing AI/MCP signatures or edge cases in the pyproject.toml / docker-compose parsers.
```

---

## 2. `r/devops` (J+2)

- **Title**:
  `We built a 0-upload browser & zero-dep CLI scanner that turns package.json / requirements.txt / mcp.json / docker-compose.yml into an AI-BOM & DORA/SOC 2 CC8 register`
- **Body**:

```text
If enterprise prospects or EU financial customers have started asking your DevOps/platform team for an "AI Bill of Materials" (AI-BOM) or a DORA ICT Third-Party Register covering every LLM SDK and MCP server in your repos, you know how painful it is to assemble by hand — and nobody wants to upload `docker-compose.yml` or `mcp.json` to a random SaaS form.

We built a deterministic, 100% client-side scanner at https://complyproof.oriancy.com/ (0 bytes uploaded during scans — verifiable in DevTools Network, enforced by CSP).

What it parses locally:
- `package.json`, `requirements.txt`, `pyproject.toml` (PEP 621 + Poetry): detects 84 LLM/agent/vector SDKs (`openai`, `@anthropic-ai/sdk`, `@google/genai`, `langchain`, `llamaindex`, `vllm`, `ollama`, `qdrant`, `pinecone`, etc.) and flags unpinned versions (`latest` / `*`) for SOC 2 CC8.
- `mcp.json`: flags unencrypted remote HTTP MCP endpoints, unpinned `npx -y` servers, privileged tool surfaces, and potential hardcoded credentials.
- `docker-compose.yml`: detects AI containers (`ollama`, `vllm`, `qdrant`, `litellm`, `open-webui`), public port exposures (`11434:11434`), `/var/run/docker.sock` mounts, and injected LLM API key env vars.

The browser scanner, Omnibus 2026/1744 classifier, Art. 99(6) SME fine cap calculator, Risk Summary JSON (SHA-256), and Art. 50 Notice export are completely free with zero signup. (Full transparency: we fund maintenance via a $59 one-time zero-dep Node CLI & CycloneDX 1.5 / DORA / SOC 2 auditor pack for teams who want CI-sealed `MANIFEST.sha256` bundles.)

Happy to add any self-hosted inference images or Python/JS AI packages we missed.
```

---

## 3. `r/compliance` (J+4)

- **Title**:
  `Post-Dec 2 EU AI Act Digital Omnibus (2026/1744) reality check: what is actually enforceable now vs. Dec 2027 + free 0-upload Art. 99(6) SME fine calculator`
- **Body**:

```text
A surprising number of EU AI Act readiness spreadsheets still list August 2026 for Annex III High-Risk obligations, even though Digital Omnibus on AI (Regulation (EU) 2026/1744, OJEU 24 July 2026) shifted the calendar.

Quick factual breakdown as of December 2026 (engineering readiness reference — not legal advice):
- **Enforceable right now**:
  - Art. 4 (AI Literacy) & Art. 5 (Prohibited AI practices) — active since 2 Feb 2025.
  - Chapter V (GPAI governance) — active since 2 Aug 2025.
  - Art. 50 (Transparency for user-facing AI & synthetic content) — active since 2 Aug 2026.
  - Legacy synthetic machine-readable marking grace period — expired 2 Dec 2026 (+ 2 Omnibus prohibitions active).
- **Deferred by Digital Omnibus 2026/1744**:
  - Annex III High-Risk AI systems (HR, credit scoring, education, biometrics, essential services) -> 2 Dec 2027.
  - Annex I product-embedded High-Risk AI -> 2 Aug 2028.
- **Art. 99(6) SME/Startup protection**:
  - Many decks quote "€15M or 3% turnover" without noting that Art. 99(6) caps SMEs/startups at whichever is **lower** (not higher). For a €2M SME under Art. 50, the statutory ceiling is €60,000, not €15M.

We put together a free, 100% browser-local scanner + Art. 99(6) SME calculator + Documented-Negative triage tool at https://complyproof.oriancy.com/eu-ai-act-scanner.html (no signup, 0 bytes uploaded). It parses local manifests (`package.json`, `requirements.txt`, `pyproject.toml`, `mcp.json`, `docker-compose.yml`) so engineering and compliance teams start from the actual codebase rather than guesswork.

Disclosure: the web scanner, calculator, Risk Summary JSON, and Art. 50 notice generator are free; we offer an optional $59 one-time local CLI + CycloneDX AI-BOM / DORA / Annex IV auditor pack ($149 multi-client agency) to fund updates.
```

---

## 4. `r/netsec` (J+6)

- **Title**:
  `Client-side zero-upload AI-BOM & MCP/Docker manifest auditor (CSP-locked zero egress, OWASP CSV formula neutralization, FIPS 180-4 SHA-256 manifests)`
- **Body**:

```text
While auditing AI-enabled SaaS stacks for DORA Art. 28–30 and SOC 2 CC6/CC8/CC9 evidence, we wanted a static manifest analyzer that security teams could run without shipping `package.json`, `mcp.json`, or `docker-compose.yml` to an external GRC backend.

Technical design of ComplyProof (https://complyproof.oriancy.com/):
- **Zero-egress scan path**: Pure client-side TypeScript compiled into a 74 KB IIFE (`0` external runtime dependencies). Cloudflare Worker serves strict `Content-Security-Policy` (`connect-src https://api.polar.sh` only, invoked solely when validating an opt-in license key). Verifiable as 0 network requests in DevTools during scans.
- **Static risk detections**:
  - `mcp.json`: unencrypted remote `http://` MCP endpoints, unpinned `npx -y` servers, privileged filesystem/shell/DB tool surfaces, hardcoded `env` tokens.
  - `docker-compose.yml`: `/var/run/docker.sock` mounts, `0.0.0.0` / un-loopbacked AI service ports (`11434`, `6333`), `:latest` container tags, hardcoded `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` env values.
  - Dependency manifests (`package.json`, `requirements.txt`, `pyproject.toml`): 84 AI/LLM/agent/vector signatures with 0 false positives on standard web dependencies.
- **Safe auditor exports**: Built-in OWASP CSV formula-injection neutralization (prefixes leading `=`, `+`, `-`, `@`, TAB, CR, including after leading whitespace) and isomorphic pure-TS FIPS 180-4 SHA-256 hashing for tamper-evident `MANIFEST.sha256` verification.

Free browser triage + JSON/Markdown exports require no account. (Optional one-time $59 CLI + full CycloneDX 1.5 / DORA / SOC 2 auditor pack funds maintenance.) Feedback from AppSec/SecOps folks on additional MCP or container anti-patterns is very welcome.
```

---

## 5. `r/LocalLLaMA` (J+8)

- **Title**:
  `How self-hosting Ollama / vLLM / llama.cpp simplifies EU AI Act & DORA third-party audits (free 0-upload local stack scanner)`
- **Body**:

```text
One underrated business argument for running local / self-hosted inference (Ollama, vLLM, llama.cpp, Hugging Face Transformers + local Qdrant/pgvector) in Europe right now is **DORA Art. 28–30** and **EU AI Act** procurement reviews.

When a B2B SaaS calls US cloud LLM APIs directly, EU financial customers increasingly flag those APIs as Critical ICT Third-Party Providers requiring SCCs, sub-processor lists, and documented exit strategies. Switching sensitive workloads to local/EU self-hosted inference drops data-transfer exposure to `Local/Zero-Egress` — though note that **EU AI Act Article 50** (user-facing chatbot disclosure & synthetic content marking, legacy grace ended 2 Dec 2026) and **Docker port hardening** (don't expose `11434:11434` publicly!) still apply.

I built a free, 100% local browser scanner (0 bytes uploaded, zero signup) at https://complyproof.oriancy.com/ that reads `package.json`, `requirements.txt`, `pyproject.toml`, `mcp.json`, and `docker-compose.yml` to contrast local inference (`ollama`, `vllm`, `transformers`, `llama-cpp-python`) against external cloud APIs in a DORA register and EU AI Act readiness report.

Disclosure: the browser scanner, Art. 99(6) SME fine cap calculator, and Art. 50 notice export are free; there's an optional $59 one-time local CLI + CycloneDX AI-BOM / auditor pack for teams that need SHA-256 sealed docs for client RFPs. (Engineering readiness tool, not legal advice.)
```

---

## 6. Pre-J0 Decision Gates (`Kill / Park / Scale` — `N=300` & `N=600`)

Engraved **before launch** per Portfolio Load Sweet Spot policy (zero moving goalposts):

| Gate | **`KILL` (Stop & Archive)** | **`PARK` (Auto-Pilot `0 h/mo`, Passive SEO)** | **`SCALE` (Shift Studio Focus to Exploit)** |
|---|---|---|---|
| **Gate 1 — `N = 300` qualified visitors** *(or J+30)* | `< 10%` interactive scanner usage **AND** `0` Polar checkout clicks after `Show HN` + 4 Reddit posts → **KILL** active distribution. | `>= 25%` scanner usage + `>= 10` Polar checkout clicks, but `0–1` sale (`< $60` gross) → run 1 pricing/copy iteration (`$39` test or headline test), then leave as passive SEO/GEO asset (`0 €`). | **`>= 3` sales** (`>= $177` gross, `>= 1.0%` visitor-to-paid) **OR** `>= 1` Agency `$149` sale + repeat organic search/AI-search traffic. |
| **Gate 2 — `N = 600` qualified visitors** *(or J+60)* | **`0` cumulative sales** at `N >= 600` qualified visitors despite 1 messaging iteration → **KILL** (freeze repo, keep Cloudflare free static page running at `$0/mo`, remove from active backlog). | `$59 – $299` cumulative (`1–4` sales) with rising organic impressions (`eu-ai-act-scanner.html`, `dora-ict-register-generator.html`, `llms.txt`) → **PARK** (15 min quarterly Omnibus/AI Office update only). | **`>= $350/mo`** (`>= 6` Solo sales/mo or Solo+Agency mix) → **SCALE**: add ISO/IEC 42001 Toolkit, GitHub Action Compliance Gate (`$19/mo` Polar recurring), and HIPAA-AI US expansion. |
| **Gate 3 — J+90** | `< $150` cumulative AND `< 50` weekly visits → **Permanent KILL**. | `$150 – $750` cumulative with steady organic search → **Profitable PARK** (`~93%` net margin on Indy Pro, `$0` infra). | **`>= $750/mo`** organic → Confirmed #1 Cash Engine on open Polar.sh rail. |
