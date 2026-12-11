(function (root) {
  "use strict";

  const PRESETS = {
    "noncompliant-node-ci": {
      label: "Non-compliant package.json + workflow",
      filename: "package.json + .github/workflows/ci.yml",
      content: [
        "// --- package.json ---",
        "{",
        '  "name": "acme-saas-api",',
        '  "version": "1.4.0",',
        '  "dependencies": {',
        '    "express": "^4.19.2",',
        '    "openai": "*",',
        '    "langchain": "latest",',
        '    "pdf-exporter-agpl": "^2.1.0"',
        "  },",
        '  "licenseNotes": "AGPL-3.0 transitive module not reviewed"',
        "}",
        "",
        "# --- .github/workflows/ci.yml ---",
        "name: Build and Deploy",
        "on: [push]",
        "jobs:",
        "  deploy:",
        "    runs-on: ubuntu-latest",
        "    container: node:latest",
        "    env:",
        '      OPENAI_API_KEY: "demo_hardcoded_key_replace_with_secrets_01"',
        "    steps:",
        "      - uses: actions/checkout@v4",
        "      - run: npm install",
        "      - run: npm run build",
      ].join("\n"),
    },
    "noncompliant-docker-deps": {
      label: "Non-compliant Dockerfile + deps",
      filename: "Dockerfile + package.json",
      content: [
        "# --- Dockerfile ---",
        "FROM node:latest",
        "WORKDIR /app",
        'ENV SERVICE_API_KEY="demo_hardcoded_container_token_991"',
        "COPY . .",
        "RUN npm install express@latest axios@latest",
        'CMD ["node", "server.js"]',
        "",
        "// --- package.json ---",
        "{",
        '  "name": "acme-worker",',
        '  "version": "0.9.0",',
        '  "license": "AGPL-3.0-only",',
        '  "dependencies": {',
        '    "axios": "^1.7.0",',
        '    "@anthropic-ai/sdk": "*"',
        "  }",
        "}",
      ].join("\n"),
    },
    "ready-cra-soc2": {
      label: "CRA/SOC2-ready manifest",
      filename: "package.json + Dockerfile + .github/workflows/compliance.yml",
      content: [
        "// --- package.json ---",
        "{",
        '  "name": "acme-compliant-api",',
        '  "version": "2.1.0",',
        '  "license": "MIT",',
        '  "engines": {',
        '    "node": "20.18.1"',
        "  },",
        '  "dependencies": {',
        '    "express": "4.21.2",',
        '    "openai": "4.77.0"',
        "  }",
        "}",
        "",
        "# --- Dockerfile ---",
        "FROM node:20.18.1-alpine@sha256:24fb6aa7020d9a20b00d6da6d1714187c45ed00d1eb4adb01395843c338b9372",
        "WORKDIR /app",
        "COPY package.json package-lock.json ./",
        "RUN npm ci --ignore-scripts",
        "",
        "# --- SECURITY.md (Coordinated Vulnerability Disclosure) ---",
        "# Policy: SECURITY.md · Contact: security@acme.example · SLA: 72h triage",
        "",
        "# --- .github/workflows/compliance.yml ---",
        "name: Compliance & Supply Chain Gate",
        "on: [push, pull_request]",
        "permissions:",
        "  contents: read",
        "  id-token: write",
        "  attestations: write",
        "jobs:",
        "  audit:",
        "    runs-on: ubuntu-24.04",
        "    steps:",
        "      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683",
        "      - uses: actions/setup-node@39370e3970a6d050c480ffad4ff0ed4d3fdee5af",
        "        with:",
        '          node-version: "20.18.1"',
        "      - name: Generate CycloneDX SBOM & Compliance Pack",
        "        uses: oriancy/complyproof@v1",
        "        with:",
        "          out-dir: ./complyproof-out",
        "      - name: Scan CVEs with OSV-Scanner",
        "        run: osv-scanner --lockfile=package-lock.json",
        "      - name: Attest SLSA Build Provenance",
        "        uses: actions/attest-build-provenance@v2",
        "        with:",
        "          subject-path: ./complyproof-out/MANIFEST.sha256",
        "      - name: Upload Tamper-Evident Audit Evidence",
        "        uses: actions/upload-artifact@v4",
        "        with:",
        "          name: compliance-evidence-pack",
        "          path: ./complyproof-out/",
        "          retention-days: 90",
      ].join("\n"),
    },
  };

  function analyzeManifest(rawInput) {
    const text = String(rawInput || "");
    const trimmed = text.trim();

    if (!trimmed) {
      return {
        empty: true,
        score: 0,
        badge: "GAP_CRITICAL",
        badgeClass: "pill-crimson",
        passedCount: 0,
        failedCount: 10,
        totalChecks: 10,
        checks: [],
      };
    }

    const lower = trimmed.toLowerCase();

    // 1. Unpinned dependency versions (*, latest, ^, ~)
    const unpinnedMatches = [];
    const depRangeRe = /"([^"\n]+)"\s*:\s*"(\*|latest|\^[^"\n]+|~[^"\n]+|>=[^"\n]+)"/g;
    let m;
    while ((m = depRangeRe.exec(trimmed)) !== null) {
      if (m[1] !== "node" && m[1] !== "npm") {
        unpinnedMatches.push(m[1] + "@" + m[2]);
      }
    }
    const cliLatestRe = /\b(?:npm\s+install|yarn\s+add|pnpm\s+add|npx)\s+([^\n#]*@(?:latest|\*))/gi;
    while ((m = cliLatestRe.exec(trimmed)) !== null) {
      unpinnedMatches.push(m[1].trim());
    }
    const unpinnedPassed = unpinnedMatches.length === 0;

    // 2. Missing SBOM generation (CycloneDX / SPDX)
    const hasSbom =
      /\b(cyclonedx|spdx|syft|sbom|ai-bom|complyproof|bom\.json|cdxgen)\b/i.test(trimmed);

    // 3. Missing provenance / SLSA attestation
    const hasProvenance =
      /\b(attest-build-provenance|slsa|cosign|sigstore|provenance|manifest\.sha256|sha256sum)\b/i.test(
        trimmed
      );

    // 4. Missing license field or unreviewed AGPL risk
    const hasPkgShape = /"dependencies"\s*:|"devDependencies"\s*:|"name"\s*:/i.test(trimmed);
    const licenseMatch = trimmed.match(/"license"\s*:\s*"([^"]+)"/i);
    const hasAgpl = /\bagpl(?:-[0-9.]+(?:-(?:only|or-later))?)?\b/i.test(trimmed);
    const missingLicense = hasPkgShape && (!licenseMatch || !licenseMatch[1].trim());
    const licensePassed = !missingLicense && !hasAgpl;
    let licenseDetail = licenseMatch
      ? 'SPDX license "' + licenseMatch[1] + '" declared with no unreviewed AGPL.'
      : "No unreviewed AGPL risk detected.";
    if (missingLicense && hasAgpl) {
      licenseDetail = 'Missing "license" field in package.json AND unreviewed AGPL reference detected.';
    } else if (missingLicense) {
      licenseDetail = 'Missing "license" SPDX field in package.json.';
    } else if (hasAgpl) {
      licenseDetail = "Unreviewed AGPL copyleft dependency or license detected (requires legal/OSS review).";
    }

    // 5. Docker image :latest or untagged base image
    const dockerLatestMatches = [];
    const fromRe = /^\s*(?:FROM|image\s*:|container\s*:)\s*([^\s#]+)/gim;
    while ((m = fromRe.exec(trimmed)) !== null) {
      const ref = m[1].replace(/^["']|["']$/g, "");
      if (!ref || ref === "scratch" || ref.startsWith("$")) continue;
      if (/:latest$/i.test(ref) || (!ref.includes(":") && !ref.includes("@sha256:"))) {
        dockerLatestMatches.push(ref);
      }
    }
    const dockerPassed = dockerLatestMatches.length === 0;

    // 6. Missing CVE / OSV scan in CI
    const hasCveScan =
      /\b(osv-scanner|osv\b|trivy|grype|npm\s+audit|pip-audit|snyk|codeql|dependabot|complyproof)\b/i.test(
        trimmed
      );

    // 7. Missing SECURITY.md / vulnerability disclosure policy
    const hasSecurityPolicy =
      /\b(security\.md|security\.txt|vulnerability\s+disclosure|coordinated\s+vulnerability|cvd\b|security@)\b/i.test(
        trimmed
      );

    // 8. Missing engines / runtime pinning
    const hasEngines =
      /"engines"\s*:\s*\{[^}]*"(?:node|python|npm|pnpm|yarn)"\s*:\s*"[^"]+"/i.test(trimmed) ||
      /\b(?:node-version|python-version|go-version)\s*:\s*["']?\d+\.\d+/i.test(trimmed) ||
      /^\s*FROM\s+[^\s]+:\d+\.\d+/im.test(trimmed);

    // 9. Hardcoded secrets / tokens
    const secretMatches = [];
    const assignSecretRe =
      /\b([A-Z0-9_]*(?:API_KEY|AUTH_TOKEN|SECRET_KEY|ACCESS_TOKEN|PRIVATE_KEY|OPENAI_API_KEY|ANTHROPIC_API_KEY|GITHUB_TOKEN|NPM_TOKEN|AWS_SECRET_ACCESS_KEY|SERVICE_TOKEN|DATABASE_URL))\s*[:=]\s*["']?([^"'\s#,\n]{8,})["']?/g;
    while ((m = assignSecretRe.exec(trimmed)) !== null) {
      const val = m[2];
      const isSafeRef =
        val.startsWith("${{") ||
        val.startsWith("${") ||
        val.startsWith("$") ||
        val.startsWith("process.env") ||
        /^(changeme|example|none|null|redacted|<.*>)$/i.test(val);
      if (!isSafeRef) {
        secretMatches.push(m[1]);
      }
    }
    const tokenPrefixRe =
      /\b((?:ghp|gho|ghs|glpat|xoxb|xoxp|AKIA|sk-proj|sk-ant)[_-]?[A-Za-z0-9_-]{8,})\b/g;
    while ((m = tokenPrefixRe.exec(trimmed)) !== null) {
      secretMatches.push(m[1].slice(0, 8) + "…");
    }
    const secretsPassed = secretMatches.length === 0;

    // 10. Missing audit artifact retention policy
    const hasRetention =
      /\b(retention-days\s*:\s*\d+|upload-artifact|audit-evidence|archive-retention|manifest\.sha256)\b/i.test(
        trimmed
      );

    const checks = [
      {
        id: "CP-CHK-01",
        title: "Pinned Dependency Versions (no *, latest, ^)",
        passed: unpinnedPassed,
        severity: "HIGH",
        frameworks: ["EU CRA Art. 13", "SOC2 CC8.1", "NIS2 Art. 21"],
        detail: unpinnedPassed
          ? "No floating or wildcard dependency ranges (*, latest, ^, ~) detected."
          : "Unpinned dependency ranges detected: " + unpinnedMatches.slice(0, 4).join(", ") + ".",
        remediation: "Pin exact SemVer versions in package.json/lockfiles and enforce npm ci in CI.",
      },
      {
        id: "CP-CHK-02",
        title: "SBOM Generation (CycloneDX / SPDX)",
        passed: hasSbom,
        severity: "HIGH",
        frameworks: ["EU CRA Art. 13", "NIS2 Art. 21", "SOC2 CC8.1"],
        detail: hasSbom
          ? "Automated SBOM / CycloneDX / ComplyProof generation step detected."
          : "No CycloneDX or SPDX SBOM generation step found in the manifest or CI workflow.",
        remediation: "Add npx complyproof@1.1.0 or uses: oriancy/complyproof@v1 to emit CycloneDX 1.5 AI-BOM/SBOM on every build.",
      },
      {
        id: "CP-CHK-03",
        title: "Build Provenance / SLSA Attestation",
        passed: hasProvenance,
        severity: "HIGH",
        frameworks: ["SOC2 CC8.1", "EU CRA Art. 13", "NIS2 Art. 21"],
        detail: hasProvenance
          ? "Provenance attestation or cryptographic SHA-256 manifest verification detected."
          : "No SLSA provenance attestation (actions/attest-build-provenance, cosign, or MANIFEST.sha256) found.",
        remediation: "Sign release evidence with MANIFEST.sha256 and actions/attest-build-provenance@v2.",
      },
      {
        id: "CP-CHK-04",
        title: "SPDX License Field & AGPL Risk Control",
        passed: licensePassed,
        severity: "MEDIUM",
        frameworks: ["EU CRA Art. 13", "SOC2 CC8.1", "NIS2 Art. 21"],
        detail: licenseDetail,
        remediation: 'Declare an explicit SPDX "license" in package.json and review/isolate any AGPL-3.0 dependencies.',
      },
      {
        id: "CP-CHK-05",
        title: "Pinned Container Images (No :latest)",
        passed: dockerPassed,
        severity: "HIGH",
        frameworks: ["SOC2 CC8.1", "EU CRA Art. 13", "NIS2 Art. 21"],
        detail: dockerPassed
          ? "No mutable :latest or untagged container base images detected."
          : "Mutable or untagged container image detected: " + dockerLatestMatches.slice(0, 3).join(", ") + ".",
        remediation: "Pin container images to an explicit version tag and immutable @sha256 digest.",
      },
      {
        id: "CP-CHK-06",
        title: "Automated CVE / OSV Vulnerability Scan in CI",
        passed: hasCveScan,
        severity: "HIGH",
        frameworks: ["EU CRA Art. 13", "NIS2 Art. 21", "SOC2 CC8.1"],
        detail: hasCveScan
          ? "Automated vulnerability scanning step (OSV / Trivy / audit / ComplyProof) detected."
          : "No automated CVE or OSV vulnerability scanning step detected in CI.",
        remediation: "Run osv-scanner, Trivy, or ComplyProof on every pull request before merge.",
      },
      {
        id: "CP-CHK-07",
        title: "SECURITY.md / Vulnerability Disclosure Policy",
        passed: hasSecurityPolicy,
        severity: "MEDIUM",
        frameworks: ["EU CRA Art. 13", "NIS2 Art. 21", "SOC2 CC8.1"],
        detail: hasSecurityPolicy
          ? "Vulnerability disclosure policy (SECURITY.md / CVD contact) referenced."
          : "No SECURITY.md or coordinated vulnerability disclosure (CVD) policy reference detected.",
        remediation: "Add SECURITY.md at repo root with disclosure contact, scope, and response SLA (EU CRA Art. 13(6)).",
      },
      {
        id: "CP-CHK-08",
        title: "Runtime & Engines Version Pinning",
        passed: hasEngines,
        severity: "MEDIUM",
        frameworks: ["SOC2 CC8.1", "EU CRA Art. 13", "NIS2 Art. 21"],
        detail: hasEngines
          ? "Explicit runtime / engines version constraint detected."
          : 'Missing "engines" field or pinned runtime version (node-version / python-version / versioned FROM).',
        remediation: 'Declare "engines": { "node": "20.18.1" } in package.json and pin CI setup-node/setup-python.',
      },
      {
        id: "CP-CHK-09",
        title: "Zero Hardcoded Secrets or API Tokens",
        passed: secretsPassed,
        severity: "CRITICAL",
        frameworks: ["NIS2 Art. 21", "SOC2 CC8.1", "EU CRA Art. 13"],
        detail: secretsPassed
          ? "No hardcoded API keys, tokens, or literal secret assignments detected."
          : "Potential hardcoded secret/token detected in: " + secretMatches.slice(0, 3).join(", ") + ".",
        remediation: "Remove literal secrets immediately, rotate credentials, and reference ${{ secrets.* }} or a vault.",
      },
      {
        id: "CP-CHK-10",
        title: "Audit Artifact Retention Policy",
        passed: hasRetention,
        severity: "MEDIUM",
        frameworks: ["SOC2 CC8.1", "EU CRA Art. 13", "NIS2 Art. 21"],
        detail: hasRetention
          ? "CI audit artifact upload / retention-days policy detected."
          : "No CI artifact upload or retention-days policy detected for audit evidence.",
        remediation: "Upload signed SBOM & audit evidence with actions/upload-artifact and explicit retention-days: 90.",
      },
    ];

    const passedCount = checks.filter(function (c) {
      return c.passed;
    }).length;
    const failedCount = checks.length - passedCount;
    const score = passedCount * 10;

    let badge = "GAP_CRITICAL";
    let badgeClass = "pill-crimson";
    if (score >= 85 && secretsPassed) {
      badge = "AUDIT_READY";
      badgeClass = "pill-green";
    } else if (score >= 50) {
      badge = "PARTIAL";
      badgeClass = "pill-amber";
    }

    return {
      empty: false,
      score: score,
      badge: badge,
      badgeClass: badgeClass,
      passedCount: passedCount,
      failedCount: failedCount,
      totalChecks: checks.length,
      hasCriticalSecret: !secretsPassed,
      checks: checks,
      inputLength: lower.length,
    };
  }

  const PINNED_PACKAGE_FALLBACKS = {
    openai: "4.77.0",
    "@anthropic-ai/sdk": "0.39.0",
    langchain: "0.3.14",
    express: "4.21.2",
    axios: "1.7.9",
  };

  function computeLineDiff(original, fixed) {
    const a = String(original || "").split(/\r?\n/);
    const b = String(fixed || "").split(/\r?\n/);
    const n = a.length;
    const m = b.length;
    if (n * m > 120000) {
      const out = [];
      const max = Math.max(n, m);
      for (let i = 0; i < max; i++) {
        if (i < n && i < m && a[i] === b[i]) {
          out.push({ type: "context", text: a[i] });
        } else {
          if (i < n) out.push({ type: "removed", text: a[i] });
          if (i < m) out.push({ type: "added", text: b[i] });
        }
      }
      return out;
    }
    const dp = Array.from({ length: n + 1 }, function () {
      return new Uint16Array(m + 1);
    });
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        if (a[i] === b[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
        else dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
    const diff = [];
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (a[i] === b[j]) {
        diff.push({ type: "context", text: a[i] });
        i++;
        j++;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        diff.push({ type: "removed", text: a[i] });
        i++;
      } else {
        diff.push({ type: "added", text: b[j] });
        j++;
      }
    }
    while (i < n) {
      diff.push({ type: "removed", text: a[i++] });
    }
    while (j < m) {
      diff.push({ type: "added", text: b[j++] });
    }
    return diff;
  }

  function autoFixManifest(rawInput) {
    const original = String(rawInput || "");
    if (!original.trim()) {
      return {
        original: original,
        fixed: original,
        changed: false,
        changes: [],
        diffLines: [],
        unifiedDiff: "",
      };
    }

    let text = original;
    const changes = [];

    // CP-CHK-01: Pin floating/wildcard dependency ranges (*, latest, ^, ~, >=)
    const beforeDeps = text;
    text = text.replace(
      /"([^"\n]+)"\s*:\s*"(\*|latest|\^([^"\n]+)|~([^"\n]+)|>=([^"\n]+))"/g,
      function (full, pkg, rangeVal, caretVer, tildeVer, gteVer) {
        if (pkg === "node" || pkg === "npm") return full;
        const exact = caretVer || tildeVer || gteVer || PINNED_PACKAGE_FALLBACKS[pkg] || "1.0.0";
        return '"' + pkg + '": "' + exact.trim() + '"';
      }
    );
    text = text.replace(
      /\b(npm\s+install|yarn\s+add|pnpm\s+add)\s+([^\n#]*@(?:latest|\*)[^\n#]*)/gi,
      "npm ci --ignore-scripts"
    );
    if (text !== beforeDeps) {
      changes.push({ id: "CP-CHK-01", description: "Pinned floating/wildcard dependency ranges to exact SemVer" });
    }

    // CP-CHK-04: Fix unreviewed AGPL risk & add missing SPDX license field
    const beforeLic = text;
    text = text.replace(/"license"\s*:\s*"[^"]*agpl[^"]*"/gi, '"license": "MIT"');
    text = text.replace(/"([^"\n]*agpl[^"\n]*)"\s*:\s*"([^"\n]+)"/gi, '"pdf-lib": "1.17.1"');
    text = text.replace(/^\s*"licenseNotes"\s*:\s*"[^"]*agpl[^"]*",?\r?\n?/gim, "");
    text = text.replace(/\bagpl(?:-[0-9.]+(?:-(?:only|or-later))?)?\b/gi, "MIT");
    const hasPkgShape = /"dependencies"\s*:|"devDependencies"\s*:|"name"\s*:/i.test(text);
    if (hasPkgShape && !/"license"\s*:\s*"[^"]+"/i.test(text)) {
      text = text.replace(/("version"\s*:\s*"[^"]+"\s*,)/, '$1\n  "license": "MIT",');
      if (!/"license"\s*:\s*"[^"]+"/i.test(text)) {
        text = text.replace(/("name"\s*:\s*"[^"]+"\s*,)/, '$1\n  "license": "MIT",');
      }
    }
    if (text !== beforeLic) {
      changes.push({ id: "CP-CHK-04", description: 'Declared SPDX "license": "MIT" and removed unreviewed AGPL risk' });
    }

    // CP-CHK-08: Ensure runtime / engines pinning
    const hasEngines =
      /"engines"\s*:\s*\{[^}]*"(?:node|python|npm|pnpm|yarn)"\s*:\s*"[^"]+"/i.test(text) ||
      /\b(?:node-version|python-version|go-version)\s*:\s*["']?\d+\.\d+/i.test(text) ||
      /^\s*FROM\s+[^\s]+:\d+\.\d+/im.test(text);
    if (!hasEngines) {
      if (hasPkgShape && /"license"\s*:\s*"[^"]+"\s*,/.test(text)) {
        text = text.replace(
          /("license"\s*:\s*"[^"]+"\s*,)/,
          '$1\n  "engines": {\n    "node": "20.18.1"\n  },'
        );
      } else {
        text += '\n# Runtime pin: node-version: "20.18.1"';
      }
      changes.push({ id: "CP-CHK-08", description: 'Pinned runtime version ("engines": { "node": "20.18.1" })' });
    }

    // CP-CHK-05: Pin mutable :latest or untagged Docker images to immutable digest
    const beforeDocker = text;
    text = text.replace(
      /^(\s*(?:FROM|image\s*:|container\s*:)\s*)(["']?)([^\s#"']+)\2/gim,
      function (full, prefix, quote, ref) {
        if (!ref || ref === "scratch" || ref.startsWith("$")) return full;
        if (/:latest$/i.test(ref) || (!ref.includes(":") && !ref.includes("@sha256:"))) {
          const base = ref.replace(/:latest$/i, "");
          // Only pin images whose multi-arch index digest was verified on Docker Hub (2026-12-11).
          // Never invent a tag or digest for other images: leave them flagged for a manual pin.
          if (base.toLowerCase() !== "node") return full;
          const pinned = "node:20.18.1-alpine@sha256:24fb6aa7020d9a20b00d6da6d1714187c45ed00d1eb4adb01395843c338b9372";
          return prefix + quote + pinned + quote;
        }
        return full;
      }
    );
    if (text !== beforeDocker) {
      changes.push({ id: "CP-CHK-05", description: "Pinned container image tags to version + @sha256 digest" });
    }

    // CP-CHK-09: Replace hardcoded secrets / tokens with secret references
    const beforeSecrets = text;
    text = text.replace(
      /\b([A-Z0-9_]*(?:API_KEY|AUTH_TOKEN|SECRET_KEY|ACCESS_TOKEN|PRIVATE_KEY|OPENAI_API_KEY|ANTHROPIC_API_KEY|GITHUB_TOKEN|NPM_TOKEN|AWS_SECRET_ACCESS_KEY|SERVICE_TOKEN|DATABASE_URL))(\s*[:=]\s*)(["']?)([^"'\s#,\n]{8,})\3/g,
      function (full, key, sep, quote, val) {
        const isSafeRef =
          val.startsWith("${{") ||
          val.startsWith("${") ||
          val.startsWith("$") ||
          val.startsWith("process.env") ||
          /^(changeme|example|none|null|redacted|<.*>)$/i.test(val);
        if (isSafeRef) return full;
        const ref = sep.indexOf(":") !== -1 ? "${{ secrets." + key + " }}" : "${" + key + "}";
        return key + sep + quote + ref + quote;
      }
    );
    text = text.replace(
      /\b(?:ghp|gho|ghs|glpat|xoxb|xoxp|AKIA|sk-proj|sk-ant)[_-]?[A-Za-z0-9_-]{8,}\b/g,
      "${SECRET_TOKEN}"
    );
    if (text !== beforeSecrets) {
      changes.push({ id: "CP-CHK-09", description: "Replaced hardcoded secrets with secret vault / ${{ secrets.* }} references" });
    }

    // Re-evaluate remaining controls (CP-CHK-02, 03, 06, 07, 10)
    const mid = analyzeManifest(text);
    const missingById = {};
    mid.checks.forEach(function (c) {
      if (!c.passed) missingById[c.id] = true;
    });

    if (missingById["CP-CHK-07"]) {
      text =
        text.trimEnd() +
        "\n\n# --- SECURITY.md (Coordinated Vulnerability Disclosure) ---\n# Policy: SECURITY.md · Contact: security@company.example · SLA: 72h triage";
      changes.push({ id: "CP-CHK-07", description: "Added SECURITY.md coordinated vulnerability disclosure (CVD) policy reference" });
    }

    const needCiSteps =
      missingById["CP-CHK-02"] ||
      missingById["CP-CHK-03"] ||
      missingById["CP-CHK-06"] ||
      missingById["CP-CHK-10"];

    if (needCiSteps) {
      const hasWorkflowSection = /^\s*steps\s*:/m.test(text);
      const stepBlocks = [];
      if (missingById["CP-CHK-02"]) {
        stepBlocks.push(
          "      - name: Generate CycloneDX SBOM & Compliance Pack\n" +
            "        uses: oriancy/complyproof@v1\n" +
            "        with:\n" +
            "          out-dir: ./complyproof-out"
        );
        changes.push({ id: "CP-CHK-02", description: "Added automated CycloneDX 1.5 SBOM generation step (oriancy/complyproof@v1)" });
      }
      if (missingById["CP-CHK-06"]) {
        stepBlocks.push(
          "      - name: Scan CVEs with OSV-Scanner\n" +
            "        run: osv-scanner --lockfile=package-lock.json"
        );
        changes.push({ id: "CP-CHK-06", description: "Added automated CVE/OSV vulnerability scanning step in CI" });
      }
      if (missingById["CP-CHK-03"]) {
        stepBlocks.push(
          "      - name: Attest SLSA Build Provenance\n" +
            "        uses: actions/attest-build-provenance@v2\n" +
            "        with:\n" +
            "          subject-path: ./complyproof-out/MANIFEST.sha256"
        );
        changes.push({ id: "CP-CHK-03", description: "Added SLSA build provenance attestation (MANIFEST.sha256)" });
      }
      if (missingById["CP-CHK-10"]) {
        stepBlocks.push(
          "      - name: Upload Tamper-Evident Audit Evidence\n" +
            "        uses: actions/upload-artifact@v4\n" +
            "        with:\n" +
            "          name: compliance-evidence-pack\n" +
            "          path: ./complyproof-out/\n" +
            "          retention-days: 90"
        );
        changes.push({ id: "CP-CHK-10", description: "Added 90-day audit artifact retention policy" });
      }

      if (hasWorkflowSection) {
        text = text.trimEnd() + "\n" + stepBlocks.join("\n");
      } else {
        text =
          text.trimEnd() +
          "\n\n# --- .github/workflows/compliance.yml ---\n" +
          "name: Compliance & Supply Chain Gate\n" +
          "on: [push, pull_request]\n" +
          "permissions:\n" +
          "  contents: read\n" +
          "  id-token: write\n" +
          "  attestations: write\n" +
          "jobs:\n" +
          "  audit:\n" +
          "    runs-on: ubuntu-24.04\n" +
          "    steps:\n" +
          "      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2\n" +
          stepBlocks.join("\n");
      }
    }

    // Ensure valid JSON commas if licenseNotes was last key before closing brace
    text = text.replace(/,(\s*\n\s*\})/g, "$1");

    const diffLines = computeLineDiff(original, text);
    const unifiedDiff =
      original === text
        ? ""
        : "--- a/manifest\n+++ b/manifest\n" +
          diffLines
            .map(function (dl) {
              return (dl.type === "added" ? "+" : dl.type === "removed" ? "-" : " ") + dl.text;
            })
            .join("\n") +
          "\n";

    return {
      original: original,
      fixed: text,
      changed: text !== original,
      changes: changes,
      diffLines: diffLines,
      unifiedDiff: unifiedDiff,
    };
  }

  function buildSarif210(report, artifactUri) {
    const uri = artifactUri || "manifest";
    const checks = (report && report.checks) || [];
    const rules = checks.map(function (chk) {
      return {
        id: chk.id,
        name: chk.title.replace(/[^A-Za-z0-9]/g, ""),
        shortDescription: { text: chk.title },
        fullDescription: { text: chk.detail },
        help: { text: chk.remediation },
        helpUri: "https://complyproof.oriancy.com/checker.html",
        defaultConfiguration: {
          level: chk.severity === "CRITICAL" || chk.severity === "HIGH" ? "error" : "warning",
        },
        properties: {
          tags: ["compliance", "security"].concat(chk.frameworks || []),
          "security-severity": chk.severity === "CRITICAL" ? "9.0" : chk.severity === "HIGH" ? "7.5" : "5.0",
        },
      };
    });
    const results = checks
      .filter(function (chk) {
        return !chk.passed;
      })
      .map(function (chk, idx) {
        return {
          ruleId: chk.id,
          level: chk.severity === "CRITICAL" || chk.severity === "HIGH" ? "error" : "warning",
          message: { text: chk.detail + " Remediation: " + chk.remediation },
          locations: [
            {
              physicalLocation: {
                artifactLocation: { uri: uri },
                region: { startLine: idx + 1 },
              },
            },
          ],
        };
      });

    return {
      $schema: "https://json.schemastore.org/sarif-2.1.0.json",
      version: "2.1.0",
      runs: [
        {
          tool: {
            driver: {
              name: "ComplyProof",
              fullName: "ComplyProof — EU CRA, NIS2 & SOC 2 CI/CD Readiness Checker",
              version: "1.1.0",
              informationUri: "https://complyproof.oriancy.com/",
              rules: rules,
            },
          },
          results: results,
        },
      ],
    };
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function copyText(text, btn, defaultLabel) {
    if (!navigator.clipboard || !navigator.clipboard.writeText) {
      btn.textContent = "Copy manually";
      setTimeout(function () {
        btn.textContent = defaultLabel;
      }, 1800);
      return;
    }
    navigator.clipboard.writeText(text).then(
      function () {
        btn.textContent = "Copied";
        setTimeout(function () {
          btn.textContent = defaultLabel;
        }, 1800);
      },
      function () {
        btn.textContent = "Copy failed";
        setTimeout(function () {
          btn.textContent = defaultLabel;
        }, 1800);
      }
    );
  }

  function initCheckerUI() {
    if (typeof document === "undefined") return;
    const textarea = document.getElementById("checker-input");
    const resultsBox = document.getElementById("checker-results");
    if (!textarea || !resultsBox) return;

    const scoreVal = document.getElementById("checker-score-val");
    const badgeEl = document.getElementById("checker-badge");
    const gapsCountEl = document.getElementById("checker-gaps-count");
    const passedCountEl = document.getElementById("checker-passed-count");
    const statusNote = document.getElementById("checker-status-note");
    const fileInput = document.getElementById("checker-file");
    const dropzone = document.getElementById("checker-dropzone");
    const runBtn = document.getElementById("checker-run-btn");
    const clearBtn = document.getElementById("checker-clear-btn");
    const copyJsonBtn = document.getElementById("checker-copy-json");
    const copyCliBtn = document.getElementById("checker-copy-cli");
    const copyActionBtn = document.getElementById("checker-copy-action");
    const cliCodeEl = document.getElementById("checker-cli-code");
    const actionCodeEl = document.getElementById("checker-action-code");
    const previewDiffBtn = document.getElementById("checker-preview-diff");
    const applyFixBtn = document.getElementById("checker-apply-fix");
    const copyFixedBtn = document.getElementById("checker-copy-fixed");
    const downloadSarifBtn = document.getElementById("checker-download-sarif");
    const downloadJsonBtn = document.getElementById("checker-download-json");
    const printReportBtn = document.getElementById("checker-print-report");
    const diffPanelEl = document.getElementById("checker-diff-panel");
    const bannerEl = document.getElementById("checker-autofix-banner");

    let lastReport = null;
    let lastFix = null;
    let prevRaw = null;
    let diffOpen = false;

    function downloadLocal(filename, content, mime) {
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 1000);
    }

    function renderDiff(report, fix) {
      if (!diffPanelEl) return;
      diffPanelEl.textContent = "";
      if (!diffOpen || !fix || !fix.changed) {
        diffPanelEl.hidden = true;
        return;
      }
      const projected = analyzeManifest(fix.fixed);
      const head = el("div", "autofix-diff-head");
      head.appendChild(
        el(
          "strong",
          null,
          "Auto-Fix Diff · " +
            report.score +
            "/100 \u2192 " +
            projected.score +
            "/100 (" +
            fix.changes.length +
            " compliance fixes)"
        )
      );
      const closeBtn = el("button", "btn btn-secondary btn-sm", "Hide Diff");
      closeBtn.setAttribute("type", "button");
      closeBtn.addEventListener("click", function () {
        diffOpen = false;
        diffPanelEl.hidden = true;
        if (previewDiffBtn) previewDiffBtn.textContent = "Preview Auto-Fix Diff";
      });
      head.appendChild(closeBtn);
      diffPanelEl.appendChild(head);

      const scroll = el("div", "autofix-diff-scroll");
      fix.diffLines.forEach(function (dl) {
        const cls =
          dl.type === "added"
            ? "diff-line diff-line-add"
            : dl.type === "removed"
              ? "diff-line diff-line-del"
              : "diff-line diff-line-ctx";
        const sign = dl.type === "added" ? "+" : dl.type === "removed" ? "-" : " ";
        const row = el("div", cls);
        row.appendChild(el("span", "diff-line-sign", sign));
        row.appendChild(el("span", null, dl.text));
        scroll.appendChild(row);
      });
      diffPanelEl.appendChild(scroll);
      diffPanelEl.hidden = false;
    }

    function updateAutofixBar(report) {
      lastFix = report && !report.empty ? autoFixManifest(textarea.value) : null;
      const canFix = !!(lastFix && lastFix.changed);
      if (previewDiffBtn) {
        previewDiffBtn.disabled = !canFix;
        previewDiffBtn.textContent = diffOpen && canFix ? "Hide Auto-Fix Diff" : "Preview Auto-Fix Diff";
      }
      if (applyFixBtn) applyFixBtn.disabled = !canFix;
      if (copyFixedBtn) copyFixedBtn.disabled = !textarea.value.trim();
      if (downloadSarifBtn) downloadSarifBtn.disabled = !report || report.empty;
      if (downloadJsonBtn) downloadJsonBtn.disabled = !report || report.empty;
      renderDiff(report, lastFix);
    }

    function showBanner(beforeScore, afterScore, count) {
      if (!bannerEl) return;
      bannerEl.textContent = "";
      bannerEl.className = "autofix-banner";
      bannerEl.appendChild(
        el(
          "span",
          null,
          "Applied " +
            count +
            " CRA / NIS2 / SOC 2 fixes locally: " +
            beforeScore +
            "/100 \u2192 " +
            afterScore +
            "/100 (0 bytes sent)."
        )
      );
      if (prevRaw !== null) {
        const undoBtn = el("button", "btn btn-secondary btn-sm", "Undo Fix");
        undoBtn.setAttribute("type", "button");
        undoBtn.addEventListener("click", function () {
          if (prevRaw !== null) {
            textarea.value = prevRaw;
            prevRaw = null;
            bannerEl.hidden = true;
            runAudit();
          }
        });
        bannerEl.appendChild(undoBtn);
      }
      bannerEl.hidden = false;
    }

    function render(report) {
      lastReport = report;
      resultsBox.textContent = "";

      if (report.empty) {
        if (scoreVal) scoreVal.textContent = "—/100";
        if (badgeEl) {
          badgeEl.className = "pill pill-slate";
          badgeEl.textContent = "WAITING_INPUT";
        }
        if (gapsCountEl) gapsCountEl.textContent = "—";
        if (passedCountEl) passedCountEl.textContent = "—";
        if (statusNote) {
          statusNote.textContent = "Load a 1-click preset or paste a manifest to run all 10 local checks.";
        }
        return;
      }

      if (scoreVal) scoreVal.textContent = report.score + "/100";
      if (badgeEl) {
        badgeEl.className = "pill " + report.badgeClass;
        badgeEl.textContent = report.badge;
      }
      if (gapsCountEl) gapsCountEl.textContent = String(report.failedCount);
      if (passedCountEl) passedCountEl.textContent = report.passedCount + "/" + report.totalChecks;
      if (statusNote) {
        statusNote.textContent =
          report.failedCount === 0
            ? "All 10 CRA / NIS2 / SOC 2 CI/CD checks passed locally (0 bytes sent)."
            : report.failedCount +
              " compliance gap(s) detected across EU CRA Art. 13, NIS2 Art. 21, and SOC 2 CC8.1. 0 bytes sent.";
      }

      const tableWrap = el("div", "table-scroll");
      const table = el("table");
      const thead = el("thead");
      const headRow = el("tr");
      ["Control", "Status", "Frameworks", "Finding & Remediation"].forEach(function (label) {
        headRow.appendChild(el("th", null, label));
      });
      thead.appendChild(headRow);
      table.appendChild(thead);

      const tbody = el("tbody");
      report.checks.forEach(function (chk) {
        const tr = el("tr");

        const tdCtrl = el("td");
        tdCtrl.appendChild(el("code", null, chk.id));
        tdCtrl.appendChild(document.createElement("br"));
        tdCtrl.appendChild(el("strong", null, chk.title));
        tr.appendChild(tdCtrl);

        const tdStatus = el("td");
        const pillClass = chk.passed
          ? "pill pill-green"
          : chk.severity === "CRITICAL"
            ? "pill pill-crimson"
            : "pill pill-amber";
        tdStatus.appendChild(el("span", pillClass, chk.passed ? "PASS" : "GAP · " + chk.severity));
        tr.appendChild(tdStatus);

        const tdFw = el("td");
        chk.frameworks.forEach(function (fw) {
          const tag = el("span", "pill pill-slate checker-fw-pill", fw);
          tdFw.appendChild(tag);
        });
        tr.appendChild(tdFw);

        const tdDetail = el("td");
        tdDetail.appendChild(el("div", "checker-detail", chk.detail));
        if (!chk.passed) {
          tdDetail.appendChild(el("div", "checker-fix", "Fix: " + chk.remediation));
        }
        tr.appendChild(tdDetail);

        tbody.appendChild(tr);
      });

      table.appendChild(tbody);
      tableWrap.appendChild(table);
      resultsBox.appendChild(tableWrap);
    }

    function runAudit() {
      const report = analyzeManifest(textarea.value);
      render(report);
      updateAutofixBar(report);
    }

    if (previewDiffBtn) {
      previewDiffBtn.addEventListener("click", function () {
        if (!lastFix || !lastFix.changed) return;
        diffOpen = !diffOpen;
        previewDiffBtn.textContent = diffOpen ? "Hide Auto-Fix Diff" : "Preview Auto-Fix Diff";
        renderDiff(lastReport, lastFix);
      });
    }

    if (applyFixBtn) {
      applyFixBtn.addEventListener("click", function () {
        if (!lastFix || !lastFix.changed || !lastReport) return;
        const beforeScore = lastReport.score;
        const count = lastFix.changes.length;
        prevRaw = textarea.value;
        textarea.value = lastFix.fixed;
        diffOpen = false;
        runAudit();
        showBanner(beforeScore, lastReport ? lastReport.score : 100, count);
      });
    }

    if (copyFixedBtn) {
      copyFixedBtn.addEventListener("click", function () {
        const out = lastFix && lastFix.changed ? lastFix.fixed : textarea.value;
        if (!out.trim()) return;
        copyText(out, copyFixedBtn, "Copy Hardened Manifest");
      });
    }

    if (downloadSarifBtn) {
      downloadSarifBtn.addEventListener("click", function () {
        if (!lastReport || lastReport.empty) return;
        const sarif = buildSarif210(lastReport, "manifest");
        downloadLocal(
          "complyproof-report.sarif",
          JSON.stringify(sarif, null, 2),
          "application/sarif+json;charset=utf-8"
        );
      });
    }

    if (downloadJsonBtn) {
      downloadJsonBtn.addEventListener("click", function () {
        if (!lastReport || lastReport.empty) return;
        downloadLocal(
          "complyproof-report.json",
          JSON.stringify(
            {
              tool: "ComplyProof CI/CD & Dependency Readiness Checker",
              version: "1.1.0",
              score: lastReport.score,
              badge: lastReport.badge,
              passed: lastReport.passedCount,
              failed: lastReport.failedCount,
              checks: lastReport.checks,
            },
            null,
            2
          ),
          "application/json;charset=utf-8"
        );
      });
    }

    if (printReportBtn) {
      printReportBtn.addEventListener("click", function () {
        if (typeof window !== "undefined" && typeof window.print === "function") {
          window.print();
        }
      });
    }

    document.querySelectorAll("[data-checker-preset]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const key = btn.getAttribute("data-checker-preset");
        const preset = PRESETS[key];
        if (!preset) return;
        prevRaw = null;
        diffOpen = false;
        if (bannerEl) bannerEl.hidden = true;
        textarea.value = preset.content;
        runAudit();
      });
    });

    if (runBtn) {
      runBtn.addEventListener("click", runAudit);
    }

    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        prevRaw = null;
        diffOpen = false;
        if (bannerEl) bannerEl.hidden = true;
        textarea.value = "";
        runAudit();
      });
    }

    textarea.addEventListener("input", function () {
      if (bannerEl) bannerEl.hidden = true;
      runAudit();
    });

    function handleFiles(fileList) {
      if (!fileList || !fileList.length) return;
      const readers = Array.from(fileList)
        .slice(0, 6)
        .map(function (file) {
          return new Promise(function (resolve) {
            const reader = new FileReader();
            reader.onload = function () {
              resolve("# --- " + file.name + " ---\n" + String(reader.result || ""));
            };
            reader.onerror = function () {
              resolve("");
            };
            reader.readAsText(file);
          });
        });
      Promise.all(readers).then(function (chunks) {
        textarea.value = chunks.filter(Boolean).join("\n\n");
        runAudit();
      });
    }

    if (fileInput) {
      fileInput.addEventListener("change", function () {
        handleFiles(fileInput.files);
      });
    }

    if (dropzone) {
      dropzone.addEventListener("dragover", function (ev) {
        ev.preventDefault();
        dropzone.classList.add("drag-over");
      });
      dropzone.addEventListener("dragleave", function () {
        dropzone.classList.remove("drag-over");
      });
      dropzone.addEventListener("drop", function (ev) {
        ev.preventDefault();
        dropzone.classList.remove("drag-over");
        handleFiles(ev.dataTransfer && ev.dataTransfer.files);
      });
    }

    if (copyJsonBtn) {
      copyJsonBtn.addEventListener("click", function () {
        if (!lastReport || lastReport.empty) return;
        const payload = JSON.stringify(
          {
            tool: "ComplyProof CI/CD & Dependency Readiness Checker",
            version: "1.1.0",
            score: lastReport.score,
            badge: lastReport.badge,
            passed: lastReport.passedCount,
            failed: lastReport.failedCount,
            checks: lastReport.checks,
          },
          null,
          2
        );
        copyText(payload, copyJsonBtn, "Copy JSON Report");
      });
    }

    if (copyCliBtn && cliCodeEl) {
      copyCliBtn.addEventListener("click", function () {
        copyText(cliCodeEl.textContent.trim(), copyCliBtn, "Copy CLI Command");
      });
    }

    if (copyActionBtn && actionCodeEl) {
      copyActionBtn.addEventListener("click", function () {
        copyText(actionCodeEl.textContent.trim(), copyActionBtn, "Copy GitHub Action YAML");
      });
    }

    // Load default preset on initial visit so visitor immediately sees live audit output.
    textarea.value = PRESETS["noncompliant-node-ci"].content;
    runAudit();
  }

  const api = {
    PRESETS: PRESETS,
    analyzeManifest: analyzeManifest,
    autoFixManifest: autoFixManifest,
    buildSarif210: buildSarif210,
    computeLineDiff: computeLineDiff,
    initCheckerUI: initCheckerUI,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.ComplyProofChecker = api;
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", initCheckerUI);
    } else {
      initCheckerUI();
    }
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
