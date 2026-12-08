// ComplyProof browser UI controller — 100% local scan (0 network requests).
// Polar.sh validate API is called ONLY if the user explicitly submits a CMPF-* Pro license key.
(function () {
  const CP = window.ComplyProof;
  if (!CP) return;

  let activeFiles = [];
  let lastReport = null;
  let activePreviewTab = "aibom";

  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function downloadText(filename, content, mime) {
    const blob = new Blob([content], { type: mime || "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function readQuestionnaireFromDom() {
    const num = Number($("cp-turnover")?.value || 2000000);
    return {
      projectName: ($("cp-project")?.value || "Local AI Stack").trim(),
      sector: $("cp-sector")?.value || "general-saas",
      userFacingChatbot: Boolean($("cp-chatbot")?.checked),
      generatesSyntheticContent: Boolean($("cp-synthetic")?.checked),
      annexIIIUseCase: $("cp-annex-iii")?.value || "none",
      prohibitedPractice: $("cp-prohibited")?.value || "none",
      role: $("cp-role")?.value || "deployer",
      annualTurnoverEur: Number.isFinite(num) && num >= 0 ? num : 0,
      isSmeOrStartup: $("cp-size")?.value !== "enterprise",
      servesEuFinancialEntities: Boolean($("cp-financial")?.checked),
    };
  }

  function collectInputFiles() {
    const rawText = $("cp-input")?.value || "";
    const filenameInput = ($("cp-filename")?.value || "package.json").trim();

    if (activeFiles.length > 0 && rawText.trim() === formatMultiFilePreview(activeFiles).trim()) {
      return activeFiles;
    }

    if (!rawText.trim()) return [];

    // Support multi-file pasted blocks separated by `--- filename ---`
    const multiParts = rawText.split(/^---\s+([^\n]+?)\s+---\s*$/m);
    if (multiParts.length > 2) {
      const files = [];
      for (let i = 1; i < multiParts.length; i += 2) {
        const name = multiParts[i].trim();
        const body = (multiParts[i + 1] || "").trim();
        if (name && body) files.push({ filename: name, content: body });
      }
      return files;
    }

    return [{ filename: filenameInput || "package.json", content: rawText }];
  }

  function formatMultiFilePreview(files) {
    if (files.length === 1) return files[0].content;
    return files.map((f) => `--- ${f.filename} ---\n${f.content}`).join("\n\n");
  }

  function tierPillClass(tier) {
    if (tier.includes("Prohibited")) return "pill-crimson";
    if (tier.includes("High-Risk")) return "pill-amber";
    if (tier.includes("Transparency")) return "pill-slate";
    return "pill-green";
  }

  function renderReport(report) {
    lastReport = report;
    const out = $("cp-results");
    if (!out) return;

    const fine = report.fineCalculation;
    const score = report.readinessScore;

    const compRows =
      report.scan.components.length > 0
        ? report.scan.components
            .map(
              (c) => `<tr>
                <td><strong>${escapeHtml(c.name)}</strong><br/><code>${escapeHtml(c.rawPackage)}</code> <span style="color:var(--ink-muted)">${escapeHtml(c.version)}</span></td>
                <td>${escapeHtml(c.vendor)}</td>
                <td>${escapeHtml(c.dataTransferProfile)}</td>
                <td><span class="pill ${c.doraCriticality === "Critical" ? "pill-crimson" : c.doraCriticality === "Important" ? "pill-amber" : "pill-green"}">${escapeHtml(c.doraCriticality)}</span></td>
                <td><code>${escapeHtml(c.sourceFile)}</code>${c.securityFlags.length ? `<br/><span style="color:var(--crimson);font-size:0.8rem">${escapeHtml(c.securityFlags.join(" · "))}</span>` : ""}</td>
              </tr>`,
            )
            .join("")
        : `<tr><td colspan="5">No AI/LLM SDKs detected (${report.scan.documentedNegativesCount} non-AI entries verified out-of-scope — Documented-Negative ready).</td></tr>`;

    const gapRows = report.gaps
      .map(
        (g) => `<tr>
          <td><span class="pill ${g.priority === "P0" ? "pill-crimson" : g.priority === "P1" ? "pill-amber" : "pill-slate"}">${escapeHtml(g.priority)}</span></td>
          <td><strong>${escapeHtml(g.framework)}</strong><br/><code>${escapeHtml(g.controlRef)}</code></td>
          <td><strong>${escapeHtml(g.title)}</strong><br/>${escapeHtml(g.action)}</td>
          <td>${escapeHtml(g.dueDate)}</td>
        </tr>`,
      )
      .join("");

    const doraRows =
      report.doraRegister.length > 0
        ? report.doraRegister
            .map(
              (d) => `<tr>
                <td><strong>${escapeHtml(d.vendor)}</strong></td>
                <td>${escapeHtml(d.componentName)}</td>
                <td><span class="pill ${d.criticality === "Critical" ? "pill-crimson" : d.criticality === "Important" ? "pill-amber" : "pill-green"}">${escapeHtml(d.criticality)}</span></td>
                <td>${escapeHtml(d.dataTransferProfile)}</td>
                <td>${d.exitStrategyRequired ? "<strong>Required</strong>" : "Recommended"}</td>
              </tr>`,
            )
            .join("")
        : `<tr><td colspan="5">No external AI/ICT third-party vendors detected.</td></tr>`;

    out.innerHTML = `
      <div class="grid-4" style="margin-top:18px;">
        <div class="metric-box">
          <div class="metric-label">EU AI Act Tier</div>
          <div style="margin-top:6px;"><span class="pill ${tierPillClass(report.classification.riskTier)}">${escapeHtml(report.classification.riskTier)}</span></div>
          <div class="metric-sub">Post-Omnibus 2026/1744</div>
        </div>
        <div class="metric-box">
          <div class="metric-label">Art. 99(6) Fine Cap</div>
          <div class="metric-value">${escapeHtml(CP.formatEur(fine.applicableCapEur))}</div>
          <div class="metric-sub">${escapeHtml(fine.ruleApplied)}${fine.smeSavingsEur > 0 ? ` · saves ${escapeHtml(CP.formatEur(fine.smeSavingsEur))} vs enterprise cap` : ""}</div>
        </div>
        <div class="metric-box">
          <div class="metric-label">Readiness Score</div>
          <div class="metric-value">${score.overall} / 100</div>
          <div class="metric-sub">AI Act ${score.euAiAct} · DORA ${score.dora} · SOC 2 ${score.soc2}</div>
        </div>
        <div class="metric-box">
          <div class="metric-label">AI-BOM Local Scan</div>
          <div class="metric-value">${report.scan.components.length} AI found</div>
          <div class="metric-sub">${report.scan.documentedNegativesCount} non-AI filtered · 0 bytes sent</div>
        </div>
      </div>

      <div class="card" style="margin-top:16px;">
        <h3 style="margin-top:0;">Classification Rationale & Active Obligations (Dec 2026)</h3>
        <p style="margin:6px 0 10px;">${escapeHtml(report.classification.rationale)}</p>
        <p style="margin:0 0 8px;font-size:0.86rem;color:var(--ink-muted);">${escapeHtml(fine.legalBasis)}</p>
        <ul style="margin:8px 0 0;padding-left:18px;font-size:0.9rem;">
          ${report.classification.activeObligationsNow.map((o) => `<li><strong>Active Now:</strong> ${escapeHtml(o)}</li>`).join("")}
          ${report.classification.deferredObligations.map((o) => `<li><strong>Deferred (Omnibus 2026/1744):</strong> ${escapeHtml(o)}</li>`).join("")}
        </ul>
        <div class="cta-row" style="margin-bottom:0;">
          <button type="button" class="btn btn-green btn-sm" id="cp-dl-free-json">Download Risk Summary (.json)</button>
          <button type="button" class="btn btn-secondary btn-sm" id="cp-copy-art50">Copy Article 50 Notice (.md)</button>
          <button type="button" class="btn btn-secondary btn-sm" id="cp-dl-art50">Download Article 50 Notice (.md)</button>
          <button type="button" class="btn btn-secondary btn-sm" id="cp-copy-pr-badge">Copy README Badge &amp; PR Security Summary</button>
        </div>
        <div id="cp-export-status" class="status-msg" aria-live="polite"></div>
      </div>

      <h3>Detected AI Components (${report.scan.components.length})</h3>
      <div class="table-scroll">
        <table>
          <thead>
            <tr><th>Component & Package</th><th>Vendor</th><th>Data Transfer</th><th>DORA Tier</th><th>Source & Alerts</th></tr>
          </thead>
          <tbody>${compRows}</tbody>
        </table>
      </div>

      <h3>Prioritized Remediation Gaps (${report.gaps.length})</h3>
      <div class="table-scroll">
        <table>
          <thead>
            <tr><th>Priority</th><th>Framework</th><th>Action</th><th>Deadline</th></tr>
          </thead>
          <tbody>${gapRows}</tbody>
        </table>
      </div>

      <h3>DORA ICT Third-Party Register Preview (${report.doraRegister.length})</h3>
      <div class="table-scroll">
        <table>
          <thead>
            <tr><th>ICT Vendor</th><th>AI Component</th><th>Criticality</th><th>Residency / Transfer</th><th>Exit Plan</th></tr>
          </thead>
          <tbody>${doraRows}</tbody>
        </table>
      </div>
    `;

    $("cp-dl-free-json")?.addEventListener("click", () => {
      const json = CP.generateFreeRiskSummaryJson(report);
      downloadText("complyproof-risk-summary.json", json, "application/json;charset=utf-8");
      if ($("cp-export-status")) $("cp-export-status").textContent = "Downloaded complyproof-risk-summary.json with SHA-256 hash (0 bytes uploaded).";
    });

    $("cp-copy-art50")?.addEventListener("click", async () => {
      const md = CP.generateArt50TransparencyNoticeMd(report);
      try {
        await navigator.clipboard.writeText(md);
        if ($("cp-export-status")) $("cp-export-status").textContent = "Copied Article 50 Transparency Notice (.md) to clipboard.";
      } catch {
        downloadText("article-50-transparency-notice.md", md, "text/markdown;charset=utf-8");
        if ($("cp-export-status")) $("cp-export-status").textContent = "Downloaded article-50-transparency-notice.md.";
      }
    });

    $("cp-dl-art50")?.addEventListener("click", () => {
      const md = CP.generateArt50TransparencyNoticeMd(report);
      downloadText("article-50-transparency-notice.md", md, "text/markdown;charset=utf-8");
      if ($("cp-export-status")) $("cp-export-status").textContent = "Downloaded article-50-transparency-notice.md.";
    });

    $("cp-copy-pr-badge")?.addEventListener("click", async () => {
      const badgeColor = report.readinessScore.overall >= 80 ? "16a34a" : "d97706";
      const badgeLabel = encodeURIComponent(`Readiness ${report.readinessScore.overall}/100`);
      const md = [
        `[![ComplyProof AI-BOM](https://img.shields.io/badge/ComplyProof-${badgeLabel}-${badgeColor})](https://complyproof.oriancy.com?utm_source=github&utm_medium=readme_badge)`,
        "",
        `### ComplyProof Local Compliance Summary — Readiness ${report.readinessScore.overall}/100`,
        "| Dimension | Result |",
        "| --- | --- |",
        `| EU AI Act Tier (Reg. (EU) 2026/1744) | ${report.classification.riskTier} |`,
        `| AI Components Detected | ${report.scan.components.length} (${report.scan.documentedNegativesCount} non-AI filtered) |`,
        `| Readiness Breakdown | EU AI Act ${report.readinessScore.euAiAct}/100 · DORA ${report.readinessScore.dora}/100 · SOC 2 ${report.readinessScore.soc2}/100 |`,
        `| Priority Gaps | ${report.gaps.length} |`,
        "",
        "*Audited 100% locally (0 bytes uploaded) with [ComplyProof](https://complyproof.oriancy.com?utm_source=pr_comment) · [Controls & Detectors Catalog](https://complyproof.oriancy.com/rules.html)*",
      ].join("\n");
      try {
        await navigator.clipboard.writeText(md);
        if ($("cp-export-status")) $("cp-export-status").textContent = "Copied README badge & PR Security Summary Markdown to clipboard.";
      } catch {
        downloadText("complyproof-pr-summary.md", md, "text/markdown;charset=utf-8");
        if ($("cp-export-status")) $("cp-export-status").textContent = "Downloaded complyproof-pr-summary.md.";
      }
    });

    renderProPreview(report);
  }

  const PREVIEW_LINE_LIMIT = 3;
  const POLAR_SOLO_URL = "https://buy.polar.sh/polar_cl_kaCzarfNUC0jcV74WCv0HUxutN3KXU90pgFLd2Qun1S";
  const POLAR_AGENCY_URL = "https://buy.polar.sh/polar_cl_TzqYeiaGlAspFTSXTxbinYHM0wW3zhs6MELt13eskYc";
  const POLAR_QUARTET_URL = "https://buy.polar.sh/polar_cl_xiP6MgTNEa7FvtiUf53Vh8FB3UvMM1QYjR0mH0VbT6Y?discount_code=FOUNDING";

  function slicePreviewLines(fullText, maxLines) {
    const allLines = String(fullText || "").split("\n");
    const visible = allLines.slice(0, maxLines);
    const hiddenLines = Math.max(0, allLines.length - visible.length);
    return {
      previewText: visible.join("\n"),
      totalLines: allLines.length,
      hiddenLines,
    };
  }

  function renderProPreview(report) {
    const proPreviewEl = $("pro-preview-shell");
    if (!proPreviewEl || !report || typeof CP.generateProAuditorPack !== "function") return;
    proPreviewEl.hidden = false;

    const pack = CP.generateProAuditorPack(report, {
      clientName: report.projectName,
      organizationName: "Preview Mode",
      licenseKeyMasked: "CMPF-****-PREVIEW",
    });

    const aiBomFile = pack.files.find((f) => f.path === "01-ai-bom-cyclonedx.json");
    const dossierFile = pack.files.find((f) => f.path === "02-eu-ai-act-annex-iv-and-art50.md");

    const fullContent =
      activePreviewTab === "aibom"
        ? (aiBomFile ? aiBomFile.content : "{}")
        : activePreviewTab === "dossier"
          ? (dossierFile ? dossierFile.content : "")
          : (pack.manifestContent || "");
    const sliced = slicePreviewLines(fullContent, PREVIEW_LINE_LIMIT);

    proPreviewEl.innerHTML = "";

    const head = document.createElement("div");
    head.className = "pro-preview-head";
    const titleWrap = document.createElement("div");
    const h3 = document.createElement("h3");
    h3.textContent = "Preview Pro Output (First 3 Lines) — Generated Live from Your Scan";
    const sub = document.createElement("p");
    sub.className = "pro-preview-sub";
    sub.textContent =
      report.gaps.length > 0
        ? `${report.scan.components.length} AI component(s) & ${report.gaps.length} priority compliance gap(s) detected — ComplyProof Pro exports the full 8-file CycloneDX 1.5 AI-BOM, EU AI Act Annex IV & DORA Register pack ($59 one-time).`
        : "Browser diagnostics above stay 100% free and instant. Full CycloneDX 1.5 AI-BOM, EU AI Act Annex IV & DORA dossier, and 8-file SHA-256 manifest are unlocked with ComplyProof Pro.";
    titleWrap.appendChild(h3);
    titleWrap.appendChild(sub);
    head.appendChild(titleWrap);
    proPreviewEl.appendChild(head);

    const tabs = document.createElement("div");
    tabs.className = "pro-preview-tabs";
    tabs.setAttribute("role", "tablist");
    const tabDefs = [
      { id: "aibom", label: "CycloneDX 1.5 AI-BOM (.json)" },
      { id: "dossier", label: "EU AI Act Annex IV & Art. 50 (.md)" },
      { id: "manifest", label: "MANIFEST.sha256 (8-File Seal)" },
    ];
    for (const td of tabDefs) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pro-tab-btn" + (activePreviewTab === td.id ? " is-active" : "");
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", activePreviewTab === td.id ? "true" : "false");
      btn.setAttribute("data-pro-tab", td.id);
      btn.textContent = td.label;
      btn.addEventListener("click", () => {
        activePreviewTab = td.id;
        renderProPreview(lastReport);
      });
      tabs.appendChild(btn);
    }
    proPreviewEl.appendChild(tabs);

    const pre = document.createElement("pre");
    pre.className = "pro-preview-code";
    pre.setAttribute("data-testid", "pro-preview-code");
    pre.textContent = sliced.previewText;
    proPreviewEl.appendChild(pre);

    const gateBox = document.createElement("div");
    gateBox.className = "pro-gate-box";
    gateBox.setAttribute("data-testid", "pro-export-gate");

    const gateMeta = document.createElement("div");
    gateMeta.className = "pro-gate-meta";
    const gateSummary = document.createElement("span");
    const gateBadge = document.createElement("span");
    gateBadge.className = "pro-gate-badge";
    gateBadge.textContent = "Pro Export";
    gateSummary.appendChild(gateBadge);

    const tabLabel =
      activePreviewTab === "aibom"
        ? "CycloneDX 1.5 AI-BOM"
        : activePreviewTab === "dossier"
          ? "EU AI Act Annex IV & Art. 50 Dossier"
          : "MANIFEST.sha256";
    gateSummary.appendChild(
      document.createTextNode(
        `Showing first ${PREVIEW_LINE_LIMIT} of ${sliced.totalLines} ${tabLabel} lines (${report.scan.components.length} AI component(s), ${report.gaps.length} gap(s)). +${sliced.hiddenLines} lines locked in browser preview.`
      )
    );
    gateMeta.appendChild(gateSummary);
    gateBox.appendChild(gateMeta);

    const actions = document.createElement("div");
    actions.className = "pro-gate-actions";

    const soloA = document.createElement("a");
    soloA.className = "btn btn-primary btn-sm";
    soloA.href = POLAR_SOLO_URL;
    soloA.rel = "noopener";
    soloA.setAttribute("data-cta", "scanner-unlock-pro-59");
    soloA.textContent = "Unlock Full 8-File Auditor Pack — $59";

    const agencyA = document.createElement("a");
    agencyA.className = "btn btn-secondary btn-sm";
    agencyA.href = POLAR_AGENCY_URL;
    agencyA.rel = "noopener";
    agencyA.setAttribute("data-cta", "scanner-unlock-pro-149");
    agencyA.textContent = "Agency (Unlimited Audits) — $149";

    const quartetA = document.createElement("a");
    quartetA.className = "btn btn-secondary btn-sm";
    quartetA.href = POLAR_QUARTET_URL;
    quartetA.rel = "noopener";
    quartetA.textContent = "All 4 DevSecOps Tools — $111.20 Founding (reg. $139)";

    actions.appendChild(soloA);
    actions.appendChild(agencyA);
    actions.appendChild(quartetA);
    gateBox.appendChild(actions);

    const guarantee = document.createElement("p");
    guarantee.className = "pro-gate-guarantee";
    guarantee.textContent =
      "One-time payment via Polar.sh (no subscription) · Instant MoR VAT invoice · 14-day money-back guarantee · Includes offline CLI, GitHub Action & pre-commit hook.";
    gateBox.appendChild(guarantee);
    proPreviewEl.appendChild(gateBox);
  }

  // Dynamic local checklist enrichment for waitlist.js v2 (0 bytes uploaded)
  window.OriancyUnlockProviders = window.OriancyUnlockProviders || {};
  window.OriancyUnlockProviders.complyproof = ({ email, defaultPack }) => {
    const base = defaultPack.buildMarkdown();
    if (!lastReport) {
      return `${base}\n\n---\nPrepared locally for: ${email}\n`;
    }
    const summaryBlock = [
      "## Your Local Browser Compliance Snapshot (0 Bytes Uploaded)",
      `- **Readiness Score**: ${lastReport.readinessScore.overall}/100 (EU AI Act ${lastReport.readinessScore.euAiAct} · DORA ${lastReport.readinessScore.dora} · SOC 2 ${lastReport.readinessScore.soc2})`,
      `- **EU AI Act Tier**: ${lastReport.classification.riskTier}`,
      `- **AI Components Detected**: ${lastReport.scan.components.length} (${lastReport.gaps.length} priority remediation gap(s))`,
      "",
    ].join("\n");
    return `${summaryBlock}${base}\n\n---\nPrepared locally for: ${email}\n`;
  };

  function runLocalAudit() {
    const files = collectInputFiles();
    const scan = CP.scanFiles(files);
    const q = readQuestionnaireFromDom();
    const report = CP.evaluateCompliance(scan, q);
    renderReport(report);
  }

  function applyPreset(presetId) {
    const preset = CP.SAMPLE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    activeFiles = preset.files;
    if ($("cp-filename")) $("cp-filename").value = preset.files[0].filename;
    if ($("cp-input")) $("cp-input").value = formatMultiFilePreview(preset.files);
    const d = preset.defaults || {};
    if ($("cp-project") && d.projectName) $("cp-project").value = d.projectName;
    if ($("cp-sector") && d.sector) $("cp-sector").value = d.sector;
    if ($("cp-chatbot")) $("cp-chatbot").checked = Boolean(d.userFacingChatbot);
    if ($("cp-synthetic")) $("cp-synthetic").checked = Boolean(d.generatesSyntheticContent);
    if ($("cp-annex-iii") && d.annexIIIUseCase) $("cp-annex-iii").value = d.annexIIIUseCase;
    if ($("cp-prohibited") && d.prohibitedPractice) $("cp-prohibited").value = d.prohibitedPractice;
    if ($("cp-role") && d.role) $("cp-role").value = d.role;
    if ($("cp-turnover") && typeof d.annualTurnoverEur === "number") $("cp-turnover").value = String(d.annualTurnoverEur);
    if ($("cp-size")) $("cp-size").value = d.isSmeOrStartup === false ? "enterprise" : "sme";
    if ($("cp-financial")) $("cp-financial").checked = Boolean(d.servesEuFinancialEntities);
    runLocalAudit();
  }

  function initScannerPage() {
    if (!$("cp-input")) return;

    document.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => applyPreset(btn.getAttribute("data-preset")));
    });

    $("cp-scan-btn")?.addEventListener("click", runLocalAudit);

    const liveIds = [
      "cp-sector",
      "cp-chatbot",
      "cp-synthetic",
      "cp-annex-iii",
      "cp-prohibited",
      "cp-role",
      "cp-turnover",
      "cp-size",
      "cp-financial",
    ];
    for (const id of liveIds) {
      $(id)?.addEventListener("change", runLocalAudit);
    }
    $("cp-turnover")?.addEventListener("input", runLocalAudit);

    // Local FileReader dropzone & file picker (0 uploads)
    const fileInput = $("cp-file-picker");
    const dropzone = $("cp-dropzone");

    async function handleFileList(fileList) {
      const loaded = [];
      for (const f of Array.from(fileList)) {
        const text = await f.text();
        loaded.push({ filename: f.name, content: text });
      }
      if (loaded.length > 0) {
        activeFiles = loaded;
        if ($("cp-filename")) $("cp-filename").value = loaded[0].filename;
        if ($("cp-input")) $("cp-input").value = formatMultiFilePreview(loaded);
        runLocalAudit();
      }
    }

    fileInput?.addEventListener("change", (e) => {
      if (e.target.files) handleFileList(e.target.files);
    });

    if (dropzone) {
      dropzone.addEventListener("dragover", (e) => {
        e.preventDefault();
        dropzone.classList.add("drag-over");
      });
      dropzone.addEventListener("dragleave", () => dropzone.classList.remove("drag-over"));
      dropzone.addEventListener("drop", (e) => {
        e.preventDefault();
        dropzone.classList.remove("drag-over");
        if (e.dataTransfer?.files) handleFileList(e.dataTransfer.files);
      });
    }

    // Pro License Key unlocker (calls Polar.sh ONLY when user clicks Unlock)
    $("cp-unlock-btn")?.addEventListener("click", async () => {
      const key = ($("cp-license-key")?.value || "").trim();
      const clientName = ($("cp-client-name")?.value || "").trim();
      const statusEl = $("cp-license-status");
      if (!statusEl) return;

      if (!CP.isValidKeyFormat(key)) {
        statusEl.style.color = "var(--crimson)";
        statusEl.textContent = "Invalid format. Enter your Polar.sh license key starting with CMPF-...";
        return;
      }

      statusEl.style.color = "var(--ink-muted)";
      statusEl.textContent = "Validating license key directly against Polar.sh Customer Portal...";

      try {
        const res = await CP.validatePolarLicenseKey(key);
        if (!res.valid) {
          statusEl.style.color = "var(--crimson)";
          statusEl.textContent = res.reason;
          return;
        }
        if (!lastReport) runLocalAudit();
        const pack = CP.generateProAuditorPack(lastReport, {
          clientName: clientName || undefined,
          licenseKeyMasked: CP.maskLicenseKey(key),
        });

        const bundleOut = {
          generatedAtUtc: pack.generatedAtUtc,
          manifestSha256: pack.manifestSha256,
          manifestContent: pack.manifestContent,
          files: pack.files,
        };
        downloadText("complyproof-pro-auditor-pack.json", JSON.stringify(bundleOut, null, 2), "application/json;charset=utf-8");
        downloadText("MANIFEST.sha256", pack.manifestContent, "text/plain;charset=utf-8");

        statusEl.style.color = "var(--green)";
        statusEl.textContent = `License verified (${CP.maskLicenseKey(key)}). Downloaded 8-file Auditor Pack + MANIFEST.sha256 (${pack.manifestSha256.slice(0, 12)}…).`;
      } catch (err) {
        statusEl.style.color = "var(--crimson)";
        statusEl.textContent = `Network validation error: ${err instanceof Error ? err.message : String(err)}`;
      }
    });

    // Run initial preset cleanly (0 network calls)
    const defaultPreset = document.body.getAttribute("data-default-preset") || "ai-saas-node";
    applyPreset(defaultPreset);
  }

  // Standalone & Enhanced Art. 99(6) calculator widget (for SEO pages)
  function initStandaloneFineCalc() {
    const calcTier = $("calc-tier");
    const calcTurnover = $("calc-turnover");
    const calcSize = $("calc-size");
    const calcOut = $("calc-result");
    if (!calcTier || !calcTurnover || !calcSize || !calcOut) return;

    const matrixBody = $("calc-matrix-body");
    const formulaBox = $("calc-formula-box");
    const exportStatus = $("calc-export-status");

    const ALL_TIERS = [
      {
        value: "Prohibited (Art. 5)",
        label: "Prohibited AI Practices (Art. 5)",
        article: "Art. 99(3)",
        status: "Active Now",
        pillClass: "pill-crimson",
        ceiling: "€35M / 7%",
      },
      {
        value: "High-Risk (Annex III)",
        label: "Annex III High-Risk Systems",
        article: "Art. 99(4)",
        status: "Deferred 2 Dec 2027",
        pillClass: "pill-amber",
        ceiling: "€15M / 3%",
      },
      {
        value: "Transparency (Art. 50 — Active)",
        label: "Art. 50 Transparency & Marking",
        article: "Art. 99(4)(g)",
        status: "Active Now",
        pillClass: "pill-crimson",
        ceiling: "€15M / 3%",
      },
      {
        value: "Minimal Risk",
        label: "Incorrect / Misleading Info to Authorities",
        article: "Art. 99(5)",
        status: "Active Now",
        pillClass: "pill-slate",
        ceiling: "€7.5M / 1%",
      },
    ];

    let lastCalcSnapshot = null;

    function update() {
      const rawTurnover = Number(calcTurnover.value);
      const turnover = Number.isFinite(rawTurnover) && rawTurnover >= 0 ? rawTurnover : 0;
      const isSme = calcSize.value === "sme";
      const selectedTier = calcTier.value;
      const fine = CP.calculateArticle99Fine(selectedTier, turnover, isSme);

      lastCalcSnapshot = {
        schema: "complyproof.eu-ai-act-art99-estimate.v1",
        toolVersion: CP.TOOL_VERSION,
        generatedAtUtc: new Date().toISOString(),
        telemetryBytesSent: 0,
        disclaimer: CP.LEGAL_DISCLAIMER,
        inputs: {
          tier: selectedTier,
          annualGlobalTurnoverEur: turnover,
          entityClassification: isSme ? "SME / Startup (Art. 99(6))" : "Large Enterprise",
        },
        selectedTierResult: fine,
        allTiersMatrix: ALL_TIERS.map((t) => ({
          tier: t.label,
          article: t.article,
          enforcementStatus: t.status,
          smeCapEur: CP.calculateArticle99Fine(t.value, turnover, true).applicableCapEur,
          enterpriseCapEur: CP.calculateArticle99Fine(t.value, turnover, false).applicableCapEur,
        })),
      };

      calcOut.innerHTML = `
        <div class="grid-3">
          <div class="metric-box">
            <div class="metric-label">Applicable Cap</div>
            <div class="metric-value">${escapeHtml(CP.formatEur(fine.applicableCapEur))}</div>
            <div class="metric-sub">${escapeHtml(fine.ruleApplied)}</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">Enterprise Benchmark</div>
            <div class="metric-value">${escapeHtml(CP.formatEur(fine.standardEnterpriseCapEur))}</div>
            <div class="metric-sub">max(fixed cap, ${(fine.percentCap * 100).toFixed(0)}% turnover)</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">Art. 99(6) SME Reduction</div>
            <div class="metric-value">${escapeHtml(CP.formatEur(fine.smeSavingsEur))}</div>
            <div class="metric-sub">${isSme ? "Protected under Art. 99(6) MIN rule" : "Switch to SME / Startup to view Art. 99(6) cap"}</div>
          </div>
        </div>
        <p style="font-size:0.86rem;color:var(--ink-muted);margin:10px 0 0;">${escapeHtml(fine.legalBasis)}</p>
      `;

      if (formulaBox) {
        const op = isSme ? "min" : "max";
        const pctLabel = `${(fine.percentCap * 100).toFixed(0)}%`;
        formulaBox.innerHTML = `
          <div class="metric-label">Deterministic Formula Breakdown (0 Bytes Uploaded)</div>
          <p style="margin:6px 0 0;font-family:var(--mono);font-size:0.84rem;line-height:1.6;">
            Statutory Fixed Ceiling = <strong>${escapeHtml(CP.formatEur(fine.fixedCapEur))}</strong><br/>
            Turnover Percentage (${escapeHtml(pctLabel)} &times; ${escapeHtml(CP.formatEur(turnover))}) = <strong>${escapeHtml(CP.formatEur(fine.turnoverPercentEur))}</strong><br/>
            Applicable Cap = <strong>${op}(${escapeHtml(CP.formatEur(fine.fixedCapEur))}, ${escapeHtml(CP.formatEur(fine.turnoverPercentEur))}) = ${escapeHtml(CP.formatEur(fine.applicableCapEur))}</strong>
          </p>
        `;
      }

      if (matrixBody) {
        matrixBody.innerHTML = ALL_TIERS.map((t) => {
          const smeRes = CP.calculateArticle99Fine(t.value, turnover, true);
          const entRes = CP.calculateArticle99Fine(t.value, turnover, false);
          const activeRow = t.value === selectedTier ? ' class="row-selected"' : "";
          return `<tr${activeRow}>
            <td><strong>${escapeHtml(t.label)}</strong><br/><code>${escapeHtml(t.article)}</code></td>
            <td><span class="pill ${t.pillClass}">${escapeHtml(t.status)}</span></td>
            <td><code>${escapeHtml(t.ceiling)}</code></td>
            <td><strong>${escapeHtml(CP.formatEur(smeRes.applicableCapEur))}</strong></td>
            <td>${escapeHtml(CP.formatEur(entRes.applicableCapEur))}</td>
            <td>${escapeHtml(CP.formatEur(smeRes.smeSavingsEur))}</td>
          </tr>`;
        }).join("");
      }
    }

    document.querySelectorAll("[data-turnover-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const val = btn.getAttribute("data-turnover-preset");
        const sizePreset = btn.getAttribute("data-size-preset");
        if (val !== null) calcTurnover.value = val;
        if (sizePreset) calcSize.value = sizePreset;
        update();
      });
    });

    $("calc-export-json")?.addEventListener("click", () => {
      if (!lastCalcSnapshot) update();
      const body = JSON.stringify(lastCalcSnapshot, null, 2);
      const sha256 = CP.sha256Hex(body);
      const outJson = JSON.stringify({ ...lastCalcSnapshot, integritySha256: sha256 }, null, 2) + "\n";
      downloadText("eu-ai-act-art99-fine-cap.json", outJson, "application/json;charset=utf-8");
      if (exportStatus) exportStatus.textContent = `Downloaded eu-ai-act-art99-fine-cap.json (SHA-256 ${sha256.slice(0, 12)}…, 0 bytes uploaded).`;
    });

    $("calc-copy-summary")?.addEventListener("click", async () => {
      if (!lastCalcSnapshot) update();
      const s = lastCalcSnapshot;
      const lines = [
        `# EU AI Act Art. 99 Penalty Cap Summary (${s.inputs.entityClassification})`,
        `- Annual Global Turnover: ${CP.formatEur(s.inputs.annualGlobalTurnoverEur)}`,
        `- Selected Tier: ${s.inputs.tier}`,
        `- Applicable Cap: ${CP.formatEur(s.selectedTierResult.applicableCapEur)} (${s.selectedTierResult.ruleApplied})`,
        `- Enterprise Benchmark: ${CP.formatEur(s.selectedTierResult.standardEnterpriseCapEur)}`,
        `- Art. 99(6) SME Reduction: ${CP.formatEur(s.selectedTierResult.smeSavingsEur)}`,
        `- Legal Basis: ${s.selectedTierResult.legalBasis}`,
        `- Disclaimer: ${CP.LEGAL_DISCLAIMER}`,
      ].join("\n");
      try {
        await navigator.clipboard.writeText(lines);
        if (exportStatus) exportStatus.textContent = "Copied Art. 99 penalty cap summary (.md) to clipboard.";
      } catch {
        downloadText("eu-ai-act-art99-summary.md", lines + "\n", "text/markdown;charset=utf-8");
        if (exportStatus) exportStatus.textContent = "Downloaded eu-ai-act-art99-summary.md.";
      }
    });

    calcTier.addEventListener("change", update);
    calcTurnover.addEventListener("input", update);
    calcSize.addEventListener("change", update);
    update();
  }

  // Dedicated AI-BOM Generator page (CycloneDX 1.5 JSON + OWASP formula-safe CSV, 0 bytes uploaded)
  function initAiBomGeneratorPage() {
    const inputEl = $("aibom-input");
    const outEl = $("aibom-results");
    if (!inputEl || !outEl) return;

    let bomFiles = [];
    let currentFormat = "cyclonedx";
    let lastJson = "";
    let lastCsv = "";

    function collectBomFiles() {
      const rawText = inputEl.value || "";
      const filenameInput = ($("aibom-filename")?.value || "package.json").trim();

      if (bomFiles.length > 0 && rawText.trim() === formatMultiFilePreview(bomFiles).trim()) {
        return bomFiles;
      }
      if (!rawText.trim()) return [];

      const multiParts = rawText.split(/^---\s+([^\n]+?)\s+---\s*$/m);
      if (multiParts.length > 2) {
        const files = [];
        for (let i = 1; i < multiParts.length; i += 2) {
          const name = multiParts[i].trim();
          const body = (multiParts[i + 1] || "").trim();
          if (name && body) files.push({ filename: name, content: body });
        }
        return files;
      }
      return [{ filename: filenameInput || "package.json", content: rawText }];
    }

    function buildClientCycloneDx(report) {
      const appName = report.projectName || "Local AI Stack";
      const serialSeed = CP.sha256Hex(`${appName}:${report.generatedAtUtc}:${report.scan.components.length}`);
      const uuid = `${serialSeed.slice(0, 8)}-${serialSeed.slice(8, 12)}-4${serialSeed.slice(13, 16)}-a${serialSeed.slice(17, 20)}-${serialSeed.slice(20, 32)}`;

      const bomPayload = {
        bomFormat: "CycloneDX",
        specVersion: "1.5",
        serialNumber: `urn:uuid:${uuid}`,
        version: 1,
        metadata: {
          timestamp: report.generatedAtUtc,
          tools: [
            {
              vendor: "Oriancy",
              name: "ComplyProof AI-BOM Generator",
              version: CP.TOOL_VERSION,
            },
          ],
          component: {
            type: "application",
            name: appName,
            properties: [
              { name: "complyproof:telemetry_bytes_sent", value: "0" },
              { name: "complyproof:eu_ai_act:omnibus_reg", value: "2026/1744" },
              { name: "complyproof:eu_ai_act:risk_tier", value: report.classification.riskTier },
              { name: "complyproof:files_scanned", value: String(report.scan.filesScanned.length) },
              { name: "complyproof:documented_negatives_count", value: String(report.scan.documentedNegativesCount) },
            ],
          },
        },
        components: report.scan.components.map((c) => ({
          type: c.category === "local-inference" || c.category === "llm-provider" ? "machine-learning-model" : "library",
          "bom-ref": c.id,
          name: c.rawPackage,
          version: c.version,
          supplier: { name: c.vendor },
          description: `${c.name} — ${c.notes}`,
          properties: [
            { name: "complyproof:category", value: c.category },
            { name: "complyproof:assumed_role", value: c.assumedRole },
            { name: "complyproof:data_transfer_profile", value: c.dataTransferProfile },
            { name: "complyproof:dora_criticality", value: c.doraCriticality },
            { name: "complyproof:source_file", value: c.sourceFile },
            { name: "complyproof:evidence", value: c.evidence },
          ],
        })),
      };

      const canonical = JSON.stringify(bomPayload, null, 2);
      const digest = CP.sha256Hex(canonical);
      return {
        digest,
        jsonText: JSON.stringify({ ...bomPayload, properties: [{ name: "complyproof:sha256", value: digest }] }, null, 2) + "\n",
      };
    }

    function buildSafeAiBomCsv(report) {
      const headers = [
        "Component",
        "Package",
        "Version",
        "Vendor",
        "Category",
        "Assumed Role",
        "Data Transfer Profile",
        "DORA Criticality",
        "Source File",
        "Security Alerts",
      ];
      const rows = report.scan.components.map((c) => [
        c.name,
        c.rawPackage,
        c.version,
        c.vendor,
        c.category,
        c.assumedRole,
        c.dataTransferProfile,
        c.doraCriticality,
        c.sourceFile,
        c.securityFlags.join(" | "),
      ]);
      const lines = [headers.map((h) => CP.sanitizeCsvCell(h)).join(",")];
      for (const r of rows) {
        lines.push(r.map((cell) => CP.sanitizeCsvCell(cell)).join(","));
      }
      return lines.join("\n") + "\n";
    }

    function updatePreviewCode() {
      const pre = $("aibom-code-preview");
      if (!pre) return;
      pre.textContent = currentFormat === "cyclonedx" ? lastJson : lastCsv;
      const btnJson = $("aibom-tab-json");
      const btnCsv = $("aibom-tab-csv");
      if (btnJson && btnCsv) {
        btnJson.className = currentFormat === "cyclonedx" ? "btn btn-primary btn-sm" : "btn btn-secondary btn-sm";
        btnCsv.className = currentFormat === "csv" ? "btn btn-primary btn-sm" : "btn btn-secondary btn-sm";
      }
    }

    function runAiBomGeneration() {
      const files = collectBomFiles();
      const scan = CP.scanFiles(files);
      const projectName = ($("aibom-project")?.value || "Local AI Stack").trim();
      const report = CP.evaluateCompliance(scan, {
        projectName,
        sector: "general-saas",
        userFacingChatbot: true,
        generatesSyntheticContent: true,
        annexIIIUseCase: "none",
        prohibitedPractice: "none",
        role: "deployer",
        annualTurnoverEur: 2000000,
        isSmeOrStartup: true,
        servesEuFinancialEntities: true,
      });

      const { digest, jsonText } = buildClientCycloneDx(report);
      lastJson = jsonText;
      lastCsv = buildSafeAiBomCsv(report);

      const externalVendors = new Set(
        scan.components
          .filter((c) => c.dataTransferProfile !== "Local/Zero-Egress")
          .map((c) => c.vendor),
      );

      const rowsHtml =
        scan.components.length > 0
          ? scan.components
              .map(
                (c) => `<tr>
                  <td><strong>${escapeHtml(c.name)}</strong><br/><code>${escapeHtml(c.rawPackage)}</code> <span style="color:var(--ink-muted)">${escapeHtml(c.version)}</span></td>
                  <td>${escapeHtml(c.vendor)}</td>
                  <td><code>${escapeHtml(c.category)}</code></td>
                  <td>${escapeHtml(c.dataTransferProfile)}</td>
                  <td><span class="pill ${c.doraCriticality === "Critical" ? "pill-crimson" : c.doraCriticality === "Important" ? "pill-amber" : "pill-green"}">${escapeHtml(c.doraCriticality)}</span></td>
                  <td><code>${escapeHtml(c.sourceFile)}</code>${c.securityFlags.length ? `<br/><span style="color:var(--crimson);font-size:0.8rem">${escapeHtml(c.securityFlags.join(" · "))}</span>` : ""}</td>
                </tr>`,
              )
              .join("")
          : `<tr><td colspan="6">No AI/LLM dependencies detected (${scan.documentedNegativesCount} non-AI packages verified out-of-scope — Documented-Negative ready).</td></tr>`;

      outEl.innerHTML = `
        <div class="grid-4" style="margin-top:18px;">
          <div class="metric-box">
            <div class="metric-label">AI Components</div>
            <div class="metric-value">${scan.components.length} detected</div>
            <div class="metric-sub">${scan.filesScanned.length} manifest(s) parsed</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">Documented Negatives</div>
            <div class="metric-value">${scan.documentedNegativesCount} filtered</div>
            <div class="metric-sub">Non-AI deps verified out-of-scope</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">External AI Vendors</div>
            <div class="metric-value">${externalVendors.size} sub-processors</div>
            <div class="metric-sub">DORA Art. 28–30 mapped</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">CycloneDX SHA-256</div>
            <div class="metric-value" style="font-family:var(--mono);font-size:1.15rem;">${escapeHtml(digest.slice(0, 12))}…</div>
            <div class="metric-sub">0 bytes sent · local JS only</div>
          </div>
        </div>

        <div class="cta-row" style="margin-top:16px;">
          <button type="button" class="btn btn-green btn-sm" id="aibom-dl-json">Download CycloneDX 1.5 AI-BOM (.json)</button>
          <button type="button" class="btn btn-secondary btn-sm" id="aibom-dl-csv">Download Formula-Safe CSV (.csv)</button>
          <button type="button" class="btn btn-secondary btn-sm" id="aibom-copy-json">Copy CycloneDX JSON</button>
        </div>
        <div id="aibom-export-status" class="status-msg" aria-live="polite"></div>

        <h3>AI-BOM Component Inventory (${scan.components.length})</h3>
        <div class="table-scroll">
          <table>
            <thead>
              <tr><th>Component &amp; Package</th><th>Supplier / Vendor</th><th>Category</th><th>Data Residency</th><th>DORA Tier</th><th>Source &amp; Alerts</th></tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>

        <div class="preset-bar" style="margin-top:18px;">
          <span class="preset-label">Live Artifact Preview:</span>
          <button type="button" class="btn btn-primary btn-sm" id="aibom-tab-json">CycloneDX 1.5 JSON</button>
          <button type="button" class="btn btn-secondary btn-sm" id="aibom-tab-csv">OWASP Formula-Safe CSV</button>
        </div>
        <pre id="aibom-code-preview" class="code-block" style="max-height:360px;overflow:auto;"></pre>
      `;

      updatePreviewCode();

      $("aibom-tab-json")?.addEventListener("click", () => {
        currentFormat = "cyclonedx";
        updatePreviewCode();
      });

      $("aibom-tab-csv")?.addEventListener("click", () => {
        currentFormat = "csv";
        updatePreviewCode();
      });

      $("aibom-dl-json")?.addEventListener("click", () => {
        downloadText("complyproof-ai-bom-cyclonedx-1.5.json", lastJson, "application/json;charset=utf-8");
        if ($("aibom-export-status")) {
          $("aibom-export-status").textContent = "Downloaded complyproof-ai-bom-cyclonedx-1.5.json (CycloneDX 1.5, 0 bytes uploaded).";
        }
      });

      $("aibom-dl-csv")?.addEventListener("click", () => {
        downloadText("complyproof-ai-bom-inventory.csv", lastCsv, "text/csv;charset=utf-8");
        if ($("aibom-export-status")) {
          $("aibom-export-status").textContent = "Downloaded complyproof-ai-bom-inventory.csv (OWASP formula-injection neutralized, 0 bytes uploaded).";
        }
      });

      $("aibom-copy-json")?.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(lastJson);
          if ($("aibom-export-status")) $("aibom-export-status").textContent = "Copied CycloneDX 1.5 AI-BOM JSON to clipboard.";
        } catch {
          downloadText("complyproof-ai-bom-cyclonedx-1.5.json", lastJson, "application/json;charset=utf-8");
          if ($("aibom-export-status")) $("aibom-export-status").textContent = "Downloaded complyproof-ai-bom-cyclonedx-1.5.json.";
        }
      });
    }

    function applyBomPreset(presetId) {
      const preset = CP.SAMPLE_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      bomFiles = preset.files;
      if ($("aibom-filename")) $("aibom-filename").value = preset.files[0].filename;
      if ($("aibom-project") && preset.defaults?.projectName) $("aibom-project").value = preset.defaults.projectName;
      inputEl.value = formatMultiFilePreview(preset.files);
      runAiBomGeneration();
    }

    document.querySelectorAll("[data-aibom-preset]").forEach((btn) => {
      btn.addEventListener("click", () => applyBomPreset(btn.getAttribute("data-aibom-preset")));
    });

    $("aibom-scan-btn")?.addEventListener("click", runAiBomGeneration);

    const fileInput = $("aibom-file-picker");
    const dropzone = $("aibom-dropzone");

    async function handleBomFiles(fileList) {
      const loaded = [];
      for (const f of Array.from(fileList)) {
        const text = await f.text();
        loaded.push({ filename: f.name, content: text });
      }
      if (loaded.length > 0) {
        bomFiles = loaded;
        if ($("aibom-filename")) $("aibom-filename").value = loaded[0].filename;
        inputEl.value = formatMultiFilePreview(loaded);
        runAiBomGeneration();
      }
    }

    fileInput?.addEventListener("change", (e) => {
      if (e.target.files) handleBomFiles(e.target.files);
    });

    if (dropzone) {
      dropzone.addEventListener("dragover", (e) => {
        e.preventDefault();
        dropzone.classList.add("drag-over");
      });
      dropzone.addEventListener("dragleave", () => dropzone.classList.remove("drag-over"));
      dropzone.addEventListener("drop", (e) => {
        e.preventDefault();
        dropzone.classList.remove("drag-over");
        if (e.dataTransfer?.files) handleBomFiles(e.dataTransfer.files);
      });
    }

    const defaultPreset = document.body.getAttribute("data-default-preset") || "ai-saas-node";
    applyBomPreset(defaultPreset);
  }

  document.addEventListener("DOMContentLoaded", () => {
    initScannerPage();
    initStandaloneFineCalc();
    initAiBomGeneratorPage();
  });
})();
