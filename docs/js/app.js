/* ==========================================================================
   StrikeSense PS08 — Application Shell & Tab Controller (docs/js/app.js)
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
    var presBtn = document.getElementById("btn-presenter");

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
    if (presBtn) {
      presBtn.addEventListener("click", function () {
        st.presenterMode = !st.presenterMode;
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "p" }));
        st.presenterMode = !st.presenterMode; // toggle cleanly via event
      });
    }

    // Update active nav tab highlight
    function syncNav(route) {
      var tabs = document.querySelectorAll(".nav-tab[data-route]");
      for (var i = 0; i < tabs.length; i++) {
        var isAct = tabs[i].getAttribute("data-route") === route;
        if (isAct) tabs[i].setAttribute("aria-current", "page");
        else tabs[i].removeAttribute("aria-current");
      }
    }

    function renderCurrent() {
      root.StrikeReceipts.closePopover();
      var r = st.route;
      syncNav(r);
      if (r !== "lab" && root.StrikeLabScreen && root.StrikeLabScreen.stopLab) {
        root.StrikeLabScreen.stopLab();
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
