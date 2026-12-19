/* ==========================================================================
   StrikeSense PS08 (v6 FIELD GUIDE x FLIGHT DECK) — Presenter Bar & Gentle Welcome
   ========================================================================== */
(function (root) {
  "use strict";

  var STEPS = [
    { label: "1. Dashboard", hash: "#dash" },
    { label: "2. Radar", hash: "#radar?a=KDEN&y=2025" },
    { label: "3. Simulator", hash: "#sim?a=KDEN" },
    { label: "4. Lab & Arena", hash: "#lab" },
    { label: "5. Play", hash: "#play" },
    { label: "6. About", hash: "#about" },
    { label: "7. Verdict", hash: "#verdict" },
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

    var html = '<strong style="font-size:12px;color:var(--accent);padding:0 6px;">Presenter</strong>';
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

  /* D6 Gentle First-Run Welcome (explains cleaner hover-dot receipts, themes & tour) */
  var WELCOME_STEPS = [
    {
      title: "Welcome to StrikeSense · Field Guide × Flight Deck",
      body: "Explore decades of verified FAA wildlife strike records completely offline. Everything on screen is computed from the four SHA-256 locked files — zero placeholder numbers, zero external calls.",
    },
    {
      title: "Quiet Evidence Receipts Behind Every Number",
      body: "Numbers stay clean by default. Hover or focus any figure to see a quiet dot and open its exact bundle field and formula, or turn on Receipts in the top bar to outline every verified number at once.",
    },
    {
      title: "Day Paper & Dusk Night Shift",
      body: "Switch between warm Day Paper and deep Dusk Night Shift in the top bar, tap Decode METAR to read the scope in plain words, or press Calm to freeze the live bird murmuration.",
    },
    {
      title: "Honest Decision Support & Presenter Mode",
      body: "Radar and Simulator show calibrated probabilities alongside uncertainty intervals and Devil's Advocate drivers. Press P anytime for the 90-second presenter bar.",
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
    backdrop.setAttribute("aria-label", "Welcome guide");

    function closeTour() {
      try { localStorage.setItem("strikesense_tour_done", "1"); } catch (e) {}
      backdrop.remove();
    }

    function paint() {
      var step = WELCOME_STEPS[idx];
      backdrop.innerHTML =
        '<div class="tour-modal">' +
        '<div class="screen-eyebrow" style="margin-bottom:6px;">Field Guide Welcome · ' + (idx + 1) + " of " + WELCOME_STEPS.length + "</div>" +
        '<h3 style="margin:0 0 10px;font-family:var(--font-serif);font-size:20px;">' + step.title + "</h3>" +
        '<p style="margin:0 0 18px;color:var(--text-secondary);">' + step.body + "</p>" +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">' +
        '<button type="button" class="btn btn-sm" id="tour-skip">Skip Welcome</button>' +
        '<div style="display:flex;gap:8px;">' +
        (idx > 0 ? '<button type="button" class="btn btn-sm" id="tour-prev">Back</button>' : "") +
        '<button type="button" class="btn btn-primary btn-sm" id="tour-next">' + (idx === WELCOME_STEPS.length - 1 ? "Start Exploring" : "Next \u2192") + "</button>" +
        "</div></div></div>";
      backdrop.querySelector("#tour-skip").addEventListener("click", closeTour);
      var pb = backdrop.querySelector("#tour-prev");
      if (pb) pb.addEventListener("click", function () { idx--; paint(); });
      backdrop.querySelector("#tour-next").addEventListener("click", function () {
        if (idx === WELCOME_STEPS.length - 1) closeTour();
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
