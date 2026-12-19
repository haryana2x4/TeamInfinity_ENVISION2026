/* ==========================================================================
   StrikeSense PS08 (v4 CRUSH Edition) — Application Shell & Tab Controller
   Zero network requests; works identically from file:// and 127.0.0.1:8000.
   ========================================================================== */
(function (root) {
  "use strict";

  function boot() {
    var bundle = root.STRIKESENSE;
    var container = document.getElementById("screen-root");
    if (!bundle) {
      if (container) {
        container.innerHTML =
          '<div class="card"><h2>Data Bundle Missing</h2>' +
          "<p>Run <code>python ai/run_all.py</code> to build <code>docs/data/bundle.js</code>, then refresh this page.</p></div>";
      }
      return;
    }

    var st = root.StrikeState.state;
    root.StrikeState.initDefaultsFromBundle(bundle);
    root.StrikeSky.initSky();
    root.StrikeReceipts.initReceipts();
    root.StrikeMascot.initMascot();
    root.StrikePresenter.initPresenter();

    // Restore Calm mode preference safely
    try {
      if (localStorage.getItem("strikesense_calm") === "1") {
        st.calmMode = true;
        root.StrikeSky.setCalmMode(true);
      }
    } catch (e) {}

    // Wire topbar controls
    var calmBtn = document.getElementById("btn-calm");
    var recBtn = document.getElementById("btn-receipt-mode");
    var tourBtn = document.getElementById("btn-tour");

    function syncTopControls() {
      if (calmBtn) calmBtn.setAttribute("aria-pressed", String(st.calmMode));
      if (recBtn) recBtn.setAttribute("aria-pressed", String(st.receiptMode));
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
    if (tourBtn) {
      tourBtn.addEventListener("click", function () {
        root.StrikePresenter.maybeStartTour(true);
      });
    }

    // UI-2: Wire Mobile "More" bottom sheet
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

    // Update active nav highlight (both desktop topbar & mobile bottom bar)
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
    }

    function renderCurrent() {
      root.StrikeReceipts.closePopover();
      closeMoreSheet();
      var r = st.route;
      syncNav(r);
      if (r !== "lab" && root.StrikeLabScreen && root.StrikeLabScreen.stopLab) {
        root.StrikeLabScreen.stopLab();
      }
      if (r !== "dash" && root.StrikeMurmuration) {
        root.StrikeMurmuration.stopYearFlight();
      }
      if (r === "dash") root.StrikeDashboardScreen.renderDashboard(container, bundle, st, renderCurrent);
      else if (r === "radar") root.StrikeRadarScreen.renderRadar(container, bundle, st, renderCurrent);
      else if (r === "sim") root.StrikeSimulatorScreen.renderSimulator(container, bundle, st, renderCurrent);
      else if (r === "lab") root.StrikeLabScreen.renderLab(container, bundle, st, renderCurrent);
      else if (r === "play") root.StrikeGameScreen.renderGame(container, bundle, st, renderCurrent);
      else if (r === "about") root.StrikeAboutScreen.renderAbout(container, bundle, st, renderCurrent);
      else if (r === "verdict") root.StrikeVerdictScreen.renderVerdict(container, bundle, st, renderCurrent);
    }

    root.StrikeRouter.onRoute(renderCurrent);
    root.StrikeRouter.start(bundle, st);

    // Populate footer build metadata with receipts
    var footMeta = document.getElementById("footer-meta");
    if (footMeta) {
      footMeta.innerHTML =
        "Built from " + root.StrikeReceipts.num(root.StrikeCharts.fmtInt(bundle.meta.rows_total), "meta.audit") +
        " SHA-256 verified FAA rows · Zero network requests · Press <strong>P</strong> for Presenter Mode";
    }

    // First-visit onboarding tour (skipped automatically if localStorage flag set)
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
