/**
 * منطق بوابة «البرامج المدرسية» (index.html)
 * ---------------------------------------------------------
 * - يعرض قائمة جميع البرامج على اليمين فقط (دون شريط الفئات)
 * - عند الضغط على أي برنامج في القائمة اليمنى يعرض صفحته الخاصة فوراً:
 *   الصور (معرض + تنقل + تكبير)، التعريف، أبرز المميزات، تعليمات التشغيل،
 *   وزر تحميل المجلد المضغوط (.zip).
 */
(function () {
  "use strict";

  const config = window.SCHOOL_PROGRAMS_CONFIG || {};
  const programs = Array.isArray(window.SCHOOL_PROGRAMS) ? window.SCHOOL_PROGRAMS : [];

  const headerTitle = document.getElementById("header-title");
  const footerText = document.getElementById("footer-text");
  const countPill = document.getElementById("programs-count-pill");
  const sidebar = document.getElementById("programs-sidebar");
  const sidebarBackdrop = document.getElementById("sidebar-backdrop");
  const mobileMenuBtn = document.getElementById("mobile-menu-btn");
  const closeSidebarBtn = document.getElementById("close-sidebar-btn");
  const searchInput = document.getElementById("program-search");
  const sidebarList = document.getElementById("sidebar-programs-list");
  const detailRoot = document.getElementById("program-detail-root");
  const programPager = document.getElementById("program-pager");

  const lightbox = document.getElementById("lightbox");
  const lightboxFigure = lightbox ? lightbox.querySelector(".lightbox-figure") : null;
  const lightboxZoomToggle = document.getElementById("lightbox-zoom-toggle");
  const lightboxImage = document.getElementById("lightbox-image");
  const lightboxCaption = document.getElementById("lightbox-caption");
  const lightboxCounter = document.getElementById("lightbox-counter");
  const lightboxPrev = document.getElementById("lightbox-prev");
  const lightboxNext = document.getElementById("lightbox-next");

  const dlModal = document.getElementById("download-modal");
  const dlIconRing = document.getElementById("dl-icon-ring");
  const dlModalTitle = document.getElementById("dl-modal-title");
  const dlDesktopView = document.getElementById("dl-desktop-view");
  const dlMobileView = document.getElementById("dl-mobile-view");
  const dlStatusBox = document.getElementById("dl-status-box");
  const dlStatusText = document.getElementById("dl-status-text");
  const dlModalPrice = document.getElementById("dl-modal-price");
  const dlMobilePrice = document.getElementById("dl-mobile-price");
  const dlProgressBar = document.getElementById("dl-progress-bar");
  const dlDirectRetry = document.getElementById("dl-direct-retry");
  const dlDriveFallback = document.getElementById("dl-drive-fallback");
  const dlWhatsappDesktop = document.getElementById("dl-whatsapp-desktop");
  const dlWhatsappMobile = document.getElementById("dl-whatsapp-mobile");
  const dlMobileWebAlt = document.getElementById("dl-mobile-web-alt");
  const dlMobileForceDownload = document.getElementById("dl-mobile-force-download");

  let dlReadyTimer = null;

  const HOME_ID = "home";
  const COUNTER_API_BASE = "https://countapi.mileshilliard.com/api/v1";
  const COUNTER_PREFIX = "abuhamad2129-sp-";
  const trackedInFlight = new Set();

  function isHttpProtocol() {
    return window.location.protocol === "http:" || window.location.protocol === "https:";
  }

  function hasDeviceTracked(storageKey) {
    try {
      if (window.localStorage && window.localStorage.getItem(storageKey)) return true;
    } catch (_err) {
      // تجاهل قيود التخزين الدائم
    }
    try {
      if (window.sessionStorage && window.sessionStorage.getItem(storageKey)) return true;
    } catch (_err) {
      // تجاهل قيود التخزين في التصفح الخاص
    }
    return false;
  }

  function markDeviceTracked(storageKey) {
    try {
      if (window.localStorage) window.localStorage.setItem(storageKey, "1");
    } catch (_err) {
      // تجاهل قيود التخزين الدائم
    }
    try {
      if (window.sessionStorage) window.sessionStorage.setItem(storageKey, "1");
    } catch (_err) {
      // تجاهل قيود التخزين في التصفح الخاص
    }
  }

  function trackCounterOnce(key) {
    if (!isHttpProtocol()) return;
    if (trackedInFlight.has(key)) return;
    const storageKey = `abuhamad_device_tracked_${key}`;
    if (hasDeviceTracked(storageKey)) return;
    trackedInFlight.add(key);
    const fullKey = `${COUNTER_PREFIX}${key}`;
    fetch(`${COUNTER_API_BASE}/hit/${encodeURIComponent(fullKey)}`, {
      method: "GET",
      mode: "cors",
      cache: "no-store"
    })
      .then((resp) => {
        if (!resp.ok) throw new Error(`Counter HTTP ${resp.status}`);
        markDeviceTracked(storageKey);
      })
      .catch(() => {
        trackedInFlight.delete(key);
      });
  }

  const state = {
    query: "",
    selectedId: HOME_ID,
    currentImageIndex: 0,
    lightboxImages: [],
    lightboxIndex: 0
  };

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatProgramCount(count) {
    if (count === 0) return "لا توجد برامج";
    if (count === 1) return "برنامج واحد";
    if (count === 2) return "برنامجان";
    if (count >= 3 && count <= 10) return `${count} برامج`;
    return `${count} برنامجاً`;
  }

  function isExternalUrl(url) {
    return /^https?:\/\//i.test(String(url || "").trim());
  }

  function extractGoogleDriveId(url) {
    const raw = String(url || "").trim();
    const patterns = [
      /drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i,
      /drive\.google\.com\/uc\?.*id=([a-zA-Z0-9_-]+)/i,
      /drive\.usercontent\.google\.com\/download\?.*id=([a-zA-Z0-9_-]+)/i,
      /drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/i
    ];
    for (const p of patterns) {
      const m = raw.match(p);
      if (m && m[1]) return m[1];
    }
    return null;
  }

  function resolveDirectDownloadUrl(url) {
    const driveId = extractGoogleDriveId(url);
    if (driveId) {
      return `https://drive.usercontent.google.com/download?id=${driveId}&export=download&confirm=t`;
    }
    return String(url || "#");
  }

  function resolveDrivePreviewUrl(url) {
    const driveId = extractGoogleDriveId(url);
    if (driveId) {
      return `https://drive.google.com/file/d/${driveId}/view`;
    }
    return String(url || "#");
  }

  function triggerDirectDownload(directUrl) {
    if (!directUrl || directUrl === "#") return;
    // استخدام تنقل تنزيل مباشر (Content-Disposition: attachment) بدلاً من iframe
    // لأن Chrome/Edge يحظران التنزيل داخل iframe خاصةً عند الفتح محلياً عبر file://
    const a = document.createElement("a");
    a.href = directUrl;
    a.rel = "noopener noreferrer";
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  function isMobileDevice() {
    const ua = navigator.userAgent || "";
    const mobileRegex = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i;
    const isCoarseSmall =
      window.matchMedia &&
      window.matchMedia("(max-width: 768px) and (pointer: coarse)").matches;
    return mobileRegex.test(ua) || Boolean(isCoarseSmall);
  }

  function buildWhatsAppShareUrl(program, directUrl) {
    const isHostedOnline = isHttpProtocol();
    const pageUrl = isHostedOnline ? window.location.href : "";
    const lines = [
      `📦 *${program.title}*`,
      program.price ? `💰 السعر: ${program.price} (اشتراك مرة واحدة مدى الحياة)` : "",
      `💻 يعمل على الكمبيوتر الشخصي (Windows)`,
      "",
      `⬇️ *للتحميل المباشر على الكمبيوتر اضغط هنا:*`,
      directUrl
    ];

    if (pageUrl) {
      lines.push("", `📄 *صفحة البرنامج والشرح والصور:*`, pageUrl);
    }

    lines.push("", "— مكتبة البرامج المدرسية (برمجة أبو حمد)");

    return `https://wa.me/?text=${encodeURIComponent(lines.filter((l, i, arr) => l !== "" || (i > 0 && arr[i - 1] !== "")).join("\n"))}`;
  }

  function openDownloadModal(program) {
    if (!dlModal || !program) return;
    const dl = program.download || {};
    const rawUrl = dl.url || "#";
    const directUrl = resolveDirectDownloadUrl(rawUrl);
    const fallbackSource = dl.fallbackUrl || rawUrl;
    const previewUrl = resolveDrivePreviewUrl(fallbackSource);
    const hasDriveFallback = Boolean(extractGoogleDriveId(fallbackSource));
    const waUrl = buildWhatsAppShareUrl(program, directUrl);
    const onMobile = isMobileDevice();

    if (dlReadyTimer) clearTimeout(dlReadyTimer);

    dlModalTitle.textContent = program.title || "تحميل البرنامج";
    dlIconRing.classList.remove("is-ready");

    if (dlWhatsappDesktop) dlWhatsappDesktop.href = waUrl;
    if (dlWhatsappMobile) dlWhatsappMobile.href = waUrl;
    if (dlDirectRetry) dlDirectRetry.href = directUrl;
    if (dlMobileForceDownload) dlMobileForceDownload.href = directUrl;
    if (dlDriveFallback) {
      dlDriveFallback.href = previewUrl;
      dlDriveFallback.hidden = !hasDriveFallback;
    }

    if (onMobile) {
      // وضع الجوال: تنبيه واضح أن البرنامج للكمبيوتر + زر إرسال عبر واتساب
      if (dlDesktopView) dlDesktopView.hidden = true;
      if (dlMobileView) dlMobileView.hidden = false;
      if (dlMobilePrice) {
        dlMobilePrice.textContent = program.price || "";
        dlMobilePrice.hidden = !program.price;
      }
      if (dlMobileWebAlt) {
        const hasMobileWeb = Boolean(program.mobileDownload && program.mobileDownload.url);
        dlMobileWebAlt.hidden = !hasMobileWeb;
        dlMobileWebAlt.style.display = hasMobileWeb ? "" : "none";
        if (hasMobileWeb) {
          dlMobileWebAlt.href = program.mobileDownload.url;
        } else {
          dlMobileWebAlt.removeAttribute("href");
        }
      }

      dlModal.hidden = false;
      document.body.style.overflow = "hidden";
      return;
    }

    // وضع الكمبيوتر: بدء التحميل المباشر الفوري
    if (dlDesktopView) dlDesktopView.hidden = false;
    if (dlMobileView) dlMobileView.hidden = true;
    if (dlModalPrice) {
      dlModalPrice.textContent = program.price || "";
      dlModalPrice.hidden = !program.price;
    }

    dlStatusBox.classList.remove("is-ready");
    dlProgressBar.classList.remove("is-done");
    dlStatusText.textContent = "جارٍ تجهيز الملف وبدء التحميل المباشر تلقائياً...";

    dlModal.hidden = false;
    document.body.style.overflow = "hidden";

    triggerDirectDownload(directUrl);

    dlReadyTimer = setTimeout(() => {
      dlIconRing.classList.add("is-ready");
      dlStatusBox.classList.add("is-ready");
      dlProgressBar.classList.add("is-done");
      dlStatusText.textContent = "بدأ التحميل المباشر الآن — تفقد نافذة الحفظ أو شريط التنزيلات.";
    }, 1100);
  }

  function closeDownloadModal() {
    if (!dlModal) return;
    if (dlReadyTimer) clearTimeout(dlReadyTimer);
    dlModal.hidden = true;
    if (lightbox.hidden && !sidebar.classList.contains("is-open")) {
      document.body.style.overflow = "";
    }
  }

  function formatFeatureHtml(featureText) {
    const raw = String(featureText || "");
    const colonIdx = raw.indexOf(":");
    if (colonIdx > 0 && colonIdx < 80) {
      const heading = raw.slice(0, colonIdx).trim();
      const desc = raw.slice(colonIdx + 1).trim();
      if (heading && desc) {
        return `<div class="feature-text"><strong class="feature-title">${escapeHtml(heading)}:</strong> <span>${escapeHtml(desc)}</span></div>`;
      }
    }
    return `<span>${escapeHtml(raw)}</span>`;
  }

  function getSelectedProgram() {
    if (state.selectedId === HOME_ID) return null;
    return programs.find((p) => p.id === state.selectedId) || null;
  }

  function applyConfig() {
    if (config.siteTitle && headerTitle) {
      headerTitle.textContent = config.siteTitle;
    }
    if (config.footerText && footerText) {
      footerText.textContent = config.footerText;
    }
    if (countPill) {
      countPill.textContent = formatProgramCount(programs.length);
    }
  }

  // القائمة اليمنى: تبويب الرئيسية ثم جميع البرامج
  function renderSidebar() {
    const q = state.query.trim().toLowerCase();
    const isHomeActive = state.selectedId === HOME_ID;

    const homeButtonHtml = `
      <button
        type="button"
        class="sidebar-item sidebar-home-item ${isHomeActive ? "is-active" : ""}"
        data-select-program="${HOME_ID}"
        aria-current="${isHomeActive ? "page" : "false"}"
      >
        <span class="sidebar-num sidebar-home-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
            <path d="M3 10.5 12 3l9 7.5" />
            <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
          </svg>
        </span>
        <span class="sidebar-item-title">الرئيسية</span>
        <svg class="sidebar-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
          <path d="m15 18-6-6 6-6" />
        </svg>
      </button>
      <div class="sidebar-divider" aria-hidden="true"></div>
    `;

    const filtered = q
      ? programs.filter((p) =>
          [p.title, p.summary, ...(Array.isArray(p.features) ? p.features : [])]
            .join(" ")
            .toLowerCase()
            .includes(q)
        )
      : programs;

    if (filtered.length === 0) {
      sidebarList.innerHTML =
        homeButtonHtml + '<div class="sidebar-empty">لا توجد برامج مطابقة للبحث.</div>';
      return;
    }

    const itemsHtml = filtered
      .map((program) => {
        const num = String(program.number || programs.indexOf(program) + 1).padStart(2, "0");
        const isActive = program.id === state.selectedId;
        return `
          <button
            type="button"
            class="sidebar-item ${isActive ? "is-active" : ""}"
            data-select-program="${escapeHtml(program.id)}"
            aria-current="${isActive ? "page" : "false"}"
          >
            <span class="sidebar-num">${escapeHtml(num)}</span>
            <span class="sidebar-item-title">${escapeHtml(program.title)}</span>
            ${program.isNew ? `<span class="sidebar-new-badge">جديد</span>` : ""}
            <svg class="sidebar-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>`;
      })
      .join("");

    sidebarList.innerHTML = homeButtonHtml + itemsHtml;
  }

  // واجهة تبويب «الرئيسية»
  function renderHomeView() {
    document.title = `${config.siteTitle || "البرامج المدرسية"} — الرئيسية`;
    programPager.hidden = true;

    const newPrograms = programs.filter((p) => p.isNew);
    const newProgramsBannerHtml =
      newPrograms.length > 0
        ? `<!-- تنويه البرامج الجديدة المضافة حديثاً -->
        <section class="home-new-banner" aria-label="برامج جديدة تمت إضافتها حديثاً">
          <div class="home-new-head">
            <span class="home-new-pill">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
                <path d="M12 3l2.4 5.6L20 11l-5.6 2.4L12 19l-2.4-5.6L4 11l5.6-2.4L12 3Z" />
              </svg>
              جديد المكتبة
            </span>
            <h2>تمّت إضافة برامج جديدة ومطوّرة إلى المكتبة!</h2>
          </div>
          <p class="home-new-desc">
            نُحدّث المكتبة باستمرار بإصدارات وبرامج مدرسية مبتكرة؛ استعرض أحدث البرامج المضافة حديثاً مباشرةً من هنا:
          </p>
          <div class="home-new-links">
            ${newPrograms
              .map(
                (np) => `
              <button type="button" class="home-new-chip" data-select-program="${escapeHtml(np.id)}">
                <span class="home-new-chip-tag">جديد</span>
                <strong>${escapeHtml(np.title)}</strong>
                <span class="home-new-chip-arrow">←</span>
              </button>`
              )
              .join("")}
          </div>
        </section>`
        : "";

    const quickCatalogHtml = programs
      .map((p) => {
        const num = String(p.number || programs.indexOf(p) + 1).padStart(2, "0");
        const hasMobile = Boolean(p.mobileDownload && p.mobileDownload.url);
        return `
          <button type="button" class="home-program-tile" data-select-program="${escapeHtml(p.id)}">
            <div class="home-tile-top">
              <span class="home-tile-num">${escapeHtml(num)}</span>
              <div class="home-tile-badges">
                ${p.isNew ? `<span class="home-tile-new">جديد</span>` : ""}
                ${hasMobile ? `<span class="home-tile-mobile">نسخة جوال</span>` : ""}
                ${p.price ? `<span class="home-tile-price">${escapeHtml(p.price)}</span>` : ""}
              </div>
            </div>
            <strong>${escapeHtml(p.title)}</strong>
            <span class="home-tile-link">استعراض الصور والتحميل ←</span>
          </button>`;
      })
      .join("");

    detailRoot.innerHTML = `
      <div class="home-view">
        <!-- الواجهة الترحيبية الدعائية -->
        <section class="home-hero">
          <div class="home-hero-badge">برمجة أبو حمد • حلول رقمية للميدان التربوي</div>
          <h1>برامج مدرسية ذكية لتوثيق أعمالك وتسهيل إجراءات عملك اليومي</h1>
          <p>
            مجموعة متكاملة من البرامج الإدارية والتعليمية المصمّمة بعناية لخدمة إدارة المدرسة والوكلاء والموجّهين الطلابيين والمعلمين والإداريين؛ تختصر عليك الوقت والجهد، وتنظّم سجلاتك وتقاريرك الرسمية بلمسة احترافية، وبأسعار رمزية بنظام <strong>اشتراك مرة واحدة مدى الحياة</strong>.
          </p>
          <div class="home-hero-stats">
            <span class="home-stat-chip">
              <strong>${programs.length}</strong> برنامجاً مدرسياً متكاملاً
            </span>
            <span class="home-stat-chip">
              <strong>تجربة مجانية</strong> قبل الاشتراك
            </span>
            <span class="home-stat-chip">
              <strong>اشتراك مرة واحدة</strong> مدى الحياة
            </span>
            <span class="home-stat-chip">
              <strong>تحديثات مجانية</strong> عند توفرها
            </span>
          </div>
        </section>

        ${newProgramsBannerHtml}

        <!-- شريط التجربة قبل الاشتراك المميّز -->
        <section class="home-trial-banner" aria-label="إمكانية تجربة جميع البرامج قبل الاشتراك">
          <div class="home-trial-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
          </div>
          <div class="home-trial-content">
            <div class="home-trial-head">
              <span class="home-trial-tag">تجربة قبل الاشتراك</span>
              <h2>جرّب أي برنامج بنفسك قبل الاشتراك!</h2>
            </div>
            <p>
              جميع البرامج متاحة للتجربة على جهازك قبل الاشتراك؛ حمّل البرنامج، استعرض واجهاته، وجرّب مميزاته بنفسك لتطمئن تماماً إلى جودته وملاءمته لعملك المدرسي بكل ثقة ووضوح.
            </p>
          </div>
        </section>

        <!-- بطاقات المزايا والسياسات -->
        <section class="home-highlights-grid" aria-label="مميزات البرامج وسياسة الاستخدام">
          <article class="home-highlight-card">
            <div class="home-card-icon icon-gold" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82Z" />
                <circle cx="7" cy="7" r="1.5" fill="currentColor" stroke="none" />
              </svg>
            </div>
            <h2>أسعار رمزية واشتراك مرة واحدة مدى الحياة</h2>
            <p>
              تُقدَّم جميع البرامج بأسعار رمزية ميسّرة تناسب الجميع، بنظام <strong>اشتراك مرة واحدة مدى الحياة</strong> دون أي اشتراكات شهرية أو سنوية متجددة.
            </p>
          </article>

          <article class="home-highlight-card">
            <div class="home-card-icon icon-teal" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
                <polyline points="14 2 14 8 20 8" />
                <path d="m9 15 2 2 4-4" />
              </svg>
            </div>
            <h2>توثيق احترافي وتسهيل إجراءات العمل</h2>
            <p>
              صُمّمت البرامج لتعين المستخدم على توثيق أعماله بدقة، وتنظيم السجلات والأرشفة، وإصدار النماذج والتقارير الرسمية الجاهزة للطباعة، بما يسهّل الإجراءات اليومية ويرفع جودة الإنجاز.
            </p>
          </article>

          <article class="home-highlight-card">
            <div class="home-card-icon icon-blue" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                <path d="M3 3v5h5" />
                <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                <path d="M16 16h5v5" />
              </svg>
            </div>
            <h2>سياسة التحديثات المجانية</h2>
            <p>
              المطوّر غير مُلزَم بتحديث البرامج أو الالتزام بإصدارات دورية؛ وفي حال جرى تحديث أي برنامج أو تطويره مستقبلاً — حسب الاستطاعة — فإن التحديثات تصل للمستخدم <strong>مجاناً بالكامل</strong> دون دفع أي رسوم إضافية.
            </p>
          </article>

          <article class="home-highlight-card">
            <div class="home-card-icon icon-slate" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
            </div>
            <h2>حقوق الملكية الفكرية محفوظة</h2>
            <p>
              جميع البرامج والتصاميم والأفكار البرمجية مملوكة وحقوقها محفوظة بالكامل للمطوّر (<strong>أبو حمد</strong>)، ويُخصَّص استخدامها للمستفيد فقط، ولا يُسمح بإعادة بيعها أو نسبتها لغير مبرمجها.
            </p>
          </article>
        </section>

        <!-- دليل سريع للبرامج والأسعار -->
        <section class="home-catalog-card" aria-label="دليل البرامج والأسعار">
          <div class="home-catalog-head">
            <div>
              <h2>دليل البرامج المدرسية والأسعار</h2>
              <p>اختر أي برنامج من البطاقات أدناه أو من القائمة اليمنى لاستعراض صوره وشرحه وتحميله مباشرة.</p>
            </div>
          </div>
          <div class="home-programs-grid">
            ${quickCatalogHtml}
          </div>
        </section>
      </div>
    `;
  }

  // عرض صفحة البرنامج المختار أو الرئيسية على اليسار
  function renderProgramDetail() {
    if (state.selectedId === HOME_ID) {
      renderHomeView();
      return;
    }

    const program = getSelectedProgram();
    if (!program) {
      state.selectedId = HOME_ID;
      renderHomeView();
      return;
    }

    state.selectedId = program.id;
    state.currentImageIndex = 0;
    trackCounterOnce(`view-${program.id}`);

    document.title = `${program.title} — ${config.siteTitle || "البرامج المدرسية"}`;

    const images = Array.isArray(program.images) && program.images.length > 0 ? program.images : [];
    const firstImage = images[0] || { src: "", caption: program.title };
    const features = Array.isArray(program.features) ? program.features : [];
    const instructions = Array.isArray(program.instructions) ? program.instructions : [];
    const download = program.download || {};
    const downloadUrl = download.url || "#";
    const downloadFileName = download.fileName || `${program.id || "program"}.zip`;
    const downloadSize = download.fileSize || "مجلد مضغوط (.zip)";
    const downloadFormat = (download.format || "ZIP").toUpperCase();
    const downloadAttrs = isExternalUrl(downloadUrl)
      ? 'target="_blank" rel="noopener noreferrer"'
      : `download="${escapeHtml(downloadFileName)}"`;

    const programIndex = programs.findIndex((p) => p.id === program.id);
    const numLabel = `برنامج ${program.number || programIndex + 1} من ${programs.length}`;

    const thumbsHtml =
      images.length > 1
        ? `<div class="gallery-thumbs" role="list" aria-label="صور ${escapeHtml(program.title)}">
            ${images
              .map(
                (img, idx) => `
              <button
                type="button"
                class="gallery-thumb ${idx === 0 ? "is-active" : ""}"
                data-action="select-image"
                data-image-index="${idx}"
                aria-label="عرض الصورة ${idx + 1}"
              >
                <img src="${escapeHtml(img.src)}" alt="${escapeHtml(img.caption || program.title)}" loading="lazy" />
              </button>`
              )
              .join("")}
          </div>`
        : "";

    const mobileDownload =
      program.mobileDownload && program.mobileDownload.url ? program.mobileDownload : null;
    const mobileAttrs = mobileDownload
      ? isExternalUrl(mobileDownload.url)
        ? 'target="_blank" rel="noopener noreferrer"'
        : `download="${escapeHtml(mobileDownload.fileName || "mobile-version")}"`
      : "";

    const priceBadgeHtml = program.price
      ? `<div class="program-price-row">
          <span class="price-pill">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82Z" />
              <circle cx="7" cy="7" r="1.5" fill="currentColor" stroke="none" />
            </svg>
            <span class="price-label">سعر البرنامج:</span>
            <strong class="price-value">${escapeHtml(program.price)}</strong>
          </span>
          <span class="trial-avail-pill">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" aria-hidden="true">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
            متاح للتجربة قبل الاشتراك
          </span>
          ${
            mobileDownload
              ? `<span class="mobile-avail-pill">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <rect x="6" y="2" width="12" height="20" rx="2.5" />
                    <path d="M11 18h2" />
                  </svg>
                  تتوفر نسخة للجوال
                </span>`
              : ""
          }
        </div>`
      : "";

    const passwordNoticeHtml = `
      <div class="program-password-box" role="note" aria-label="الرقم السري للبرنامج">
        <span class="password-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
            <rect x="3" y="11" width="18" height="11" rx="2.5" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
        </span>
        <div class="password-text">
          <span>الرقم السري للبرنامج:</span>
          <strong class="password-code" dir="ltr">2129</strong>
          <small>— ويمكنك تغييره من الإعدادات</small>
        </div>
      </div>`;

    const supportWaText = `السلام عليكم، أرغب بمعرفة المزيد عن ${program.title} وآلية عمله وطريقة إعداده.`;
    const supportWaUrl = `https://wa.me/966538783381?text=${encodeURIComponent(supportWaText)}`;
    const supportNoteHtml = `
      <div class="program-support-note" role="note" aria-label="الاستفسار ومعرفة المزيد عن البرنامج">
        <div class="support-note-main">
          <span class="support-note-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5Z" />
            </svg>
          </span>
          <div class="support-note-body">
            <strong>لمعرفة المزيد عن البرنامج، آلية عمله، وطريقة إعداده:</strong>
            <p>تواصل معنا مباشرةً عبر واتساب لشرح آلية العمل وتوضيح خطوات الإعداد والإجابة عن جميع استفساراتك.</p>
          </div>
        </div>
        <a
          class="support-note-wa-btn"
          href="${escapeHtml(supportWaUrl)}"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="التواصل عبر واتساب على الرقم 0538783381"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" aria-hidden="true">
            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5Z" />
          </svg>
          <span>واتساب:</span>
          <b dir="ltr">0538783381</b>
        </a>
      </div>`;

    const mobileDownloadHtml = mobileDownload
      ? `<div class="mobile-download-divider"></div>
        <div class="download-info">
          <div class="download-file-meta">
            <span class="zip-icon mobile-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="6" y="2" width="12" height="20" rx="2.5" />
                <path d="M11 18h2" />
              </svg>
            </span>
            <div class="download-file-text">
              <strong>${escapeHtml(mobileDownload.fileName || "نسخة الجوال")}</strong>
              <span>${escapeHtml(mobileDownload.note || "نسخة مخصصة للعمل على الجوال")}</span>
            </div>
          </div>
          ${
            mobileDownload.format
              ? `<span class="zip-tag mobile-tag">${escapeHtml(mobileDownload.format)}</span>`
              : ""
          }
        </div>
        <a class="btn-download btn-download-mobile" href="${escapeHtml(mobileDownload.url)}" ${mobileAttrs}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" aria-hidden="true">
            <rect x="6" y="2" width="12" height="20" rx="2.5" />
            <path d="M11 18h2" />
          </svg>
          ${escapeHtml(mobileDownload.label || "نسخة الجوال")}
        </a>`
      : "";

    detailRoot.innerHTML = `
      <article class="program-card">
        <div class="program-card-top">
          <!-- العنوان والشرح وصندوق التحميل -->
          <div class="program-header-grid">
            <div class="program-overview">
              <div class="program-badges">
                <span class="badge badge-number">${escapeHtml(numLabel)}</span>
                ${
                  program.version
                    ? `<span class="badge badge-version">${escapeHtml(program.version)}</span>`
                    : ""
                }
              </div>

              <h1 class="program-title">${escapeHtml(program.title)}</h1>
              <p class="program-summary">${escapeHtml(program.summary)}</p>

              ${priceBadgeHtml}
              ${passwordNoticeHtml}
            </div>

            <div class="download-box">
              <div class="download-info">
                <div class="download-file-meta">
                  <span class="zip-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                  </span>
                  <div class="download-file-text">
                    <strong>${escapeHtml(downloadFileName)}</strong>
                    <span>${escapeHtml(downloadSize)}</span>
                  </div>
                </div>
                <span class="zip-tag">.${escapeHtml(downloadFormat)}</span>
              </div>

              <a
                class="btn-download"
                href="${escapeHtml(resolveDirectDownloadUrl(downloadUrl))}"
                data-action="start-download"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                ${mobileDownload ? `تحميل نسخة الكمبيوتر (.${escapeHtml(downloadFormat.toLowerCase())})` : `تحميل المجلد المضغوط (.${escapeHtml(downloadFormat.toLowerCase())})`}
              </a>
              ${mobileDownloadHtml}
            </div>
          </div>

          ${supportNoteHtml}

          <!-- معرض صور البرنامج بعرض كامل لوضوح أدق -->
          <div class="program-gallery">
            <div class="gallery-stage">
              <button
                type="button"
                class="gallery-main-btn"
                data-action="open-lightbox"
                aria-label="تكبير صورة البرنامج"
              >
                <img
                  class="gallery-main-img"
                  src="${escapeHtml(firstImage.src)}"
                  alt="${escapeHtml(firstImage.caption || program.title)}"
                />
              </button>

              ${
                images.length > 1
                  ? `<button type="button" class="gallery-nav-btn gallery-nav-prev" data-action="prev-image" aria-label="الصورة السابقة">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                        <path d="m9 18 6-6-6-6" />
                      </svg>
                    </button>
                    <button type="button" class="gallery-nav-btn gallery-nav-next" data-action="next-image" aria-label="الصورة التالية">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                        <path d="m15 18-6-6 6-6" />
                      </svg>
                    </button>`
                  : ""
              }

              ${images.length > 0 ? `<span class="gallery-counter">1 / ${images.length}</span>` : ""}

              <button type="button" class="gallery-zoom-badge" data-action="open-lightbox">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                  <path d="M11 8v6" /><path d="M8 11h6" />
                </svg>
                تكبير الصورة
              </button>
            </div>

            <p class="gallery-caption">${escapeHtml(firstImage.caption || program.title)}</p>
            ${thumbsHtml}
          </div>
        </div>

        <!-- المميزات وتعليمات التشغيل -->
        <div class="program-card-details">
          <section class="detail-panel" aria-label="أبرز مميزات البرنامج">
            <h2 class="detail-heading">
              <span class="detail-heading-icon features-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <path d="M12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2Z" />
                </svg>
              </span>
              أبرز قدرات البرنامج ومزاياه
            </h2>
            <ul class="features-list">
              ${features
                .map(
                  (feat) => `
                <li>
                  <span class="feature-check" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </span>
                  ${formatFeatureHtml(feat)}
                </li>`
                )
                .join("")}
            </ul>
          </section>

          <section class="detail-panel" aria-label="تعليمات التشغيل">
            <h2 class="detail-heading">
              <span class="detail-heading-icon instructions-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 8v4l2.5 2.5" />
                </svg>
              </span>
              تعليمات التشغيل
            </h2>
            <ol class="instructions-list">
              ${instructions
                .map(
                  (step, idx) => `
                <li>
                  <span class="step-number">${idx + 1}</span>
                  <span>${escapeHtml(step)}</span>
                </li>`
                )
                .join("")}
            </ol>
          </section>
        </div>
      </article>
    `;

    renderPager(programIndex);
  }

  function renderPager(currentIndex) {
    const prevProgram = currentIndex > 0 ? programs[currentIndex - 1] : null;
    const nextProgram = currentIndex < programs.length - 1 ? programs[currentIndex + 1] : null;

    if (!prevProgram && !nextProgram) {
      programPager.hidden = true;
      return;
    }

    programPager.innerHTML = `
      ${
        prevProgram
          ? `<button type="button" class="pager-link prev" data-select-program="${escapeHtml(prevProgram.id)}">
              <span>→ البرنامج السابق</span>
              <strong>${escapeHtml(prevProgram.title)}</strong>
            </button>`
          : `<div></div>`
      }
      ${
        nextProgram
          ? `<button type="button" class="pager-link next" data-select-program="${escapeHtml(nextProgram.id)}">
              <span>البرنامج التالي ←</span>
              <strong>${escapeHtml(nextProgram.title)}</strong>
            </button>`
          : `<div></div>`
      }
    `;
    programPager.hidden = false;
  }

  function updateGalleryImage(index) {
    const program = getSelectedProgram();
    if (!program) return;
    const images = Array.isArray(program.images) ? program.images : [];
    if (images.length === 0) return;

    const safeIndex = ((index % images.length) + images.length) % images.length;
    state.currentImageIndex = safeIndex;
    const target = images[safeIndex];

    const mainImg = detailRoot.querySelector(".gallery-main-img");
    const caption = detailRoot.querySelector(".gallery-caption");
    const counter = detailRoot.querySelector(".gallery-counter");

    if (mainImg) {
      mainImg.src = target.src;
      mainImg.alt = target.caption || program.title;
    }
    if (caption) caption.textContent = target.caption || program.title;
    if (counter) counter.textContent = `${safeIndex + 1} / ${images.length}`;

    detailRoot.querySelectorAll(".gallery-thumb").forEach((btn, idx) => {
      btn.classList.toggle("is-active", idx === safeIndex);
    });
  }

  function selectProgram(programId, updateUrl) {
    const isHome = programId === HOME_ID;
    const exists = isHome || programs.some((p) => p.id === programId);
    if (!exists) return;

    state.selectedId = programId;
    renderSidebar();
    renderProgramDetail();
    closeMobileSidebar();
    window.scrollTo({ top: 0, behavior: "smooth" });

    if (updateUrl && window.history && typeof window.history.replaceState === "function") {
      try {
        const url = new URL(window.location.href);
        if (isHome) {
          url.searchParams.delete("id");
        } else {
          url.searchParams.set("id", programId);
        }
        window.history.replaceState({ id: programId }, "", url.toString());
      } catch (_err) {
        // يتجاهل في حال قيود file:// في بعض المتصفحات
      }
    }
  }

  // القائمة الجانبية للجوال
  function openMobileSidebar() {
    sidebar.classList.add("is-open");
    sidebarBackdrop.hidden = false;
    mobileMenuBtn.setAttribute("aria-expanded", "true");
    document.body.style.overflow = "hidden";
  }

  function closeMobileSidebar() {
    sidebar.classList.remove("is-open");
    sidebarBackdrop.hidden = true;
    mobileMenuBtn.setAttribute("aria-expanded", "false");
    if (lightbox.hidden) document.body.style.overflow = "";
  }

  // عارض الصور المكبر (Lightbox)
  function setLightboxZoom(zoomed) {
    if (!lightboxFigure || !lightboxZoomToggle) return;
    lightboxFigure.classList.toggle("is-zoomed", zoomed);
    lightboxZoomToggle.classList.toggle("is-active", zoomed);
    lightboxZoomToggle.textContent = zoomed ? "ملاءمة الشاشة" : "الحجم الكامل 100%";
  }

  function renderLightbox() {
    const img = state.lightboxImages[state.lightboxIndex];
    if (!img) return;
    lightboxImage.src = img.src;
    lightboxImage.alt = img.caption || "";
    lightboxCaption.textContent = img.caption || "";
    lightboxCounter.textContent = `${state.lightboxIndex + 1} / ${state.lightboxImages.length}`;

    const hasMultiple = state.lightboxImages.length > 1;
    lightboxPrev.hidden = !hasMultiple;
    lightboxNext.hidden = !hasMultiple;
    setLightboxZoom(false);
  }

  function openLightbox(images, startIndex) {
    if (!Array.isArray(images) || images.length === 0) return;
    state.lightboxImages = images;
    state.lightboxIndex = Math.max(0, Math.min(startIndex, images.length - 1));
    renderLightbox();
    lightbox.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeLightbox() {
    lightbox.hidden = true;
    if (!sidebar.classList.contains("is-open")) {
      document.body.style.overflow = "";
    }
  }

  function stepLightbox(delta) {
    const total = state.lightboxImages.length;
    if (total <= 1) return;
    state.lightboxIndex = (state.lightboxIndex + delta + total) % total;
    renderLightbox();
  }

  function bindEvents() {
    if (searchInput) {
      searchInput.addEventListener("input", (event) => {
        state.query = event.target.value;
        renderSidebar();
      });
    }

    document.addEventListener("click", (event) => {
      const homeLink = event.target.closest("[data-select-home]");
      if (homeLink) {
        event.preventDefault();
        selectProgram(HOME_ID, true);
        return;
      }

      const selectBtn = event.target.closest("[data-select-program]");
      if (selectBtn) {
        selectProgram(selectBtn.dataset.selectProgram, true);
        return;
      }

      const actionEl = event.target.closest("[data-action]");
      if (actionEl && detailRoot.contains(actionEl)) {
        const action = actionEl.dataset.action;
        const program = getSelectedProgram();
        if (!program) return;

        if (action === "select-image") {
          updateGalleryImage(Number(actionEl.dataset.imageIndex || 0));
        } else if (action === "prev-image") {
          updateGalleryImage(state.currentImageIndex - 1);
        } else if (action === "next-image") {
          updateGalleryImage(state.currentImageIndex + 1);
        } else if (action === "open-lightbox") {
          openLightbox(program.images || [], state.currentImageIndex);
        } else if (action === "start-download") {
          event.preventDefault();
          openDownloadModal(program);
        }
      }
    });

    if (dlModal) {
      dlModal.addEventListener("click", (event) => {
        if (event.target.closest("[data-close-dl-modal]")) closeDownloadModal();
      });
    }

    // نترك #dl-direct-retry و #dl-mobile-force-download كروابط تحميل أصلية بدون preventDefault
    // ليبدأ المتصفح التنزيل المباشر 100% عند النقر أو يفتح نافذة الحفظ عند النقر بالزر الأيمن ← حفظ الرابط باسم

    if (mobileMenuBtn) mobileMenuBtn.addEventListener("click", openMobileSidebar);
    if (closeSidebarBtn) closeSidebarBtn.addEventListener("click", closeMobileSidebar);
    if (sidebarBackdrop) sidebarBackdrop.addEventListener("click", closeMobileSidebar);

    if (lightbox) {
      lightbox.addEventListener("click", (event) => {
        if (event.target.closest("[data-close-lightbox]")) closeLightbox();
      });
    }
    if (lightboxPrev) lightboxPrev.addEventListener("click", () => stepLightbox(-1));
    if (lightboxNext) lightboxNext.addEventListener("click", () => stepLightbox(1));
    if (lightboxZoomToggle && lightboxFigure) {
      lightboxZoomToggle.addEventListener("click", () => {
        setLightboxZoom(!lightboxFigure.classList.contains("is-zoomed"));
      });
    }

    document.addEventListener("keydown", (event) => {
      if (dlModal && !dlModal.hidden && event.key === "Escape") {
        closeDownloadModal();
      } else if (!lightbox.hidden) {
        if (event.key === "Escape") closeLightbox();
        if (event.key === "ArrowRight") stepLightbox(-1);
        if (event.key === "ArrowLeft") stepLightbox(1);
      } else if (event.key === "Escape" && sidebar.classList.contains("is-open")) {
        closeMobileSidebar();
      }
    });
  }

  function init() {
    applyConfig();
    trackCounterOnce("site-visits");
    const params = new URLSearchParams(window.location.search);
    const requestedId = params.get("id");
    const matched = programs.find((p) => p.id === requestedId);
    state.selectedId = matched ? matched.id : HOME_ID;

    renderSidebar();
    renderProgramDetail();
    bindEvents();
  }

  init();
})();
