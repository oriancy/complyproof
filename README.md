# ComplyProof — Local Zero-Telemetry EU AI Act (Omnibus 2026/1744), DORA & SOC 2 Scanner

> **Live Web Scanner (0-upload)**: https://complyproof.oriancy.com/  
> **Disclaimer**: Engineering readiness & evidence automation toolkit — not legal advice.

## Features

- **100% Local Zero-Telemetry Parsers** (`0` external runtime dependencies, `0` bytes sent during scans):
  - `package.json`, `requirements.txt`, `pyproject.toml` (PEP 621 & Poetry), `mcp.json`, and `docker-compose.yml`.
  - 55+ verified AI/LLM, agent orchestration, vector DB, local inference (`ollama`, `vllm`, `transformers`), MCP, and Docker AI signatures with `0` false positives on standard web dependencies.
- **EU AI Act Post-Digital Omnibus (`Reg. (EU) 2026/1744`) Engine**:
  - Classifies `Prohibited (Art. 5)`, `High-Risk (Annex III — deferred 2027-12-02)`, `Transparency (Art. 50 — active, marking grace expired 2026-12-02)`, and `Minimal Risk`.
  - Exact **Article 99(6) SME/Startup Protective Fine Cap Calculator** (`min` vs Enterprise `max`).
- **DORA ICT Third-Party Register & SOC 2 CC6–CC9 Crosswalk** (`CC8.1` change control, `CC9.2` vendor risk).
- **Pro Auditor Pack + Standalone CLI (`complyproof-cli`)**:
  - CycloneDX 1.5 AI-BOM JSON, OWASP formula-injection-protected CSV inventories + Documented-Negative Log, Annex IV & Art. 50 Markdown Dossier, Art. 4 AI Literacy Log, DORA ICT Register, SOC 2 Crosswalk, 25 Enterprise RFP Answers, and verifiable FIPS 180-4 `MANIFEST.sha256`.
  - Client-side Polar.sh license validation (`CMPF-*`, 14-day offline grace, `0` backend, `0` secrets).

## Development & Verification

```bash
npm install
npm run typecheck
npm test
npm audit --omit=dev
```

## Licensing & Support

- Solo Auditor Pack + CLI (`$59` one-time, 3 seats): https://buy.polar.sh/polar_cl_kaCzarfNUC0jcV74WCv0HUxutN3KXU90pgFLd2Qun1S
- Agency Multi-Client Pack + CLI (`$149` one-time, 15 seats): https://buy.polar.sh/polar_cl_TzqYeiaGlAspFTSXTxbinYHM0wW3zhs6MELt13eskYc
- Publisher: Sébastien Borne — EI (d/b/a Oriancy) · SIREN 889 882 015 · Saint-Symphorien-d'Ozon, 69360, France · `support@oriancy.com`
