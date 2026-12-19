/* ==========================================================================
   StrikeSense PS08 — Presenter Mode (P / Esc) & 4-Step Onboarding Tour
   ========================================================================== */
(function (root) {
  "use strict";

  var STEPS = [
    { label: "1. Dashboard & Year Flight", hash: "#dash", cue: "Play 20s Year Flight, show Murmuration flock, S1 Receipts & S2 Fog" },
    { label: "2. Radar (KDEN)", hash: "#radar?a=KDEN&y=2025", cue: "Show v4 Champion, AI-2 Rank/Surprise, AI-3 Expected Count, S3 & S4" },
    { label: "3. Simulator", hash: "#sim?a=KDEN", cue: "Show ImpactNet species vs airport effect, dual-era rates & live flock" },
    { label: "4. Model Arena & Lab", hash: "#lab", cue: "Show honest 7-model Arena, 3 slices, Lift curve & live neural weights" },
    { label: "5. Play", hash: "#play", cue: "Beat the AI round-by-round with streak & Blind Mode" },
    { label: "6. About", hash: "#about", cue: "Show live G6+G18 Parity PASS & S5 Break-It Mode" },
    { label: "7. Verdict", hash: "#verdict", cue: "Conclude the data & limitations with Copy/Print" },
  ];

  var barEl = null;
  var activeIdx = 0;

  function renderPresenterBar() {
    if (barEl) { barEl.remove(); barEl = null; }
    if (!root.StrikeState.state.presenterMode) return;

    barEl = document.createElement("div");
    barEl.className = "presenter-bar no-print";
    barEl.setAttribute("role", "navigation");
    barEl.setAttribute("aria-label", "90-second presenter mode route");

    var html = '<strong style="font-size:12px;color:var(--accent);padding:0 6px;">90s Presenter</strong>';
    for (var i = 0; i < STEPS.length; i++) {
      html += '<a class="presenter-step' + (i === activeIdx ? " active" : "") + '" href="' + STEPS[i].hash + '" data-pidx="' + i + '">' + STEPS[i].label + "</a>";
    }
    html += '<button type="button" class="presenter-step" id="exit-presenter-btn" title="Exit Presenter Mode (Esc)">Esc \u2715</button>';
    barEl.innerHTML = html;
    document.body.appendChild(barEl);

    var links = barEl.querySelectorAll("[data-pidx]");
    for (var k = 0; k < links.length; k++) {
      links[k].addEventListener("click", function (ev) {
        activeIdx = parseInt(ev.currentTarget.getAttribute("data-pidx"), 10);
        renderPresenterBar();
      });
    }
    var ex = barEl.querySelector("#exit-presenter-btn");
    if (ex) {
      ex.addEventListener("click", function () {
        root.StrikeState.state.presenterMode = false;
        renderPresenterBar();
      });
    }
  }

  function initPresenter() {
    document.addEventListener("keydown", function (ev) {
      var tag = ev.target && ev.target.tagName ? ev.target.tagName.toLowerCase() : "";
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      if (ev.key === "p" || ev.key === "P") {
        root.StrikeState.state.presenterMode = !root.StrikeState.state.presenterMode;
        renderPresenterBar();
      } else if (ev.key === "Escape" && root.StrikeState.state.presenterMode) {
        root.StrikeState.state.presenterMode = false;
        renderPresenterBar();
      }
    });
  }

  /* 4-Step Onboarding Tour (first visit only via localStorage, skip anytime) */
  var TOUR_STEPS = [
    {
      title: "1 / 4 · Instant Interactive Dashboard",
      body: "Filter 35+ years of verified FAA wildlife strike records by year, state, species group, or damage level with zero server calls. Every KPI and chart recomputes live in your browser.",
    },
    {
      title: "2 / 4 · S1 Evidence Receipts & S2 Fog of the Unknown",
      body: "Click any number (or toggle Receipt Mode in the top bar) to see the exact bundle field, Python function, denominator, and formula behind it. The sky haze visually shows how much data is unknown.",
    },
    {
      title: "3 / 4 · Real Browser AI: RadarNet & ImpactNet",
      body: "Switch to Radar to scrub the S3 Time Machine (2000–2026) and read S4 Devil's Advocate arguments for and against each risk estimate — or use Simulator to test any wildlife species.",
    },
    {
      title: "4 / 4 · Honest Decision Support & Presenter Mode",
      body: "Every estimate is strictly decision support from voluntarily reported records. Press P anytime for the 90-second judge presenter bar, or toggle Calm Mode to freeze the sky.",
    },
  ];

  function maybeStartTour(force) {
    try {
      if (!force && localStorage.getItem("strikesense_tour_done") === "1") return;
    } catch (e) {
      if (!force) return;
    }

    var idx = 0;
    var backdrop = document.createElement("div");
    backdrop.className = "tour-backdrop no-print";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-label", "Welcome Tour");

    function closeTour() {
      try { localStorage.setItem("strikesense_tour_done", "1"); } catch (e) {}
      backdrop.remove();
    }

    function paint() {
      var step = TOUR_STEPS[idx];
      backdrop.innerHTML =
        '<div class="tour-modal">' +
        '<div style="font-size:12px;font-weight:800;color:var(--accent);text-transform:uppercase;margin-bottom:6px;">StrikeSense Quick Tour</div>' +
        '<h3 style="margin:0 0 10px;font-size:20px;">' + step.title + "</h3>" +
        '<p style="margin:0 0 18px;color:var(--text-secondary);">' + step.body + "</p>" +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">' +
        '<button type="button" class="btn btn-sm" id="tour-skip">Skip Tour</button>' +
        '<div style="display:flex;gap:8px;">' +
        (idx > 0 ? '<button type="button" class="btn btn-sm" id="tour-prev">Back</button>' : "") +
        '<button type="button" class="btn btn-primary btn-sm" id="tour-next">' + (idx === TOUR_STEPS.length - 1 ? "Start Exploring" : "Next \u2192") + "</button>" +
        "</div></div></div>";
      backdrop.querySelector("#tour-skip").addEventListener("click", closeTour);
      var pb = backdrop.querySelector("#tour-prev");
      if (pb) pb.addEventListener("click", function () { idx--; paint(); });
      backdrop.querySelector("#tour-next").addEventListener("click", function () {
        if (idx === TOUR_STEPS.length - 1) closeTour();
        else { idx++; paint(); }
      });
    }

    document.body.appendChild(backdrop);
    paint();
  }

  root.StrikePresenter = {
    initPresenter: initPresenter,
    maybeStartTour: maybeStartTour,
  };
})(window);
