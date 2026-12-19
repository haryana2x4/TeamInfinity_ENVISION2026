/* ==========================================================================
   StrikeSense PS08 (v6 FIELD GUIDE x FLIGHT DECK) — Sky, Theme & METAR Bridge
   Connects screens to the Murmuration canvas (real civil-twilight Day/Dusk
   palettes + focus dimming + Sober Mode) and renders the D1 METAR status line.
   ========================================================================== */
(function (root) {
  "use strict";

  var calmMode = false;
  var soberMode = false;
  var currentTheme = "day";
  var initialized = false;
  var lastMetar = null;

  function initSky() {
    if (initialized) return;
    initialized = true;
    var canvas = document.getElementById("sky-canvas");
    if (canvas && root.StrikeMurmuration && root.STRIKESENSE) {
      root.StrikeMurmuration.init(canvas, root.STRIKESENSE);
      if (root.StrikeMurmuration.setTheme) {
        root.StrikeMurmuration.setTheme(currentTheme);
      }
    }
  }

  function setTheme(theme) {
    currentTheme = theme === "dusk" ? "dusk" : "day";
    document.documentElement.setAttribute("data-theme", currentTheme);
    if (root.StrikeMurmuration && root.StrikeMurmuration.setTheme) {
      root.StrikeMurmuration.setTheme(currentTheme);
    }
  }

  function setSoberMode(on) {
    soberMode = Boolean(on);
    if (root.StrikeMurmuration && root.StrikeMurmuration.setSoberMode) {
      root.StrikeMurmuration.setSoberMode(soberMode);
    }
    if (lastMetar) {
      renderMetar(lastMetar.bundle, lastMetar.kpis, lastMetar.yearLabel, lastMetar.scopeNote);
    }
  }

  function setFocusDim(dimmed) {
    document.body.classList.toggle("sky-window-open", !dimmed);
    if (root.StrikeMurmuration && root.StrikeMurmuration.setFocusDim) {
      root.StrikeMurmuration.setFocusDim(Boolean(dimmed));
    }
  }

  function setSkyState(opts) {
    if (!opts) return;
    var p = typeof opts.prob === "number" && isFinite(opts.prob) ? Math.max(0, Math.min(1, opts.prob)) : 0.25;
    var band = opts.band || (p < 0.33 ? "LOW" : (p < 0.67 ? "MODERATE" : "HIGH"));
    var haze = typeof opts.haze === "number" && isFinite(opts.haze) ? Math.max(0, Math.min(1, opts.haze)) : 0.35;

    if (root.StrikeMurmuration) {
      var form = opts.formation || null;
      if (form) {
        root.StrikeMurmuration.setFormation(form, {
          prob: p,
          band: band,
          haze: haze,
          stateCode: opts.stateCode,
          airportId: opts.airportId,
          speciesGroupIdx: opts.speciesGroupIdx,
          speciesName: opts.speciesName,
          training: opts.training,
          epoch: opts.epoch,
          loss: opts.loss,
        });
      } else {
        root.StrikeMurmuration.setCalmFormation({ prob: p, band: band, haze: haze });
      }
    }
  }

  /* D1 METAR Status Line — computed values, each receipted, expands to plain words */
  function renderMetar(bundle, kpis, yearLabel, scopeNote) {
    var codeEl = document.getElementById("metar-code");
    var plainEl = document.getElementById("metar-plain");
    if (!codeEl || !bundle || !kpis || !root.StrikeReceipts || !root.StrikeCharts) return;

    lastMetar = { bundle: bundle, kpis: kpis, yearLabel: yearLabel, scopeNote: scopeNote };
    var R = root.StrikeReceipts;
    var C = root.StrikeCharts;
    var dmgTxt = kpis.dmgShare !== null && kpis.dmgShare !== undefined ? (kpis.dmgShare * 100).toFixed(1) : "0.0";
    var unkTxt = kpis.unkDmgShare !== null && kpis.unkDmgShare !== undefined ? (kpis.unkDmgShare * 100).toFixed(1) : "0.0";
    var yrLbl = yearLabel || "1990-2025";

    var cleanNote = scopeNote || "";
    var normYr = yrLbl.replace(/[\u2013\u2014-]/g, "-");
    var normNote = cleanNote.replace(/[\u2013\u2014-]/g, "-");
    var scopeSuffix = "";
    if (!cleanNote || normNote === normYr) {
      scopeSuffix = " (complete archive baseline)";
    } else {
      scopeSuffix = " (" + R.escHtml(cleanNote) + ")";
    }

    codeEl.innerHTML =
      '<span class="metar-pair"><span class="metar-tag">STRK</span> ' +
      R.num(yrLbl, "meta.audit", "Active calendar year span", cleanNote || "Complete 1990-2025 archive") + "</span>" +
      '<span class="metar-sep" aria-hidden="true">|</span>' +
      '<span class="metar-pair">REPORTS ' + R.num(C.fmtInt(kpis.reports), "kpi.reports", "Matching FAA strike reports", cleanNote) + "</span>" +
      '<span class="metar-sep" aria-hidden="true">|</span>' +
      '<span class="metar-pair">DMG ' + R.num(dmgTxt, "kpi.dmg_share", "Damaging % of known-damage reports", cleanNote) + "</span>" +
      '<span class="metar-sep" aria-hidden="true">|</span>' +
      '<span class="metar-pair">UNK ' + R.num(unkTxt, "kpi.unk_dmg", "Blank damage code U % (sky haze)", cleanNote) + "</span>" +
      '<span class="metar-sep" aria-hidden="true">|</span>' +
      '<span class="metar-pair">AP ' + R.num(C.fmtInt(kpis.airportsReporting), "kpi.airports", "Tracked airfields reporting", cleanNote) + "</span>" +
      (soberMode ? '<span class="metar-sep" aria-hidden="true">|</span><span class="metar-sober-pill">SOBER</span>' : "");

    if (plainEl) {
      plainEl.innerHTML =
        "Current scope covers <strong>" + R.escHtml(yrLbl) + "</strong>" + scopeSuffix + " with " +
        R.num(C.fmtInt(kpis.reports), "kpi.reports") + " FAA wildlife strike reports across " +
        R.num(C.fmtInt(kpis.airportsReporting), "kpi.airports") + " tracked airfields. " +
        "Among strikes with recorded damage, " + R.num(dmgTxt + "%", "kpi.dmg_share") + " were damaging, and " +
        R.num(unkTxt + "%", "kpi.unk_dmg") + " carry a blank damage code (U)." +
        (soberMode ? " Sober mode is active because this view includes serious-injury or fatal-event records." : "");
    }
  }

  function setCalmMode(on) {
    calmMode = Boolean(on);
    document.body.classList.toggle("calm-mode", calmMode);
    if (root.StrikeMurmuration) {
      root.StrikeMurmuration.setCalmMode(calmMode);
    }
  }

  function getMetrics() {
    if (root.StrikeMurmuration) return root.StrikeMurmuration.getMetrics();
    return { fps: 0, avgFrameMs: 0, activeBirds: 0, reportsPerBird: 0, calm: calmMode };
  }

  root.StrikeSky = {
    initSky: initSky,
    setTheme: setTheme,
    setSoberMode: setSoberMode,
    setFocusDim: setFocusDim,
    setSkyState: setSkyState,
    renderMetar: renderMetar,
    setCalmMode: setCalmMode,
    getMetrics: getMetrics,
  };
})(window);
