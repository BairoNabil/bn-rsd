(() => {
  "use strict";

  const STORAGE_KEYS = {
    DRAFT: "bnrsd_web_draft_v1",
    SETTINGS: "bnrsd_web_settings_v1"
  };

  const storage = {
    get(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
      } catch (_) {
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch (_) {}
    }
  };

  const savedDraft = storage.get(STORAGE_KEYS.DRAFT, null);
  const savedSettings = storage.get(STORAGE_KEYS.SETTINGS, { rsdLimit: 2 });

  const state = {
    areas: savedDraft && Array.isArray(savedDraft.areas) && savedDraft.areas.length > 0
      ? savedDraft.areas
      : ["", "", ""],
    rsdLimit: Number(savedSettings.rsdLimit) > 0 ? Number(savedSettings.rsdLimit) : 2
  };

  function parseNum(val) {
    if (val === null || val === undefined) return NaN;
    const cleaned = String(val).replace(/,/g, "").trim();
    if (!cleaned) return NaN;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : NaN;
  }

  function calcStats(values) {
    const n = values.length;
    if (n === 0) return { n: 0, mean: NaN, sd: NaN, rsd: NaN };
    const mean = values.reduce((acc, v) => acc + v, 0) / n;
    if (n < 2) return { n, mean, sd: NaN, rsd: NaN };
    const variance = values.reduce((acc, v) => acc + (v - mean) * (v - mean), 0) / (n - 1);
    const sd = Math.sqrt(variance);
    const rsd = mean !== 0 ? (sd / Math.abs(mean)) * 100 : NaN;
    return { n, mean, sd, rsd };
  }

  function formatAreaNumber(val) {
    if (!Number.isFinite(val)) return "—";
    if (Math.abs(val) >= 1000 || Math.abs(val - Math.round(val)) < 0.0005) {
      return Math.round(val).toLocaleString("en-US");
    }
    return Number(val.toFixed(2)).toLocaleString("en-US");
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), 2200);
  }

  function persistDraft() {
    storage.set(STORAGE_KEYS.DRAFT, { areas: state.areas });
  }

  function persistSettings() {
    storage.set(STORAGE_KEYS.SETTINGS, { rsdLimit: state.rsdLimit });
  }

  function computeRsd() {
    const validEntries = [];
    state.areas.forEach((raw, idx) => {
      const n = parseNum(raw);
      if (Number.isFinite(n)) {
        validEntries.push({ value: n, index: idx + 1 });
      }
    });

    const stats = calcStats(validEntries.map((e) => e.value));
    let minEntry = null;
    let maxEntry = null;

    for (const item of validEntries) {
      if (!minEntry || item.value < minEntry.value) minEntry = item;
      if (!maxEntry || item.value > maxEntry.value) maxEntry = item;
    }

    return { validEntries, stats, minEntry, maxEntry };
  }

  function renderRsdRows() {
    const container = document.getElementById("rsd-rows-list");
    container.innerHTML = "";
    document.getElementById("rsd-count-val").textContent = String(state.areas.length);

    state.areas.forEach((val, idx) => {
      const row = document.createElement("div");
      row.className = "rsd-row";
      const numLabel = String(idx + 1).padStart(2, "0");

      row.innerHTML = `
        <span class="rsd-row-num mono">#${numLabel}</span>
        <input type="text" inputmode="decimal" class="rsd-row-input mono" placeholder="Enter area..." />
        <span class="rsd-row-unit mono">mAU*s</span>
        <button type="button" class="rsd-row-del" aria-label="Remove injection ${numLabel}">×</button>
      `;

      const inputEl = row.querySelector(".rsd-row-input");
      inputEl.value = val;
      inputEl.addEventListener("input", (e) => {
        state.areas[idx] = e.target.value;
        updateOutputs();
        persistDraft();
      });

      row.querySelector(".rsd-row-del").addEventListener("click", () => {
        if (state.areas.length <= 1) {
          state.areas[0] = "";
        } else {
          state.areas.splice(idx, 1);
        }
        renderRsdRows();
        persistDraft();
      });

      container.appendChild(row);
    });

    updateOutputs();
  }

  function updateOutputs() {
    const { stats, minEntry, maxEntry } = computeRsd();
    const limit = state.rsdLimit;
    const limitStr = Number.isInteger(limit) ? String(limit) : String(limit);

    document.getElementById("rsd-limit-display").textContent = limitStr;

    const evalCard = document.getElementById("rsd-eval-card");
    const statusBadge = document.getElementById("rsd-status-badge");
    const bigValue = document.getElementById("rsd-big-value");
    const sdSub = document.getElementById("rsd-sd-sub");

    evalCard.classList.remove("pass", "fail");
    statusBadge.classList.remove("neutral", "pass", "fail");
    bigValue.classList.remove("pass", "fail");

    if (Number.isFinite(stats.rsd)) {
      const passed = stats.rsd <= limit;
      evalCard.classList.add(passed ? "pass" : "fail");
      statusBadge.classList.add(passed ? "pass" : "fail");
      bigValue.classList.add(passed ? "pass" : "fail");

      statusBadge.textContent = passed
        ? `• PASSED (≤ ${limitStr}%)`
        : `• OUT OF LIMIT (> ${limitStr}%)`;
      bigValue.textContent = `${stats.rsd.toFixed(3)} % RSD`;
      sdSub.textContent = `SD: ${stats.sd.toFixed(3)}`;
    } else {
      statusBadge.classList.add("neutral");
      statusBadge.textContent = "• INSUFFICIENT DATA";
      bigValue.textContent = "— % RSD";
      sdSub.textContent = "SD: —";
    }

    document.getElementById("rsd-mean-val").textContent = formatAreaNumber(stats.mean);
    document.getElementById("rsd-n-sub").textContent =
      `n = ${stats.n} injection${stats.n === 1 ? "" : "s"}`;

    if (minEntry) {
      document.getElementById("rsd-min-idx").textContent = `#${String(minEntry.index).padStart(2, "0")}`;
      document.getElementById("rsd-min-val").textContent = formatAreaNumber(minEntry.value);
    } else {
      document.getElementById("rsd-min-idx").textContent = "—";
      document.getElementById("rsd-min-val").textContent = "—";
    }

    if (maxEntry) {
      document.getElementById("rsd-max-idx").textContent = `#${String(maxEntry.index).padStart(2, "0")}`;
      document.getElementById("rsd-max-val").textContent = formatAreaNumber(maxEntry.value);
    } else {
      document.getElementById("rsd-max-idx").textContent = "—";
      document.getElementById("rsd-max-val").textContent = "—";
    }
  }

  function buildReport() {
    const { validEntries, stats, minEntry, maxEntry } = computeRsd();
    const limitStr = Number.isInteger(state.rsdLimit) ? String(state.rsdLimit) : String(state.rsdLimit);
    const status = !Number.isFinite(stats.rsd)
      ? "INSUFFICIENT DATA"
      : stats.rsd <= state.rsdLimit
        ? `PASSED (<= ${limitStr}%)`
        : `OUT OF LIMIT (> ${limitStr}%)`;

    const lines = [
      "BN RSD — Statistical Evaluation",
      `Status: ${status}`,
      `% RSD: ${Number.isFinite(stats.rsd) ? `${stats.rsd.toFixed(3)} %` : "—"}`,
      `Mean Area: ${formatAreaNumber(stats.mean)} (n=${stats.n})`,
      Number.isFinite(stats.sd) ? `SD: ${stats.sd.toFixed(3)}` : null,
      minEntry ? `Min Area: ${formatAreaNumber(minEntry.value)} (#${String(minEntry.index).padStart(2, "0")})` : null,
      maxEntry ? `Max Area: ${formatAreaNumber(maxEntry.value)} (#${String(maxEntry.index).padStart(2, "0")})` : null,
      "",
      "Peak Areas (mAU*s):"
    ].filter((x) => x !== null);

    validEntries.forEach((e) => {
      lines.push(`  #${String(e.index).padStart(2, "0")}: ${e.value}`);
    });
    lines.push("", "created by M Nabil");
    return lines.join("\n");
  }

  function copyFallback(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      showToast("Report copied to clipboard");
    } catch (_) {
      showToast("Could not copy report");
    }
    document.body.removeChild(ta);
  }

  function bindEvents() {
    document.getElementById("rsd-count-minus").addEventListener("click", () => {
      if (state.areas.length > 1) {
        state.areas.pop();
        renderRsdRows();
        persistDraft();
      }
    });

    document.getElementById("rsd-count-plus").addEventListener("click", () => {
      if (state.areas.length < 50) {
        state.areas.push("");
        renderRsdRows();
        persistDraft();
      }
    });

    document.getElementById("btn-add-injection").addEventListener("click", () => {
      if (state.areas.length < 50) {
        state.areas.push("");
        renderRsdRows();
        persistDraft();
      }
    });

    document.getElementById("btn-clear-rsd").addEventListener("click", () => {
      state.areas = ["", "", ""];
      renderRsdRows();
      persistDraft();
      showToast("Injections cleared");
    });

    document.getElementById("btn-share-rsd").addEventListener("click", () => {
      const text = buildReport();
      if (navigator.share) {
        navigator.share({ title: "BN RSD Report", text }).catch(() => {});
      } else if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text)
          .then(() => showToast("Report copied to clipboard"))
          .catch(() => copyFallback(text));
      } else {
        copyFallback(text);
      }
    });

    // Paste Column Modal
    const pasteModal = document.getElementById("modal-paste");
    const pasteTextarea = document.getElementById("paste-textarea");
    const closePaste = () => pasteModal.classList.add("hidden");

    document.getElementById("btn-paste-column").addEventListener("click", () => {
      pasteTextarea.value = "";
      pasteModal.classList.remove("hidden");
      setTimeout(() => pasteTextarea.focus(), 80);
    });
    document.getElementById("btn-close-paste").addEventListener("click", closePaste);
    document.getElementById("btn-cancel-paste").addEventListener("click", closePaste);

    document.getElementById("btn-apply-paste").addEventListener("click", () => {
      const raw = pasteTextarea.value.trim();
      let tokens;
      if (/[\r\n\t]/.test(raw)) {
        tokens = raw.split(/[\r\n\t;]+/).flatMap((line) => line.trim().split(/\s+/)).filter(Boolean);
      } else if (/,\s+/.test(raw) || (raw.includes(",") && !/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(raw))) {
        tokens = raw.split(/[\s,;]+/).filter(Boolean);
      } else {
        tokens = raw.split(/[\s;]+/).filter(Boolean);
      }
      const parsed = tokens
        .map((t) => parseNum(t))
        .filter(Number.isFinite)
        .map((n) => String(n));
      if (parsed.length === 0) {
        showToast("No valid numbers found");
        return;
      }
      state.areas = parsed.slice(0, 50);
      renderRsdRows();
      persistDraft();
      closePaste();
      showToast(`Applied ${state.areas.length} injections`);
    });

    // Edit Limit Modal
    const limitModal = document.getElementById("modal-limit");
    const limitInput = document.getElementById("limit-input");
    const closeLimit = () => limitModal.classList.add("hidden");

    document.getElementById("btn-edit-limit").addEventListener("click", () => {
      limitInput.value = String(state.rsdLimit);
      document.querySelectorAll(".preset-chip").forEach((chip) => {
        chip.classList.toggle("active", Number(chip.dataset.limit) === state.rsdLimit);
      });
      limitModal.classList.remove("hidden");
    });

    document.querySelectorAll(".preset-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        limitInput.value = chip.dataset.limit;
        document.querySelectorAll(".preset-chip").forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
      });
    });

    document.getElementById("btn-close-limit").addEventListener("click", closeLimit);
    document.getElementById("btn-cancel-limit").addEventListener("click", closeLimit);

    document.getElementById("btn-apply-limit").addEventListener("click", () => {
      const val = parseNum(limitInput.value);
      if (!Number.isFinite(val) || val <= 0 || val > 100) {
        showToast("Enter a valid limit (0.01 – 100)");
        return;
      }
      state.rsdLimit = val;
      persistSettings();
      updateOutputs();
      closeLimit();
      showToast(`RSD limit set to ≤ ${val}%`);
    });

    [pasteModal, limitModal].forEach((overlay) => {
      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) overlay.classList.add("hidden");
      });
    });

    // Escape key closes modals on desktop
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        pasteModal.classList.add("hidden");
        limitModal.classList.add("hidden");
      }
    });
  }

  // ==================== PWA INSTALL & OFFLINE SERVICE WORKER ====================
  let deferredInstallPrompt = null;
  const installBtn = document.getElementById("btn-install-pwa");

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (installBtn) installBtn.classList.remove("hidden");
  });

  if (installBtn) {
    installBtn.addEventListener("click", async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      try {
        await deferredInstallPrompt.userChoice;
      } catch (_) {}
      deferredInstallPrompt = null;
      installBtn.classList.add("hidden");
    });
  }

  window.addEventListener("appinstalled", () => {
    if (installBtn) installBtn.classList.add("hidden");
    showToast("BN RSD installed for offline use");
  });

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }

  renderRsdRows();
  bindEvents();
})();
