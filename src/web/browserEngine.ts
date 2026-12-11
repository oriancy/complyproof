import { evaluateCompliance, LEGAL_DISCLAIMER, TOOL_VERSION } from "../compliance/doraSoc2";
import { calculateArticle99Fine, OMNIBUS_MILESTONES } from "../compliance/euAiActOmnibus";
import {
  formatEur,
  generateArt50TransparencyNoticeMd,
  generateFreeRiskSummaryJson,
  generateProAuditorPack,
  sanitizeCsvCell,
  verifyManifest,
} from "../export/packGenerator";
import { sha256Hex } from "../export/sha256";
import {
  isValidKeyFormat,
  maskLicenseKey,
  POLAR_ORGANIZATION_ID,
  validatePolarLicenseKey,
} from "../licensing/polarLicense";
import { detectFileType, scanFiles } from "../parsers/stackParsers";
import type { QuestionnaireInput, ScanInputFile } from "../types";

export interface SampleStackPreset {
  id: string;
  label: string;
  description: string;
  files: ScanInputFile[];
  defaults: Partial<QuestionnaireInput>;
}

export const SAMPLE_PRESETS: SampleStackPreset[] = [
  {
    id: "ai-saas-node",
    label: "AI SaaS (package.json)",
    description: "B2B SaaS with OpenAI, Anthropic, Vercel AI SDK, Pinecone & LangChain",
    files: [
      {
        filename: "package.json",
        type: "package.json",
        content: JSON.stringify(
          {
            name: "acme-support-copilot",
            version: "2.4.0",
            dependencies: {
              next: "15.1.0",
              react: "19.0.0",
              openai: "^4.77.0",
              "@anthropic-ai/sdk": "^0.39.0",
              ai: "latest",
              "@pinecone-database/pinecone": "^4.1.0",
              langchain: "^0.3.14",
              zod: "^3.24.1",
            },
          },
          null,
          2,
        ),
      },
    ],
    defaults: {
      projectName: "Acme Support Copilot SaaS",
      sector: "general-saas",
      userFacingChatbot: true,
      generatesSyntheticContent: true,
      annexIIIUseCase: "none",
      prohibitedPractice: "none",
      role: "deployer",
      annualTurnoverEur: 2_000_000,
      isSmeOrStartup: true,
      servesEuFinancialEntities: true,
    },
  },
  {
    id: "python-rag",
    label: "Python RAG (requirements.txt)",
    description: "Enterprise RAG pipeline with LlamaIndex, Qdrant, Transformers & Mistral",
    files: [
      {
        filename: "requirements.txt",
        type: "requirements.txt",
        content: [
          "# Production Enterprise RAG Backend",
          "fastapi==0.115.6",
          "uvicorn==0.34.0",
          "pydantic==2.10.4",
          "llama-index==0.12.10",
          "mistralai==1.2.5",
          "qdrant-client>=1.12.1",
          "sentence-transformers==3.3.1",
          "transformers",
          "elevenlabs==1.50.0",
        ].join("\n"),
      },
    ],
    defaults: {
      projectName: "FinDocs Python RAG Engine",
      sector: "financial-services",
      userFacingChatbot: true,
      generatesSyntheticContent: true,
      annexIIIUseCase: "credit-scoring",
      prohibitedPractice: "none",
      role: "provider",
      annualTurnoverEur: 4_500_000,
      isSmeOrStartup: true,
      servesEuFinancialEntities: true,
    },
  },
  {
    id: "agentic-mcp-docker",
    label: "Agentic (mcp.json + docker-compose.yml)",
    description: "Intentionally non-hardened demo stack: vulnerable MCP server-filesystem@0.6.2 (CVE-2025-53109/53110), unpinned LiteLLM & exposed Ollama",
    files: [
      {
        filename: "mcp.json",
        type: "mcp.json",
        content: JSON.stringify(
          {
            mcpServers: {
              "postgres-readonly": {
                command: "npx",
                args: ["-y", "@modelcontextprotocol/server-postgres", "postgresql://internal/app"],
              },
              "remote-crm-bridge": {
                url: "https://mcp.partner-crm.example/sse",
              },
              "local-fs-tools": {
                command: "npx",
                args: ["-y", "@modelcontextprotocol/server-filesystem@0.6.2", "/srv/docs"],
              },
            },
          },
          null,
          2,
        ),
      },
      {
        filename: "docker-compose.yml",
        type: "docker-compose.yml",
        content: [
          "services:",
          "  ollama:",
          "    image: ollama/ollama:0.40.22",
          "    ports:",
          '      - "11434:11434"',
          "  qdrant:",
          "    image: qdrant/qdrant:v1.20.3",
          "    ports:",
          '      - "127.0.0.1:6333:6333"',
          "  litellm:",
          "    image: ghcr.io/berriai/litellm:latest",
          "    environment:",
          "      - OPENAI_API_KEY=${OPENAI_API_KEY}",
          "      - ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY}",
          "  postgres:",
          "    image: postgres:17-alpine",
        ].join("\n"),
      },
    ],
    defaults: {
      projectName: "Autonomous Agent Stack (MCP + Docker)",
      sector: "general-saas",
      userFacingChatbot: true,
      generatesSyntheticContent: false,
      annexIIIUseCase: "none",
      prohibitedPractice: "none",
      role: "deployer",
      annualTurnoverEur: 1_500_000,
      isSmeOrStartup: true,
      servesEuFinancialEntities: false,
    },
  },
];

export {
  TOOL_VERSION,
  LEGAL_DISCLAIMER,
  POLAR_ORGANIZATION_ID,
  OMNIBUS_MILESTONES,
  detectFileType,
  scanFiles,
  evaluateCompliance,
  calculateArticle99Fine,
  formatEur,
  generateFreeRiskSummaryJson,
  generateArt50TransparencyNoticeMd,
  generateProAuditorPack,
  verifyManifest,
  sanitizeCsvCell,
  sha256Hex,
  isValidKeyFormat,
  maskLicenseKey,
  validatePolarLicenseKey,
};
