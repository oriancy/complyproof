// ComplyProof browser UI controller — 100% local scan (0 network requests).
// Polar.sh validate API is called ONLY if the user explicitly submits a CMPF-* Pro license key.
(function () {
  const CP = window.ComplyProof;
  if (!CP) return;

  let activeFiles = [];
  let lastReport = null;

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
  }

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

  // Standalone Art. 99(6) calculator widget (for SEO pages)
  function initStandaloneFineCalc() {
    const calcTier = $("calc-tier");
    const calcTurnover = $("calc-turnover");
    const calcSize = $("calc-size");
    const calcOut = $("calc-result");
    if (!calcTier || !calcTurnover || !calcSize || !calcOut) return;

    function update() {
      const fine = CP.calculateArticle99Fine(
        calcTier.value,
        Number(calcTurnover.value) || 0,
        calcSize.value === "sme",
      );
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
            <div class="metric-sub">Protected under Art. 99(6)</div>
          </div>
        </div>
        <p style="font-size:0.86rem;color:var(--ink-muted);margin:10px 0 0;">${escapeHtml(fine.legalBasis)}</p>
      `;
    }

    calcTier.addEventListener("change", update);
    calcTurnover.addEventListener("input", update);
    calcSize.addEventListener("change", update);
    update();
  }

  document.addEventListener("DOMContentLoaded", () => {
    initScannerPage();
    initStandaloneFineCalc();
  });
})();
