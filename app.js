(() => {
  const DATA = window.HAMWI_DATA;
  if (!DATA) return;

  const ROOT = document.body.dataset.root || "./";
  const url = (p) => ROOT + String(p).replace(/^\/+/, "");

  let lang = localStorage.getItem("hamwi_lang") || "ar";
  if (lang !== "ar" && lang !== "en") lang = "ar";

  const t = (key) => (DATA.i18n[lang] && DATA.i18n[lang][key]) || key;
  const brandById = (id) => DATA.brands.find((b) => b.id === id);
  const productBySlug = (slug) => DATA.products.find((p) => p.slug === slug);

  /* ================= B2B QUOTE & SAMPLE BASKET ================= */
  const QUOTE_KEY = "hamwi_quote_basket";
  function loadQuote() {
    try {
      const raw = JSON.parse(localStorage.getItem(QUOTE_KEY) || "[]");
      return Array.isArray(raw) ? raw.filter((it) => it && productBySlug(it.slug)) : [];
    } catch {
      return [];
    }
  }
  function saveQuote(list) {
    localStorage.setItem(QUOTE_KEY, JSON.stringify(list));
  }
  let quoteBasket = loadQuote();

  function addToQuote(slug, weight) {
    const p = productBySlug(slug);
    if (!p) return;
    const chosenWeight = weight || p.weights[0];
    const existing = quoteBasket.find((it) => it.slug === slug && it.weight === chosenWeight);
    if (existing) {
      existing.qty = (existing.qty || 1) + 1;
    } else {
      quoteBasket.push({ slug, weight: chosenWeight, qty: 1 });
    }
    saveQuote(quoteBasket);
    renderQuoteUI();
    if (typeof window._syncQuoteButtons === "function") window._syncQuoteButtons();
    if (typeof window._syncExportPreview === "function") window._syncExportPreview();
  }

  function removeFromQuote(idx) {
    quoteBasket.splice(idx, 1);
    saveQuote(quoteBasket);
    renderQuoteUI();
    if (typeof window._syncQuoteButtons === "function") window._syncQuoteButtons();
    if (typeof window._syncExportPreview === "function") window._syncExportPreview();
  }

  function updateQuoteQty(idx, delta) {
    if (!quoteBasket[idx]) return;
    quoteBasket[idx].qty = Math.max(1, (quoteBasket[idx].qty || 1) + delta);
    saveQuote(quoteBasket);
    renderQuoteUI();
    if (typeof window._syncExportPreview === "function") window._syncExportPreview();
  }

  function clearQuote() {
    quoteBasket = [];
    saveQuote(quoteBasket);
    renderQuoteUI();
    if (typeof window._syncQuoteButtons === "function") window._syncQuoteButtons();
    if (typeof window._syncExportPreview === "function") window._syncExportPreview();
  }

  function buildQuoteText() {
    const lines = lang === "ar"
      ? ["السادة فريق التصدير والمبيعات في مجموعة بن الحموي،", "أرغب بطلب عرض سعر / عينات للقائمة التالية:"]
      : ["Dear Ben Al-Hamwi Group Export & Trade Desk,", "Please share wholesale/export pricing for the following selected products:"];
    quoteBasket.forEach((it, i) => {
      const p = productBySlug(it.slug);
      if (!p) return;
      const b = brandById(p.brand);
      const pName = lang === "ar" ? p.nameAr : p.nameEn;
      const bName = b ? (lang === "ar" ? b.nameAr : b.nameEn) : "";
      lines.push(`${i + 1}. ${pName} (${bName}) | ${it.weight} | ${lang === "ar" ? "الكمية" : "Qty"}: ${it.qty}`);
    });
    lines.push(
      lang === "ar"
        ? "(طلب تسعير من قائمة التسعير التفاعلية في النسخة المقترحة لموقع مجموعة بن الحموي)"
        : "(B2B Quote List generated from the Ben Al-Hamwi Group interactive preview)"
    );
    return lines.join("\n");
  }

  function trackMetaLead(payload) {
    window.__HAMWI_LAST_LEAD__ = {
      pixelId: DATA.pixelId,
      event: "Lead",
      ...payload,
      timestamp: new Date().toISOString()
    };
    if (typeof window.fbq === "function") {
      window.fbq("track", "Lead", {
        content_name: payload.contentName || "Hamwi Trade Inquiry",
        content_category: payload.category || "B2B_Coffee",
        channel: payload.channel || "whatsapp"
      });
    }
  }

  function renderQuoteUI() {
    const count = quoteBasket.reduce((s, it) => s + (it.qty || 1), 0);
    const hdrBadge = document.getElementById("headerQuoteCount");
    const fltBar = document.getElementById("quoteFloatingBar");
    const fltCount = document.getElementById("quoteFloatCount");
    if (hdrBadge) {
      hdrBadge.textContent = String(count);
      hdrBadge.classList.toggle("has-items", count > 0);
    }
    if (fltCount) fltCount.textContent = String(quoteBasket.length);
    if (fltBar) fltBar.hidden = quoteBasket.length === 0;

    const body = document.getElementById("quoteDrawerBody");
    const foot = document.getElementById("quoteDrawerFoot");
    if (!body || !foot) return;

    if (quoteBasket.length === 0) {
      body.innerHTML = `<div class="quote-empty">${t("quote.empty")}</div>`;
      foot.innerHTML = `<a href="${url("products/")}" class="btn-secondary" style="width:100%">${t("hero.ctaCatalog")}</a>`;
      return;
    }

    body.innerHTML = quoteBasket.map((it, idx) => {
      const p = productBySlug(it.slug);
      if (!p) return "";
      const b = brandById(p.brand);
      const pName = lang === "ar" ? p.nameAr : p.nameEn;
      const bName = b ? (lang === "ar" ? b.nameAr : b.nameEn) : "";
      return `
        <div class="quote-item">
          <img src="${url(p.gallery[0])}" alt="${pName}">
          <div class="quote-item-info">
            <div class="quote-item-brand">${bName}</div>
            <a href="${url(`products/${p.slug}/`)}" class="quote-item-name">${pName}</a>
            <div class="quote-item-meta">${lang === "ar" ? p.roastAr : p.roastEn} · <span class="ltr">${it.weight}</span></div>
            <div class="quote-item-controls">
              <div class="qty-stepper">
                <button type="button" data-q-dec="${idx}" aria-label="Decrease">-</button>
                <span class="ltr">${it.qty}</span>
                <button type="button" data-q-inc="${idx}" aria-label="Increase">+</button>
              </div>
              <button type="button" class="quote-remove-btn" data-q-rm="${idx}">${t("quote.remove")}</button>
            </div>
          </div>
        </div>
      `;
    }).join("");

    const msg = buildQuoteText();
    const waHref = `https://wa.me/${DATA.demoWhatsappNumber}?text=${encodeURIComponent(msg)}`;
    const mailHref = `mailto:${DATA.officialEmail}?subject=${encodeURIComponent(lang === "ar" ? "طلب تسعير وعينات من مجموعة بن الحموي" : "Ben Al-Hamwi Group B2B Quote Request")}&body=${encodeURIComponent(msg)}`;

    foot.innerHTML = `
      <div class="quote-foot-actions">
        <a href="${waHref}" target="_blank" rel="noopener" class="btn-wa" id="quoteSendWaBtn">${t("quote.sendWa")}</a>
        <a href="${mailHref}" class="btn-secondary">${t("quote.sendMail")}</a>
        <a href="${url("export/")}" class="btn-outline btn-sm">${t("quote.toExport")}</a>
        <button type="button" class="quote-clear-btn" id="quoteClearBtn">${t("quote.clear")}</button>
      </div>
    `;

    body.querySelectorAll("[data-q-dec]").forEach((btn) => btn.addEventListener("click", () => updateQuoteQty(Number(btn.dataset.qDec), -1)));
    body.querySelectorAll("[data-q-inc]").forEach((btn) => btn.addEventListener("click", () => updateQuoteQty(Number(btn.dataset.qInc), 1)));
    body.querySelectorAll("[data-q-rm]").forEach((btn) => btn.addEventListener("click", () => removeFromQuote(Number(btn.dataset.qRm))));
    const clearBtn = document.getElementById("quoteClearBtn");
    if (clearBtn) clearBtn.addEventListener("click", clearQuote);
    const waBtn = document.getElementById("quoteSendWaBtn");
    if (waBtn) {
      waBtn.addEventListener("click", () => {
        trackMetaLead({ contentName: "B2B Quote Basket", category: "Quote_List", items: quoteBasket.length, channel: "whatsapp" });
      });
    }
  }

  function openQuoteDrawer() {
    const ov = document.getElementById("quoteOverlay");
    const dr = document.getElementById("quoteDrawer");
    if (ov) ov.hidden = false;
    if (dr) dr.hidden = false;
    renderQuoteUI();
  }
  function closeQuoteDrawer() {
    const ov = document.getElementById("quoteOverlay");
    const dr = document.getElementById("quoteDrawer");
    if (ov) ov.hidden = true;
    if (dr) dr.hidden = true;
  }

  /* ================= WHATSAPP PRODUCT HELPER ================= */
  function buildProductWaUrl({ productName, brandName, weight, channelLabel }) {
    const lines = lang === "ar"
      ? [
          "مرحباً فريق مبيعات وتصدير مجموعة بن الحموي، أود الاستفسار عن الأسعار وتوفر الجملة / الوكالات:",
          `- المنتج: ${productName}`,
          brandName ? `- العلامة التجارية: ${brandName}` : null,
          weight ? `- الوزن / العبوة: ${weight}` : null,
          channelLabel ? `- نوع الطلب: ${channelLabel}` : null,
          "(ملاحظة: رسالة معاينة تجريبية من نموذج العرض التفاعلي المقترح لموقع مجموعة بن الحموي)"
        ]
      : [
          "Hello Ben Al-Hamwi Group Sales & Export Team, I would like to request wholesale/distributor pricing:",
          `- Product: ${productName}`,
          brandName ? `- Brand: ${brandName}` : null,
          weight ? `- Pack Size / Weight: ${weight}` : null,
          channelLabel ? `- Channel: ${channelLabel}` : null,
          "(Note: Demo inquiry generated from the interactive redesign preview for Ben Al-Hamwi Group)"
        ];
    return `https://wa.me/${DATA.demoWhatsappNumber}?text=${encodeURIComponent(lines.filter(Boolean).join("\n"))}`;
  }

  function openProductWa(p, customWeight, customChannel) {
    const b = brandById(p.brand);
    const productName = lang === "ar" ? p.nameAr : p.nameEn;
    const brandName = b ? (lang === "ar" ? b.nameAr : b.nameEn) : "";
    const weight = customWeight || p.weights[0];
    trackMetaLead({ contentName: productName, category: p.brand, weight, channel: "whatsapp" });
    window.open(buildProductWaUrl({ productName, brandName, weight, channelLabel: customChannel }), "_blank", "noopener");
  }

  function renderProductCard(p) {
    const b = brandById(p.brand);
    const name = lang === "ar" ? p.nameAr : p.nameEn;
    const tag = lang === "ar" ? p.tagAr : p.tagEn;
    const summary = lang === "ar" ? p.summaryAr : p.summaryEn;
    const bName = b ? (lang === "ar" ? b.nameAr : b.nameEn) : "";
    const inQuote = quoteBasket.some((it) => it.slug === p.slug);
    return `
      <article class="product-card">
        <a href="${url(`products/${p.slug}/`)}" class="p-stage">
          <span class="p-tag">${tag}</span>
          <img src="${url(p.gallery[0])}" alt="${name}" loading="lazy" width="185" height="185">
        </a>
        <div class="p-brand">${bName}</div>
        <h3 class="p-name"><a href="${url(`products/${p.slug}/`)}">${name}</a></h3>
        <p class="p-summary">${summary}</p>
        <div class="p-weights">
          ${p.weights.slice(0, 4).map((w) => `<span class="p-weight-chip ltr">${w}</span>`).join("")}
          ${p.weights.length > 4 ? `<span class="p-weight-chip ltr">+${p.weights.length - 4}</span>` : ""}
        </div>
        <div class="p-actions">
          <a href="${url(`products/${p.slug}/`)}" class="btn-card-detail">${t("card.details")}</a>
          <button type="button" class="btn-card-quote ${inQuote ? "added" : ""}" data-add-quote="${p.slug}">${inQuote ? t("card.inQuote") : t("card.addQuote")}</button>
        </div>
      </article>
    `;
  }

  window._syncQuoteButtons = () => {
    document.querySelectorAll("[data-add-quote]").forEach((btn) => {
      const slug = btn.getAttribute("data-add-quote");
      const inQuote = quoteBasket.some((it) => it.slug === slug);
      btn.classList.toggle("added", inQuote);
      btn.textContent = inQuote ? t("card.inQuote") : t("card.addQuote");
    });
  };

  function applyStaticI18n() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    const langBtn = document.getElementById("langToggle");
    if (langBtn) langBtn.textContent = lang === "ar" ? "English" : "العربية";

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const k = el.getAttribute("data-i18n");
      if (DATA.i18n[lang][k]) el.textContent = DATA.i18n[lang][k];
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      const k = el.getAttribute("data-i18n-placeholder");
      if (DATA.i18n[lang][k]) el.setAttribute("placeholder", DATA.i18n[lang][k]);
    });
  }

  function renderBlogCards(containerEl, linkPrefix) {
    if (!containerEl) return;
    const arrow = lang === "ar" ? "&larr;" : "&rarr;";
    containerEl.innerHTML = DATA.blogPosts.map((post) => `
      <article class="blog-card">
        <a href="${url(`${linkPrefix}${post.slug}/`)}" class="blog-card-media">
          <img src="${url(post.image)}" alt="${lang === "ar" ? post.titleAr : post.titleEn}" loading="lazy">
          <span class="blog-card-cat">${lang === "ar" ? post.categoryAr : post.categoryEn}</span>
        </a>
        <div class="blog-card-body">
          <div class="blog-card-date">${lang === "ar" ? post.dateAr : post.dateEn}</div>
          <h3><a href="${url(`${linkPrefix}${post.slug}/`)}">${lang === "ar" ? post.titleAr : post.titleEn}</a></h3>
          <p>${lang === "ar" ? post.excerptAr : post.excerptEn}</p>
          <a href="${url(`${linkPrefix}${post.slug}/`)}" class="blog-card-link">${t("blog.readMore")} ${arrow}</a>
        </div>
      </article>
    `).join("");
  }

  /* ================= HOME PAGE ================= */
  let activeSlide = 0;
  let activeHomeBrand = "all";
  function initHome() {
    const heroTitle = document.getElementById("heroTitle");
    if (!heroTitle) return;

    const renderSlide = (idx) => {
      activeSlide = (idx + DATA.heroSlides.length) % DATA.heroSlides.length;
      const s = DATA.heroSlides[activeSlide];
      const copy = s[lang];
      document.getElementById("heroEyebrow").textContent = copy.eyebrow;
      heroTitle.textContent = copy.title;
      document.getElementById("heroSub").textContent = copy.sub;
      document.getElementById("heroCardTag").textContent = copy.cardTag;
      const numEl = document.getElementById("heroCardNum");
      if (numEl) numEl.textContent = `0${activeSlide + 1} / 0${DATA.heroSlides.length}`;
      document.getElementById("heroCardName").textContent = copy.cardName;
      document.getElementById("heroCardMeta").textContent = copy.cardMeta;
      const detailLink = document.getElementById("heroCardDetail");
      if (detailLink) detailLink.href = url(`products/${s.slug}/`);
      const waBtn = document.getElementById("heroCardWa");
      if (waBtn) waBtn.dataset.quickWa = s.slug;

      const img = document.getElementById("heroPackImg");
      if (img) {
        img.style.opacity = "0.25";
        img.style.transform = "scale(0.95)";
        setTimeout(() => {
          img.src = url(s.img);
          img.alt = copy.cardName;
          img.style.opacity = "1";
          img.style.transform = "scale(1)";
        }, 120);
      }
      document.querySelectorAll(".hero-tab-btn").forEach((b, i) => {
        b.classList.toggle("active", i === activeSlide);
        b.setAttribute("aria-selected", String(i === activeSlide));
      });
    };

    const renderBrands = () => {
      const el = document.getElementById("homeBrandsGrid");
      if (!el) return;
      el.innerHTML = DATA.brands.map((b) => {
        const cnt = DATA.products.filter((p) => p.brand === b.id).length;
        return `
          <a href="${url(`products/?brand=${b.id}`)}" class="brand-card">
            <img class="brand-card-bg" src="${url(b.bg)}" alt="${lang === "ar" ? b.nameAr : b.nameEn}" loading="lazy">
            <div class="brand-card-scrim"></div>
            <div class="brand-card-body">
              <img class="brand-card-mark" src="${url(b.mark)}" alt="${lang === "ar" ? b.nameAr : b.nameEn}" loading="lazy">
              <h3>${lang === "ar" ? b.nameAr : b.nameEn}</h3>
              <p>${lang === "ar" ? b.kickerAr : b.kickerEn}</p>
              <span class="brand-card-pill">${t("home.brandsExplore")} (${cnt}) ${lang === "ar" ? "&larr;" : "&rarr;"}</span>
            </div>
          </a>
        `;
      }).join("");
    };

    const renderFeatured = () => {
      const tabWrap = document.getElementById("homeBrandTabs");
      const grid = document.getElementById("homeFeaturedGrid");
      if (!tabWrap || !grid) return;

      const tabs = [
        { id: "all", label: t("catalog.allBrands") },
        ...DATA.brands.map((b) => ({ id: b.id, label: lang === "ar" ? b.nameAr : b.nameEn }))
      ];
      tabWrap.innerHTML = tabs.map((tb) => `
        <button type="button" class="filter-pill ${tb.id === activeHomeBrand ? "active" : ""}" data-home-brand="${tb.id}">${tb.label}</button>
      `).join("");
      tabWrap.querySelectorAll("[data-home-brand]").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeHomeBrand = btn.dataset.homeBrand;
          renderFeatured();
        });
      });

      const list = activeHomeBrand === "all"
        ? DATA.products.filter((p) => p.featured).slice(0, 8)
        : DATA.products.filter((p) => p.brand === activeHomeBrand).slice(0, 8);
      grid.innerHTML = list.map(renderProductCard).join("");
    };

    document.querySelectorAll(".hero-tab-btn").forEach((b) => {
      b.addEventListener("click", () => renderSlide(Number(b.dataset.slide)));
    });

    window._rerenderPage = () => {
      renderSlide(activeSlide);
      renderBrands();
      renderFeatured();
      renderBlogCards(document.getElementById("homeBlogGrid"), "blog/");
    };
    window._rerenderPage();
  }

  /* ================= DEDICATED BRANDS PAGE (/brands/) ================= */
  function initBrandsPage() {
    const grid = document.getElementById("brandsPageGrid");
    if (!grid) return;

    const render = () => {
      const arrow = lang === "ar" ? "&larr;" : "&rarr;";
      grid.innerHTML = DATA.brands.map((b) => {
        const items = DATA.products.filter((p) => p.brand === b.id);
        const samples = items.slice(0, 3).map((p) => (lang === "ar" ? p.nameAr : p.nameEn));
        return `
          <article class="brand-showcase-card">
            <div class="brand-showcase-media">
              <img class="brand-showcase-bg" src="${url(b.bg)}" alt="${lang === "ar" ? b.nameAr : b.nameEn}" loading="lazy">
              <div class="brand-card-scrim"></div>
              <div class="brand-showcase-overlay">
                <img class="brand-card-mark" src="${url(b.mark)}" alt="${lang === "ar" ? b.nameAr : b.nameEn}" loading="lazy">
                <span class="brand-count-badge">${items.length} ${lang === "ar" ? "منتجات" : "Products"}</span>
              </div>
            </div>
            <div class="brand-showcase-body">
              <div class="p-brand">${lang === "ar" ? b.kickerAr : b.kickerEn}</div>
              <h2>${lang === "ar" ? b.nameAr : b.nameEn}</h2>
              <p>${lang === "ar" ? b.descAr : b.descEn}</p>
              <div class="p-weights">
                ${samples.map((s) => `<span class="p-weight-chip">${s}</span>`).join("")}
                ${items.length > 3 ? `<span class="p-weight-chip ltr">+${items.length - 3}</span>` : ""}
              </div>
              <a href="${url(`products/?brand=${b.id}`)}" class="btn-secondary btn-sm">${t("brands.ctaProducts")} (${items.length}) ${arrow}</a>
            </div>
          </article>
        `;
      }).join("");
    };
    window._rerenderPage = render;
    render();
  }

  /* ================= CATALOG PAGE (/products/) ================= */
  function initCatalog() {
    const grid = document.getElementById("catalogGrid");
    if (!grid) return;

    const params = new URLSearchParams(window.location.search);
    let activeBrand = params.get("brand") || "all";
    let activeProfile = params.get("profile") || "all";
    let searchQ = params.get("q") || "";

    const searchInput = document.getElementById("catalogSearch");
    const countEl = document.getElementById("catalogCount");
    const emptyEl = document.getElementById("catalogEmpty");

    if (searchInput && searchQ) searchInput.value = searchQ;

    const renderFilters = () => {
      const brandWrap = document.getElementById("brandFilterPills");
      const profileWrap = document.getElementById("profileFilterPills");
      const brandItems = [
        { id: "all", label: t("catalog.allBrands") },
        ...DATA.brands.map((b) => {
          const cnt = DATA.products.filter((p) => p.brand === b.id).length;
          return { id: b.id, label: `${lang === "ar" ? b.nameAr : b.nameEn} (${cnt})` };
        })
      ];
      brandWrap.innerHTML = brandItems.map((it) => `
        <button type="button" class="filter-pill ${it.id === activeBrand ? "active" : ""}" data-b="${it.id}">${it.label}</button>
      `).join("");
      brandWrap.querySelectorAll("[data-b]").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeBrand = btn.dataset.b;
          renderAll();
        });
      });

      profileWrap.innerHTML = DATA.profiles.map((pr) => `
        <button type="button" class="filter-pill ${pr.id === activeProfile ? "active" : ""}" data-pr="${pr.id}">${lang === "ar" ? pr.ar : pr.en}</button>
      `).join("");
      profileWrap.querySelectorAll("[data-pr]").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeProfile = btn.dataset.pr;
          renderAll();
        });
      });
    };

    const renderGrid = () => {
      const q = searchQ.trim().toLowerCase();
      const filtered = DATA.products.filter((p) => {
        if (activeBrand !== "all" && p.brand !== activeBrand) return false;
        if (activeProfile !== "all" && p.profile !== activeProfile) return false;
        if (q) {
          const b = brandById(p.brand);
          const hay = [
            p.nameAr, p.nameEn, p.summaryAr, p.summaryEn, p.tagAr, p.tagEn,
            b ? b.nameAr : "", b ? b.nameEn : "", ...p.weights
          ].join(" ").toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      countEl.textContent = lang === "ar"
        ? `عرض ${filtered.length} من أصل ${DATA.products.length} منتجاً رسمياً`
        : `Showing ${filtered.length} of ${DATA.products.length} official products`;

      if (filtered.length === 0) {
        grid.innerHTML = "";
        emptyEl.hidden = false;
      } else {
        emptyEl.hidden = true;
        grid.innerHTML = filtered.map(renderProductCard).join("");
      }
    };

    const renderAll = () => {
      renderFilters();
      renderGrid();
    };

    if (searchInput) {
      searchInput.addEventListener("input", () => {
        searchQ = searchInput.value;
        renderGrid();
      });
    }
    const resetBtn = document.getElementById("catalogResetBtn");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        activeBrand = "all";
        activeProfile = "all";
        searchQ = "";
        if (searchInput) searchInput.value = "";
        renderAll();
      });
    }

    window._rerenderPage = renderAll;
    renderAll();
  }

  /* ================= PRODUCT DETAIL PAGE (/products/[slug]/) ================= */
  function initPdp() {
    const root = document.getElementById("pdpRoot");
    if (!root) return;
    const slug = root.dataset.slug;
    const p = productBySlug(slug);
    if (!p) return;

    let selectedWeight = p.weights[0];
    let selectedImgIdx = 0;
    let selectedChannel = "wholesale";

    const renderPdp = () => {
      const b = brandById(p.brand);
      const bName = b ? (lang === "ar" ? b.nameAr : b.nameEn) : "";
      const name = lang === "ar" ? p.nameAr : p.nameEn;
      const bcBrand = document.getElementById("pdpBreadcrumbBrand");
      const bcName = document.getElementById("pdpBreadcrumbName");
      if (bcBrand) bcBrand.textContent = bName;
      if (bcName) bcName.textContent = name;

      const channels = [
        { id: "wholesale", label: t("pdp.inqWholesale") },
        { id: "export", label: t("pdp.inqExport") },
        { id: "horeca", label: t("pdp.inqHoreca") }
      ];
      const activeChannelLabel = (channels.find((c) => c.id === selectedChannel) || channels[0]).label;
      const waHref = buildProductWaUrl({
        productName: name,
        brandName: bName,
        weight: selectedWeight,
        channelLabel: activeChannelLabel
      });

      const dots = Array.from({ length: 5 }, (_, i) => `<span class="roast-dot ${i < p.roastLevel ? "filled" : ""}"></span>`).join("");

      root.innerHTML = `
        <div class="pdp-grid">
          <div class="pdp-gallery">
            <div class="pdp-main-stage">
              <img id="pdpMainImg" src="${url(p.gallery[selectedImgIdx] || p.gallery[0])}" alt="${name}">
            </div>
            ${p.gallery.length > 1 ? `
              <div class="pdp-thumbs">
                ${p.gallery.map((g, i) => `
                  <button type="button" class="pdp-thumb ${i === selectedImgIdx ? "active" : ""}" data-thumb="${i}" aria-label="View image ${i + 1}">
                    <img src="${url(g)}" alt="${name}">
                  </button>
                `).join("")}
              </div>
            ` : ""}
          </div>

          <div>
            <span class="pdp-brand-pill">${bName} | ${lang === "ar" ? p.tagAr : p.tagEn}</span>
            <h1 class="pdp-title">${name}</h1>
            <p class="pdp-desc">${lang === "ar" ? p.descAr : p.descEn}</p>

            <div class="roast-meter-box">
              <div>
                <div class="spec-k">${t("pdp.specRoast")}</div>
                <div class="spec-v">${lang === "ar" ? p.roastAr : p.roastEn}</div>
                <div class="roast-dots" aria-hidden="true">${dots}</div>
              </div>
              <div>
                <div class="spec-k">${t("pdp.specCardamom")}</div>
                <div class="spec-v">${lang === "ar" ? p.cardamomAr : p.cardamomEn}</div>
              </div>
            </div>

            <div class="pdp-selector-block">
              <div class="pdp-selector-title">${t("pdp.weightsTitle")}</div>
              <div class="choice-chips">
                ${p.weights.map((w) => `
                  <button type="button" class="choice-chip ltr ${w === selectedWeight ? "active" : ""}" data-weight="${w}">${w}</button>
                `).join("")}
              </div>
            </div>

            <div class="pdp-selector-block">
              <div class="pdp-selector-title">${t("pdp.inquiryTitle")}</div>
              <div class="choice-chips">
                ${channels.map((ch) => `
                  <button type="button" class="choice-chip ${ch.id === selectedChannel ? "active" : ""}" data-channel="${ch.id}">${ch.label}</button>
                `).join("")}
              </div>
            </div>

            <div class="pdp-cta-stack">
              <a href="${waHref}" target="_blank" rel="noopener" class="btn-wa" id="pdpWaLink">${t("pdp.ctaWa")}</a>
              <button type="button" class="btn-secondary" id="pdpAddQuoteBtn">${t("pdp.ctaQuote")}</button>
            </div>

            <div class="demo-notice">${t("pdp.demoNotice")}</div>

            <div class="pdp-specs-grid">
              <div class="pdp-spec-item"><div class="spec-k">${t("pdp.specType")}</div><div class="spec-v">${lang === "ar" ? p.typeAr : p.typeEn}</div></div>
              <div class="pdp-spec-item"><div class="spec-k">${t("pdp.specShelf")}</div><div class="spec-v">${lang === "ar" ? p.shelfAr : p.shelfEn}</div></div>
              <div class="pdp-spec-item" style="grid-column:1 / -1"><div class="spec-k">${t("pdp.specPacking")}</div><div class="spec-v">${lang === "ar" ? p.packingAr : p.packingEn}</div></div>
            </div>

            <div class="tasting-box">
              <h3>${t("pdp.notesTitle")}</h3>
              <ul>${(lang === "ar" ? p.notesAr : p.notesEn).map((n) => `<li>${n}</li>`).join("")}</ul>
            </div>
          </div>
        </div>
      `;

      root.querySelectorAll("[data-weight]").forEach((btn) => {
        btn.addEventListener("click", () => {
          selectedWeight = btn.dataset.weight;
          renderPdp();
        });
      });
      root.querySelectorAll("[data-channel]").forEach((btn) => {
        btn.addEventListener("click", () => {
          selectedChannel = btn.dataset.channel;
          renderPdp();
        });
      });
      root.querySelectorAll("[data-thumb]").forEach((btn) => {
        btn.addEventListener("click", () => {
          selectedImgIdx = Number(btn.dataset.thumb);
          renderPdp();
        });
      });
      const waLink = document.getElementById("pdpWaLink");
      if (waLink) {
        waLink.addEventListener("click", () => {
          trackMetaLead({ contentName: name, category: p.brand, weight: selectedWeight, channel: selectedChannel });
        });
      }
      const addBtn = document.getElementById("pdpAddQuoteBtn");
      if (addBtn) {
        addBtn.addEventListener("click", () => {
          addToQuote(p.slug, selectedWeight);
          openQuoteDrawer();
        });
      }

      const relatedGrid = document.getElementById("pdpRelatedGrid");
      if (relatedGrid) {
        const same = DATA.products.filter((x) => x.slug !== p.slug && x.brand === p.brand);
        const others = DATA.products.filter((x) => x.slug !== p.slug && x.brand !== p.brand);
        const picks = [...same, ...others].slice(0, 4);
        relatedGrid.innerHTML = picks.map(renderProductCard).join("");
      }
    };

    window._rerenderPage = renderPdp;
    renderPdp();
  }

  /* ================= STORY & CEO MESSAGE (/our-story/ & /about/) ================= */
  function initStory() {
    const timelineEl = document.getElementById("aboutTimeline");
    const ceoRoot = document.getElementById("ceoMessageRoot");
    if (!timelineEl && !ceoRoot) return;

    const renderStory = () => {
      if (timelineEl) {
        timelineEl.innerHTML = DATA.milestones.map((m) => `
          <article class="timeline-card">
            <div class="timeline-year">${m.year}</div>
            <h3>${lang === "ar" ? m.titleAr : m.titleEn}</h3>
            <p>${lang === "ar" ? m.textAr : m.textEn}</p>
          </article>
        `).join("");
      }
      if (ceoRoot) {
        const c = DATA.ceoMessage;
        ceoRoot.innerHTML = `
          <div class="ceo-card">
            <div class="ceo-portrait">
              <img src="${url(c.image)}" alt="${lang === "ar" ? c.titleAr : c.titleEn}" loading="lazy">
            </div>
            <div class="ceo-copy">
              <span class="section-eyebrow">${lang === "ar" ? c.dateAr : c.dateEn}</span>
              <h2 class="section-title">${lang === "ar" ? c.titleAr : c.titleEn}</h2>
              <blockquote class="ceo-quote">${lang === "ar" ? c.originalAr : c.originalEn}</blockquote>
              <p>${lang === "ar" ? c.leadAr : c.leadEn}</p>
              <p>${lang === "ar" ? c.bodyAr : c.bodyEn}</p>
              <a href="${url("blog/ceo-message/")}" class="section-link">${t("story.ceoLink")}</a>
            </div>
          </div>
        `;
      }
    };

    window._rerenderPage = renderStory;
    renderStory();
  }

  /* ================= BLOG INDEX & ARTICLE PAGES (/blog/) ================= */
  function initBlog() {
    const listGrid = document.getElementById("blogListGrid");
    const articleRoot = document.getElementById("blogArticleRoot");
    if (!listGrid && !articleRoot) return;

    const renderBlog = () => {
      if (listGrid) {
        renderBlogCards(listGrid, "blog/");
      }
      if (articleRoot) {
        const slug = articleRoot.dataset.slug;
        const post = DATA.blogPosts.find((x) => x.slug === slug);
        if (!post) return;
        const bc = document.getElementById("articleBreadcrumbTitle");
        if (bc) bc.textContent = lang === "ar" ? post.titleAr : post.titleEn;
        const paras = lang === "ar" ? post.paragraphsAr : post.paragraphsEn;
        articleRoot.innerHTML = `
          <div class="article-meta">
            <span class="pdp-brand-pill">${lang === "ar" ? post.categoryAr : post.categoryEn}</span>
            <span class="article-date">${lang === "ar" ? post.dateAr : post.dateEn}</span>
          </div>
          <h1 class="pdp-title">${lang === "ar" ? post.titleAr : post.titleEn}</h1>
          <div class="article-hero-img">
            <img src="${url(post.image)}" alt="${lang === "ar" ? post.titleAr : post.titleEn}">
          </div>
          <div class="article-body">
            ${paras.map((pr) => `<p>${pr}</p>`).join("")}
          </div>
          <div class="article-foot">
            <a href="${url("blog/")}" class="btn-outline btn-sm">${t("blog.back")}</a>
            <a href="${url("export/")}" class="btn-primary btn-sm">${t("home.exportCta")}</a>
          </div>
        `;
      }
    };

    window._rerenderPage = renderBlog;
    renderBlog();
  }

  /* ================= COMPANY PROFILE & CATALOGUES (/company-profile/) ================= */
  function initProfile() {
    const root = document.getElementById("cataloguesRoot");
    if (!root) return;

    const render = () => {
      root.innerHTML = DATA.catalogues.map((cat) => {
        const title = lang === "ar" ? cat.titleAr : cat.titleEn;
        const msg = lang === "ar"
          ? `مرحباً فريق مجموعة بن الحموي، أرغب بالحصول على النسخة المحدثة وقائمة الأسعار لـ: ${title}`
          : `Hello Ben Al-Hamwi Group Export Desk, please share the latest edition and B2B price list for: ${title}`;
        const waHref = `https://wa.me/${DATA.demoWhatsappNumber}?text=${encodeURIComponent(msg)}`;
        return `
          <article class="catalogue-card">
            <div class="catalogue-cover">
              <img src="${url(cat.image)}" alt="${title}" loading="lazy">
            </div>
            <div class="catalogue-info">
              <span class="pdp-brand-pill">${lang === "ar" ? cat.badgeAr : cat.badgeEn}</span>
              <h2>${title}</h2>
              <p>${lang === "ar" ? cat.descAr : cat.descEn}</p>
              <ul class="catalogue-highlights">
                ${(lang === "ar" ? cat.highlightsAr : cat.highlightsEn).map((h) => `<li>${h}</li>`).join("")}
              </ul>
              <div class="catalogue-note">${lang === "ar" ? cat.originalSizeNoteAr : cat.originalSizeNoteEn}</div>
              <div class="catalogue-actions">
                <a href="${waHref}" target="_blank" rel="noopener" class="btn-wa btn-sm">${t("profile.reqWa")}</a>
                <a href="${url("products/")}" class="btn-secondary btn-sm">${t("profile.browseOnline")}</a>
                <a href="${cat.pdfUrl}" target="_blank" rel="noopener" class="btn-outline btn-sm">${t("profile.openPdf")}</a>
              </div>
            </div>
          </article>
        `;
      }).join("");
    };
    window._rerenderPage = render;
    render();
  }

  /* ================= B2B EXPORT PORTAL & CONTACT PAGE (/export/ & /contact/) ================= */
  function initExportAndContact() {
    const form = document.getElementById("exportForm");
    if (!form) return;

    const types = [
      { id: "agency", ar: "وكالة وتوزيع حصري", en: "Exclusive Agency & Distribution" },
      { id: "export", ar: "استيراد وتصدير دولي (حاويات)", en: "International Container Export" },
      { id: "wholesale", ar: "توزيع وجملة داخل سوريا", en: "Syria Domestic Wholesale" },
      { id: "horeca", ar: "توريد فنادق ومقاهي (HoReCa)", en: "Hotels & Cafes Supply (HoReCa)" }
    ];
    const regions = [
      { ar: "سوريا - دمشق وريفها", en: "Syria - Damascus & Rif Dimashq" },
      { ar: "سوريا - حلب / الساحل / الوسطى", en: "Syria - Aleppo / Coast / Central" },
      { ar: "الإمارات العربية المتحدة", en: "United Arab Emirates" },
      { ar: "جمهورية مصر العربية", en: "Arab Republic of Egypt" },
      { ar: "المملكة العربية السعودية", en: "Saudi Arabia" },
      { ar: "الأردن / العراق / لبنان / تركيا", en: "Jordan / Iraq / Lebanon / Turkey" },
      { ar: "دول الخليج (الكويت / قطر / عُمان / البحرين)", en: "GCC (Kuwait / Qatar / Oman / Bahrain)" },
      { ar: "أوروبا (ألمانيا / السويد / هولندا / أخرى)", en: "Europe (Germany / Sweden / Netherlands / Other)" },
      { ar: "أمريكا الشمالية / أستراليا / أسواق أخرى", en: "North America / Australia / Other Markets" }
    ];
    const volumes = [
      { ar: "طلب جملة تجريبي", en: "Trial Wholesale Order" },
      { ar: "شحنة جزئية / باليتات (LCL)", en: "Palletized / Partial Load (LCL)" },
      { ar: "حاوية 20 قدم (20ft FCL)", en: "20ft Full Container (FCL)" },
      { ar: "حاوية 40 قدم (40ft FCL)", en: "40ft Full Container (FCL)" },
      { ar: "عقد توريد شهري مستمر", en: "Recurring Monthly Supply Contract" }
    ];

    let selectedType = 0;
    let selectedRegion = 0;
    let selectedVolume = 1;
    let selectedBrands = new Set(["hamwi-cafe", "city-cafe"]);

    const typeSel = document.getElementById("expType");
    const regionSel = document.getElementById("expRegion");
    const volumeSel = document.getElementById("expVolume");
    const companyInp = document.getElementById("expCompany");
    const notesInp = document.getElementById("expNotes");
    const brandBox = document.getElementById("expBrands");
    const previewEl = document.getElementById("expPreview");
    const waBtn = document.getElementById("expWaBtn");
    const mailBtn = document.getElementById("expMailBtn");

    const buildText = () => {
      const bNames = DATA.brands
        .filter((b) => selectedBrands.has(b.id))
        .map((b) => (lang === "ar" ? b.nameAr : b.nameEn));
      const company = (companyInp.value || "").trim();
      const notes = (notesInp.value || "").trim();
      const quoteLines = quoteBasket.map((it) => {
        const p = productBySlug(it.slug);
        return p ? `  * ${lang === "ar" ? p.nameAr : p.nameEn} (${it.weight}) x${it.qty}` : null;
      }).filter(Boolean);

      const lines = lang === "ar"
        ? [
            "السادة إدارة التصدير والمبيعات في مجموعة بن الحموي،",
            "أود التقدم باستفسار تجاري بالتفاصيل التالية:",
            `- طبيعة الشراكة: ${types[selectedType].ar}`,
            `- السوق المستهدف: ${regions[selectedRegion].ar}`,
            `- حجم الطلب التقديري: ${volumes[selectedVolume].ar}`,
            `- العلامات المطلوبة: ${bNames.length ? bNames.join("، ") : "كافة علامات المجموعة"}`,
            quoteLines.length ? "- منتجات محددة من سلة التسعير:\n" + quoteLines.join("\n") : null,
            company ? `- اسم الشركة / التاجر: ${company}` : null,
            notes ? `- ملاحظات إضافية: ${notes}` : null,
            "(نموذج استفسار من النسخة التفاعلية المقترحة لموقع مجموعة بن الحموي)"
          ]
        : [
            "Dear Ben Al-Hamwi Group Export & Trade Desk,",
            "Please share wholesale/export quotations for the following inquiry:",
            `- Partnership Type: ${types[selectedType].en}`,
            `- Target Market: ${regions[selectedRegion].en}`,
            `- Estimated Volume: ${volumes[selectedVolume].en}`,
            `- Target Brands: ${bNames.length ? bNames.join(", ") : "Full Portfolio"}`,
            quoteLines.length ? "- Selected Quote List Items:\n" + quoteLines.join("\n") : null,
            company ? `- Company / Buyer: ${company}` : null,
            notes ? `- Notes: ${notes}` : null,
            "(Structured inquiry from the Ben Al-Hamwi Group interactive preview)"
          ];
      return lines.filter(Boolean).join("\n");
    };

    const updatePreview = () => {
      const msg = buildText();
      previewEl.textContent = msg;
      waBtn.href = `https://wa.me/${DATA.demoWhatsappNumber}?text=${encodeURIComponent(msg)}`;
      const subject = lang === "ar"
        ? `طلب تصدير / وكالة تجارية: ${regions[selectedRegion].ar}`
        : `Export & Distribution Inquiry: ${regions[selectedRegion].en}`;
      mailBtn.href = `mailto:${DATA.officialEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(msg)}`;
    };
    window._syncExportPreview = updatePreview;

    const renderControls = () => {
      typeSel.innerHTML = types.map((it, i) => `<option value="${i}" ${i === selectedType ? "selected" : ""}>${lang === "ar" ? it.ar : it.en}</option>`).join("");
      regionSel.innerHTML = regions.map((it, i) => `<option value="${i}" ${i === selectedRegion ? "selected" : ""}>${lang === "ar" ? it.ar : it.en}</option>`).join("");
      volumeSel.innerHTML = volumes.map((it, i) => `<option value="${i}" ${i === selectedVolume ? "selected" : ""}>${lang === "ar" ? it.ar : it.en}</option>`).join("");

      brandBox.innerHTML = DATA.brands.map((b) => {
        const checked = selectedBrands.has(b.id);
        return `
          <label class="brand-check ${checked ? "checked" : ""}">
            <input type="checkbox" value="${b.id}" ${checked ? "checked" : ""}>
            <span>${lang === "ar" ? b.nameAr : b.nameEn}</span>
          </label>
        `;
      }).join("");

      brandBox.querySelectorAll("input[type='checkbox']").forEach((cb) => {
        cb.addEventListener("change", () => {
          if (cb.checked) selectedBrands.add(cb.value);
          else selectedBrands.delete(cb.value);
          cb.closest("label").classList.toggle("checked", cb.checked);
          updatePreview();
        });
      });

      const socialDir = document.getElementById("socialDirectory");
      if (socialDir) {
        socialDir.innerHTML = DATA.socialChannels.map((ch) => `
          <a href="${ch.url}" target="_blank" rel="noopener" class="social-dir-card">
            <span>${lang === "ar" ? ch.labelAr : ch.labelEn}</span>
            <span class="ltr">&nearr;</span>
          </a>
        `).join("");
      }

      updatePreview();
    };

    typeSel.addEventListener("change", () => { selectedType = Number(typeSel.value); updatePreview(); });
    regionSel.addEventListener("change", () => { selectedRegion = Number(regionSel.value); updatePreview(); });
    volumeSel.addEventListener("change", () => { selectedVolume = Number(volumeSel.value); updatePreview(); });
    companyInp.addEventListener("input", updatePreview);
    notesInp.addEventListener("input", updatePreview);
    waBtn.addEventListener("click", () => {
      trackMetaLead({ contentName: "B2B Export Configurator", category: "Export_Portal", channel: "whatsapp" });
    });

    // Contact page tabs + general form wiring
    document.querySelectorAll("[data-contact-tab]").forEach((tabBtn) => {
      tabBtn.addEventListener("click", () => {
        const target = tabBtn.dataset.contactTab;
        document.querySelectorAll("[data-contact-tab]").forEach((b) => {
          const active = b.dataset.contactTab === target;
          b.classList.toggle("active", active);
          b.setAttribute("aria-selected", String(active));
        });
        const expPane = document.getElementById("contactExportPane");
        const genPane = document.getElementById("contactGeneralPane");
        if (expPane) expPane.hidden = target !== "export";
        if (genPane) genPane.hidden = target !== "general";
      });
    });

    const genName = document.getElementById("genName");
    const genCountry = document.getElementById("genCountry");
    const genMsg = document.getElementById("genMsg");
    const genWa = document.getElementById("genWaBtn");
    const genMail = document.getElementById("genMailBtn");
    const updateGenLinks = () => {
      if (!genWa || !genMail) return;
      const body = [
        lang === "ar" ? "مرحباً مجموعة بن الحموي،" : "Hello Ben Al-Hamwi Group,",
        genName && genName.value ? `${lang === "ar" ? "الاسم" : "Name"}: ${genName.value}` : null,
        genCountry && genCountry.value ? `${lang === "ar" ? "الدولة" : "Country"}: ${genCountry.value}` : null,
        genMsg && genMsg.value ? `${lang === "ar" ? "الرسالة" : "Message"}: ${genMsg.value}` : null
      ].filter(Boolean).join("\n");
      genWa.href = `https://wa.me/${DATA.demoWhatsappNumber}?text=${encodeURIComponent(body)}`;
      genMail.href = `mailto:${DATA.officialEmail}?subject=${encodeURIComponent(lang === "ar" ? "استفسار عام - موقع بن الحموي" : "General Inquiry - Hamwi Website")}&body=${encodeURIComponent(body)}`;
    };
    if (genName) {
      [genName, genCountry, genMsg].forEach((el) => el && el.addEventListener("input", updateGenLinks));
      updateGenLinks();
    }

    window._rerenderPage = renderControls;
    renderControls();
  }

  /* ================= GLOBAL EVENTS ================= */
  document.addEventListener("click", (e) => {
    const waBtn = e.target.closest("[data-quick-wa]");
    if (waBtn) {
      const p = productBySlug(waBtn.getAttribute("data-quick-wa"));
      if (p) openProductWa(p);
      return;
    }
    const qBtn = e.target.closest("[data-add-quote]");
    if (qBtn) {
      addToQuote(qBtn.getAttribute("data-add-quote"));
    }
  });

  const hdrQuoteBtn = document.getElementById("headerQuoteBtn");
  const fltOpenBtn = document.getElementById("quoteFloatOpenBtn");
  const qCloseBtn = document.getElementById("quoteCloseBtn");
  const qOverlay = document.getElementById("quoteOverlay");
  if (hdrQuoteBtn) hdrQuoteBtn.addEventListener("click", openQuoteDrawer);
  if (fltOpenBtn) fltOpenBtn.addEventListener("click", openQuoteDrawer);
  if (qCloseBtn) qCloseBtn.addEventListener("click", closeQuoteDrawer);
  if (qOverlay) qOverlay.addEventListener("click", closeQuoteDrawer);

  const langBtn = document.getElementById("langToggle");
  if (langBtn) {
    langBtn.addEventListener("click", () => {
      lang = lang === "ar" ? "en" : "ar";
      localStorage.setItem("hamwi_lang", lang);
      applyStaticI18n();
      renderQuoteUI();
      if (typeof window._rerenderPage === "function") window._rerenderPage();
    });
  }

  const menuBtn = document.getElementById("mobileMenuBtn");
  const drawer = document.getElementById("mobileDrawer");
  if (menuBtn && drawer) {
    menuBtn.addEventListener("click", () => {
      const open = drawer.classList.toggle("open");
      menuBtn.setAttribute("aria-expanded", String(open));
    });
  }

  applyStaticI18n();
  renderQuoteUI();
  initHome();
  initBrandsPage();
  initCatalog();
  initPdp();
  initStory();
  initBlog();
  initProfile();
  initExportAndContact();
})();
