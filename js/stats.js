/**
 * منطق لوحة الإحصائيات الخاصة بالمشرف (stats.html)
 * ---------------------------------------------------------
 * - يقرأ عدد التحميلات الحقيقي لكل برنامج منذ بداية النشر مباشرة من GitHub Releases API
 * - يقرأ إجمالي زيارات الصفحة ومشاهدات كل برنامج من عدّاد الزيارات المباشر
 */
(function () {
  "use strict";

  const REPO_RELEASES_API = "https://api.github.com/repos/abuhamad2129/school-programs/releases";
  const COUNTER_API_BASE = "https://countapi.mileshilliard.com/api/v1";
  const COUNTER_PREFIX = "abuhamad2129-sp-";
  const programs = Array.isArray(window.SCHOOL_PROGRAMS) ? window.SCHOOL_PROGRAMS : [];

  const lastUpdatedLabel = document.getElementById("last-updated-label");
  const kpiTotalDownloads = document.getElementById("kpi-total-downloads");
  const kpiTotalVisits = document.getElementById("kpi-total-visits");
  const kpiTopProgram = document.getElementById("kpi-top-program");
  const kpiTopProgramCount = document.getElementById("kpi-top-program-count");
  const kpiTotalViews = document.getElementById("kpi-total-views");
  const tableBody = document.getElementById("stats-table-body");
  const programsCountLabel = document.getElementById("stats-programs-count");
  const refreshBtn = document.getElementById("refresh-stats-btn");
  const printBtn = document.getElementById("print-stats-btn");
  const sortButtons = document.querySelectorAll("[data-sort]");

  if (programsCountLabel) {
    programsCountLabel.textContent = `${programs.length} برنامجاً`;
  }

  const state = {
    sortBy: "downloads",
    rows: [],
    siteVisits: 0
  };

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  async function readCounterValue(key) {
    try {
      const fullKey = `${COUNTER_PREFIX}${key}`;
      const resp = await fetch(
        `${COUNTER_API_BASE}/get/${encodeURIComponent(fullKey)}`,
        { method: "GET", mode: "cors", cache: "no-store" }
      );
      if (resp.status === 404) {
        return { ok: true, value: 0 };
      }
      if (!resp.ok) {
        return { ok: false, value: 0 };
      }
      const data = await resp.json();
      const val = Number(data && data.value !== undefined ? data.value : 0);
      return { ok: true, value: Number.isFinite(val) ? val : 0 };
    } catch (_err) {
      return { ok: false, value: 0 };
    }
  }

  async function readCountersInBatches(keys, batchSize) {
    const results = [];
    for (let i = 0; i < keys.length; i += batchSize) {
      const slice = keys.slice(i, i + batchSize);
      const batch = await Promise.all(slice.map((k) => readCounterValue(k)));
      results.push(...batch);
    }
    return results;
  }

  async function fetchGitHubDownloadsMap() {
    const map = {};
    const resp = await fetch(REPO_RELEASES_API, {
      method: "GET",
      mode: "cors",
      cache: "no-store"
    });
    if (!resp.ok) throw new Error(`GitHub HTTP ${resp.status}`);
    const releases = await resp.json();
    if (!Array.isArray(releases)) return map;

    for (const rel of releases) {
      if (!Array.isArray(rel.assets)) continue;
      for (const asset of rel.assets) {
        const cleanId = String(asset.name || "").replace(/(\.7z|\.zip)+$/i, "");
        map[cleanId] = (map[cleanId] || 0) + Number(asset.download_count || 0);
      }
    }
    return map;
  }

  function renderTable() {
    const sorted = [...state.rows];
    if (state.sortBy === "downloads") {
      sorted.sort((a, b) => b.downloads - a.downloads || b.views - a.views || a.number - b.number);
    } else if (state.sortBy === "views") {
      sorted.sort((a, b) => b.views - a.views || b.downloads - a.downloads || a.number - b.number);
    } else {
      sorted.sort((a, b) => a.number - b.number);
    }

    const maxDl = Math.max(1, ...sorted.map((r) => r.downloads));

    tableBody.innerHTML = sorted
      .map((row, idx) => {
        const pct = Math.round((row.downloads / maxDl) * 100);
        const isTop = state.sortBy === "downloads" && idx < 3 && row.downloads > 0;
        return `
          <tr>
            <td><span class="rank-badge ${isTop ? "top" : ""}">${idx + 1}</span></td>
            <td>
              <strong>${escapeHtml(row.title)}</strong>
            </td>
            <td>${escapeHtml(row.price || "—")}</td>
            <td><span class="views-pill">${row.views.toLocaleString("en-US")}</span></td>
            <td>
              <div class="dl-bar-wrap">
                <span class="count-strong">${row.downloads.toLocaleString("en-US")}</span>
                <div class="dl-bar-track" aria-hidden="true">
                  <div class="dl-bar-fill" style="width:${pct}%"></div>
                </div>
              </div>
            </td>
          </tr>`;
      })
      .join("");
  }

  function renderKpis() {
    const totalDownloads = state.rows.reduce((sum, r) => sum + r.downloads, 0);
    const totalViews = state.rows.reduce((sum, r) => sum + r.views, 0);
    const top = [...state.rows].sort((a, b) => b.downloads - a.downloads)[0];

    kpiTotalDownloads.textContent = totalDownloads.toLocaleString("en-US");
    kpiTotalVisits.textContent = state.siteVisits.toLocaleString("en-US");
    kpiTotalViews.textContent = totalViews.toLocaleString("en-US");

    if (top && top.downloads > 0) {
      kpiTopProgram.textContent = top.title;
      kpiTopProgramCount.textContent = `${top.downloads.toLocaleString("en-US")} عملية تحميل حتى الآن`;
    } else {
      kpiTopProgram.textContent = "—";
      kpiTopProgramCount.textContent = "لا توجد تحميلات مسجّلة بعد";
    }
  }

  async function loadAllStats() {
    if (refreshBtn) {
      refreshBtn.disabled = true;
      refreshBtn.textContent = "جارٍ التحديث...";
    }

    try {
      const counterKeys = ["site-visits", ...programs.map((p) => `view-${p.id}`)];
      const [downloadsMap, counterResults] = await Promise.all([
        fetchGitHubDownloadsMap().catch(() => ({})),
        readCountersInBatches(counterKeys, 5)
      ]);

      const siteVisitsRes = counterResults[0] || { ok: false, value: 0 };
      const viewsResList = counterResults.slice(1);
      const anyCounterFailed = counterResults.some((r) => !r.ok);

      state.siteVisits = siteVisitsRes.value;
      state.rows = programs.map((p, idx) => ({
        id: p.id,
        number: p.number || idx + 1,
        title: p.title,
        price: p.price || "",
        downloads: Number(downloadsMap[p.id] || 0),
        views: Number((viewsResList[idx] && viewsResList[idx].value) || 0)
      }));

      renderKpis();
      renderTable();

      const now = new Date();
      const timeStamp = `${now.toLocaleDateString("ar-SA")} — ${now.toLocaleTimeString("ar-SA")}`;
      lastUpdatedLabel.textContent = anyCounterFailed
        ? `آخر تحديث: ${timeStamp} (تعذّر قراءة بعض عدّادات الزيارات مؤقتاً — أعد التحديث بعد لحظات)`
        : `آخر تحديث: ${timeStamp}`;
    } catch (err) {
      console.error(err);
      lastUpdatedLabel.textContent = "تعذر الاتصال مؤقتاً بخادم الإحصائيات — أعد المحاولة بعد قليل.";
    } finally {
      if (refreshBtn) {
        refreshBtn.disabled = false;
        refreshBtn.textContent = "تحديث الإحصائيات الآن";
      }
    }
  }

  sortButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.sortBy = btn.dataset.sort || "downloads";
      sortButtons.forEach((b) => b.classList.toggle("is-active", b === btn));
      renderTable();
    });
  });

  if (refreshBtn) refreshBtn.addEventListener("click", loadAllStats);
  if (printBtn) printBtn.addEventListener("click", () => window.print());

  loadAllStats();
})();
