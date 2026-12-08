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
        "FROM node:20.18.1-alpine@sha256:4a2b9c7f2a1d8e6c5b3f1a9d0e7c4b2a1f8e6d5c4b3a2f1e0d9c8b7a6f5e4d3c",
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
        "      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9b6834",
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

    let lastReport = null;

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
      render(analyzeManifest(textarea.value));
    }

    document.querySelectorAll("[data-checker-preset]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const key = btn.getAttribute("data-checker-preset");
        const preset = PRESETS[key];
        if (!preset) return;
        textarea.value = preset.content;
        runAudit();
      });
    });

    if (runBtn) {
      runBtn.addEventListener("click", runAudit);
    }

    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        textarea.value = "";
        runAudit();
      });
    }

    textarea.addEventListener("input", runAudit);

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
