/* ==========================================================================
   StrikeSense PS08 (v6 FIELD GUIDE x FLIGHT DECK) — Shell, Themes & Sober Mode
   Zero network requests; works identically from file:// and 127.0.0.1:8000.
   ========================================================================== */
(function (root) {
  "use strict";

  function detectInitialTheme() {
    try {
      var saved = localStorage.getItem("strikesense_theme");
      if (saved === "day" || saved === "dusk") return saved;
    } catch (e) {}
    if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      return "dusk";
    }
    return "day";
  }

  function boot() {
    var bundle = root.STRIKESENSE;
    var container = document.getElementById("screen-root");
    if (!bundle) {
      if (container) {
        container.innerHTML =
          '<div class="card"><div class="error-state"><strong>Data bundle missing.</strong> ' +
          "Run <code>python ai/run_all.py</code> to generate <code>docs/data/bundle.js</code>, then refresh this page.</div></div>";
      }
      return;
    }

    var st = root.StrikeState.state;
    st.theme = detectInitialTheme();
    root.StrikeState.initDefaultsFromBundle(bundle);
    root.StrikeSky.setTheme(st.theme);
    root.StrikeSky.initSky();
    root.StrikeReceipts.initReceipts();
    root.StrikeMascot.initMascot();
    root.StrikePresenter.initPresenter();

    // Central Sober Mode controller (Section 4)
    root.StrikeSober = {
      setSober: function (on, reason) {
        st.soberMode = Boolean(on);
        st.soberReason = on ? (reason || "Human-harm and serious-injury records") : "";
        document.body.classList.toggle("sober-mode", st.soberMode);
        document.body.setAttribute("data-sober", String(st.soberMode));
        root.StrikeSky.setSoberMode(st.soberMode);
        root.StrikeMascot.setSoberMode(st.soberMode);
      },
      isSober: function () { return Boolean(st.soberMode); },
    };

    // Restore Calm mode safely
    try {
      if (localStorage.getItem("strikesense_calm") === "1") {
        st.calmMode = true;
        root.StrikeSky.setCalmMode(true);
      }
    } catch (e) {}

    // Wire 3 clean topbar controls: Receipts, Calm, Theme
    var calmBtn = document.getElementById("btn-calm");
    var recBtn = document.getElementById("btn-receipt-mode");
    var themeBtn = document.getElementById("btn-theme");
    var metarBtn = document.getElementById("metar-expand-btn");
    var metarPlain = document.getElementById("metar-plain");

    function syncTopControls() {
      if (calmBtn) calmBtn.setAttribute("aria-pressed", String(st.calmMode));
      if (recBtn) recBtn.setAttribute("aria-pressed", String(st.receiptMode));
      if (themeBtn) {
        var isDusk = st.theme === "dusk";
        themeBtn.setAttribute("aria-pressed", String(isDusk));
        themeBtn.textContent = isDusk ? "Dusk" : "Day";
        themeBtn.title = isDusk ? "Switch to Day Paper theme" : "Switch to Dusk Night Shift theme";
      }
    }
    syncTopControls();

    if (calmBtn) {
      calmBtn.addEventListener("click", function () {
        st.calmMode = !st.calmMode;
        root.StrikeSky.setCalmMode(st.calmMode);
        try { localStorage.setItem("strikesense_calm", st.calmMode ? "1" : "0"); } catch (e) {}
        syncTopControls();
      });
    }
    if (recBtn) {
      recBtn.addEventListener("click", function () {
        st.receiptMode = !st.receiptMode;
        root.StrikeReceipts.setReceiptMode(st.receiptMode);
        syncTopControls();
      });
    }
    var themeSwitchTimer = null;
    if (themeBtn) {
      themeBtn.addEventListener("click", function () {
        document.documentElement.classList.add("theme-switching");
        if (themeSwitchTimer) clearTimeout(themeSwitchTimer);
        st.theme = st.theme === "dusk" ? "day" : "dusk";
        root.StrikeSky.setTheme(st.theme);
        try { localStorage.setItem("strikesense_theme", st.theme); } catch (e) {}
        syncTopControls();
        themeSwitchTimer = setTimeout(function () {
          document.documentElement.classList.remove("theme-switching");
        }, 320);
      });
    }
    if (metarBtn && metarPlain) {
      metarBtn.addEventListener("click", function () {
        st.metarExpanded = !st.metarExpanded;
        if (st.metarExpanded && root.StrikeMascot && root.StrikeMascot.closeMascot) {
          root.StrikeMascot.closeMascot();
        }
        metarPlain.hidden = !st.metarExpanded;
        metarBtn.setAttribute("aria-expanded", String(st.metarExpanded));
        metarBtn.textContent = st.metarExpanded ? "Hide Plain Words" : "Decode METAR";
      });
    }

    // Wire Mobile More bottom sheet
    var moreBtn = document.getElementById("btn-mobile-more");
    var moreSheet = document.getElementById("mobile-more-sheet");
    var moreClose = document.getElementById("btn-mobile-more-close");
    var mobTour = document.getElementById("btn-mobile-tour");
    var mobPres = document.getElementById("btn-mobile-presenter");

    function closeMoreSheet() {
      if (moreSheet) moreSheet.hidden = true;
      if (moreBtn) moreBtn.setAttribute("aria-expanded", "false");
    }
    if (moreBtn && moreSheet) {
      moreBtn.addEventListener("click", function () {
        var open = moreSheet.hidden;
        moreSheet.hidden = !open;
        moreBtn.setAttribute("aria-expanded", String(open));
      });
    }
    if (moreClose) moreClose.addEventListener("click", closeMoreSheet);
    if (mobTour) mobTour.addEventListener("click", function () { closeMoreSheet(); root.StrikePresenter.maybeStartTour(true); });
    if (mobPres) mobPres.addEventListener("click", function () { closeMoreSheet(); document.dispatchEvent(new KeyboardEvent("keydown", { key: "p" })); });
    if (moreSheet) {
      var sheetLinks = moreSheet.querySelectorAll("a[data-route]");
      for (var sl = 0; sl < sheetLinks.length; sl++) {
        sheetLinks[sl].addEventListener("click", closeMoreSheet);
      }
    }

    // Baseline METAR cache for non-dashboard tabs
    var baselineAgg = root.StrikeStats.aggregateDashboard(bundle, {
      yearMin: 1990, yearMax: 2025, include2026: false, states: [], groups: [], damages: [],
    });

    var navInkBar = document.getElementById("nav-ink-bar");
    function syncNavInkBar() {
      if (!navInkBar) return;
      var activeTab = document.querySelector('.nav-tabs .nav-tab[aria-current="page"]');
      if (!activeTab || activeTab.offsetWidth === 0) {
        navInkBar.style.opacity = "0";
        return;
      }
      var inset = 10;
      var w = Math.max(16, activeTab.offsetWidth - inset * 2);
      var x = activeTab.offsetLeft + inset;
      navInkBar.style.transform = "translateX(" + x + "px) scaleX(" + w + ")";
      navInkBar.style.opacity = "1";
    }
    window.addEventListener("resize", syncNavInkBar);

    function syncNav(route) {
      var tabs = document.querySelectorAll(".nav-tab[data-route], .m-tab[data-route]");
      for (var i = 0; i < tabs.length; i++) {
        var isAct = tabs[i].getAttribute("data-route") === route;
        if (isAct) tabs[i].setAttribute("aria-current", "page");
        else tabs[i].removeAttribute("aria-current");
      }
      if (moreBtn) {
        var inMore = route === "about" || route === "verdict";
        if (inMore) moreBtn.setAttribute("aria-current", "page");
        else moreBtn.removeAttribute("aria-current");
      }
      if (typeof requestAnimationFrame === "function") {
        requestAnimationFrame(syncNavInkBar);
      } else {
        syncNavInkBar();
      }
    }

    var lastRenderedRoute = "";

    function applyRouteMotion(rootEl, isRouteChange) {
      if (!rootEl) return;
      rootEl.classList.remove("route-enter");
      if (!isRouteChange) return;
      var cards = rootEl.querySelectorAll(".fd-kpi-strip, .fd-ctrl-shell, .card-enter, .fd-panel");
      for (var ci = 0; ci < cards.length; ci++) {
        cards[ci].style.setProperty("--stagger", String(Math.min(ci, 5)));
      }
      // Trigger clean CSS choreography on route navigation (GPU-only, 0 CLS)
      void rootEl.offsetWidth;
      rootEl.classList.add("route-enter");
    }

    function renderCurrent() {
      root.StrikeReceipts.closePopover();
      closeMoreSheet();
      var r = st.route;
      var routeChanged = r !== lastRenderedRoute;
      lastRenderedRoute = r;
      syncNav(r);
      root.StrikeSky.setFocusDim(true);
      if (r !== "lab" && root.StrikeLabScreen && root.StrikeLabScreen.stopLab) {
        root.StrikeLabScreen.stopLab();
      }
      if (r !== "dash" && root.StrikeMurmuration) {
        root.StrikeMurmuration.stopYearFlight();
      }
      // Refresh baseline METAR on non-dash routes; reset sober mode only on route transitions
      if (r !== "dash") {
        if (routeChanged) root.StrikeSober.setSober(false, "");
        root.StrikeSky.renderMetar(bundle, baselineAgg.kpis, "1990-2025", "Complete archive baseline");
      }
      if (r === "dash") root.StrikeDashboardScreen.renderDashboard(container, bundle, st, renderCurrent);
      else if (r === "radar") root.StrikeRadarScreen.renderRadar(container, bundle, st, renderCurrent);
      else if (r === "sim") root.StrikeSimulatorScreen.renderSimulator(container, bundle, st, renderCurrent);
      else if (r === "lab") root.StrikeLabScreen.renderLab(container, bundle, st, renderCurrent);
      else if (r === "play") root.StrikeGameScreen.renderGame(container, bundle, st, renderCurrent);
      else if (r === "about") root.StrikeAboutScreen.renderAbout(container, bundle, st, renderCurrent);
      else if (r === "verdict") root.StrikeVerdictScreen.renderVerdict(container, bundle, st, renderCurrent);
      applyRouteMotion(container, routeChanged);
    }

    root.StrikeRouter.onRoute(renderCurrent);
    root.StrikeRouter.start(bundle, st);

    var footMeta = document.getElementById("footer-meta");
    if (footMeta) {
      footMeta.innerHTML =
        "Built from " + root.StrikeReceipts.num(root.StrikeCharts.fmtInt(bundle.meta.rows_total), "meta.audit") +
        " SHA-256 verified FAA rows · Zero network requests · Press <strong>P</strong> for Presenter Mode";
    }

    setTimeout(function () {
      root.StrikePresenter.maybeStartTour(false);
    }, 350);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})(window);
