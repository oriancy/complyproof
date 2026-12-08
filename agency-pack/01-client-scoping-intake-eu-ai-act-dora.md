# ComplyProof Agency — Client Scoping Intake (EU AI Act 2026/1744 + DORA + SOC 2)

> White-label discovery intake for fractional CISOs, AI governance consultants, and dev agencies.
> Replace bracketed placeholders before sending to your client.

## 1. Client & Engagement Metadata
- **Client Legal Entity:** `[Client Name GmbH / SAS / Inc.]`
- **Advisory Practice:** `[Your Practice Name]`
- **Engagement Scope:** `[Repositories / Production Services / AI Agents]`
- **Industry Sector:** `[general-saas | financial-services | healthcare | hr-recruitment | education | critical-infrastructure | public-sector]`
- **Annual EU Turnover Band:** `[< €15M SME | €15M–€50M | > €50M]`
- **Target Audit Date:** `[YYYY-MM-DD]`

## 2. Repository & Manifest Inventory (0-Upload Local Scan Inputs)
| Repo / Service | Primary Language | Manifests Present (`package.json`, `pyproject.toml`, `mcp.json`, `docker-compose.yml`) | Production Exposure | Owner |
|---|---|---|---|---|
| `[api-core]` | `[TypeScript]` | `[package.json, docker-compose.yml]` | `[External customer-facing]` | `[Name]` |
| `[ai-assistant]` | `[Python]` | `[pyproject.toml, mcp.json]` | `[Internal + Chatbot]` | `[Name]` |

## 3. EU AI Act Classification Triggers (Post-Digital Omnibus Reg. (EU) 2026/1744)
- [ ] Customer-facing chatbot or conversational interface (`--chatbot` → Art. 50 transparency disclosure)
- [ ] Synthetic text, audio, image, or video generation (`--synthetic` → Art. 50(2) machine-readable marking)
- [ ] Financial services / DORA ICT third-party dependency (`--financial` → DORA Art. 28–30 register)
- [ ] Employment, credit scoring, biometric, or medical decision support (Annex III High-Risk review required with qualified legal counsel)

## 4. Command Template for Local Zero-Upload Audit
```bash
node complyproof-cli.js ./client-repos/<repo> \
  --pro \
  --client-name "[Client Name]" \
  --org-name "[Your Practice Name]" \
  --sector financial-services \
  --chatbot \
  --out ./deliverables/<client-slug>/<repo>
```
