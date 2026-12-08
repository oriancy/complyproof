# ComplyProof Pro / Agency — Local CLI & Auditor Pack Quickstart

> 100% local, zero-telemetry EU AI Act (post-Digital Omnibus 2026/1744), DORA ICT Third-Party Register & SOC 2 (CC6–CC9) evidence generator.
> **Disclaimer**: Engineering readiness & evidence automation toolkit — not legal advice.

## 1. Prerequisites

- Node.js `>= 20.0.0` (zero external `npm` dependencies required — `complyproof-cli.js` is self-contained).

## 2. Activate Your Polar.sh License Key (`CMPF-*` or DevSecOps Quartet `ORIQ-*`)

```bash
node complyproof-cli.js --activate CMPF-XXXX-XXXX-XXXX
# Or with a DevSecOps Quartet universal key:
node complyproof-cli.js --activate ORIQ-XXXX-XXXX-XXXX
```

Your activation is cached locally in `~/.complyproof/license.json` with a **14-day offline grace window**. No code, dependency names, or compliance outputs ever leave your machine.

## 3. Generate the Full 8-File Auditor Pack + SHA-256 Manifest

```bash
# Standard Solo / SME run
node complyproof-cli.js /path/to/your/repo \
  --pro \
  --chatbot \
  --synthetic \
  --turnover 2000000 \
  --financial \
  --out ./audit-pack

# Agency / Consultant white-label run
node complyproof-cli.js /path/to/client/repo \
  --pro \
  --client-name "Acme FinTech GmbH" \
  --org-name "Your Advisory Practice" \
  --out ./acme-audit-pack
```

## 4. Verify Cryptographic Integrity (`MANIFEST.sha256`)

```bash
node complyproof-cli.js --verify-manifest ./audit-pack
# or using standard OS tooling:
cd audit-pack && shasum -a 256 -c MANIFEST.sha256
```

## 5. Artifacts Generated

1. `01-ai-bom-cyclonedx.json` — CycloneDX 1.5 AI Bill of Materials
2. `01-ai-system-inventory.csv` — Formula-injection-protected AI inventory + Documented-Negative Log
3. `02-eu-ai-act-annex-iv-and-art50.md` — Annex IV Technical Documentation scaffold + Art. 50 Transparency Notice
4. `03-article-4-ai-literacy-log.md` — Internal AI Usage Policy & Team Training Attestation Log
5. `04-dora-ict-third-party-register.csv` — DORA Art. 28–30 ICT Third-Party Register (CSV)
6. `04-dora-ict-third-party-register.md` — DORA Vendor Risk & Exit Strategy Matrix
7. `05-soc2-cc8-cc9-ai-crosswalk.md` — SOC 2 CC6–CC9 ↔ EU AI Act ↔ DORA ↔ ISO 42001 Crosswalk
8. `06-enterprise-ai-security-rfp-answers.md` — 25 pre-drafted answers for enterprise security questionnaires
9. `MANIFEST.sha256` — Tamper-evident SHA-256 checksums for every file

## Support

Email: `support@oriancy.com` · Docs: `https://complyproof.oriancy.com/support.html`
Publisher: Sébastien Borne — EI (d/b/a Oriancy) · SIREN 889 882 015 · Saint-Symphorien-d'Ozon, 69360, France.
