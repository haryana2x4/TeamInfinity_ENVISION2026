/* ==========================================================================
   StrikeSense PS08 (v4 CRUSH Edition) — Murmuration & S2 Sky Bridge (docs/js/sky.js)
   Drives the 60 fps StrikeMurmuration canvas behind all screens + updates the
   S2 Fog of the Unknown HUD strip and live "1 bird = k reports" S1 receipt pill.
   ========================================================================== */
(function (root) {
  "use strict";

  var calmMode = false;
  var initialized = false;

  function refreshScalePill() {
    var pill = document.getElementById("murmuration-scale-pill");
    if (!pill || !root.StrikeMurmuration || !root.StrikeReceipts) return;
    var m = root.StrikeMurmuration.getMetrics();
    if (!m || !m.reportsPerBird) return;
    var R = root.StrikeReceipts;
    var kStr = m.reportsPerBird.toLocaleString("en-US");
    pill.innerHTML =
      '<span class="scale-dot" aria-hidden="true"></span>' +
      "Murmuration: 1 bird = " +
      R.num(kStr, "murmuration.scale", m.activeBirds + " active birds representing " + m.totalReports.toLocaleString("en-US") + " FAA rows") +
      " reports";
  }

  function initSky() {
    if (initialized) return;
    initialized = true;
    var canvas = document.getElementById("sky-canvas");
    if (canvas && root.StrikeMurmuration && root.STRIKESENSE) {
      root.StrikeMurmuration.init(canvas, root.STRIKESENSE);
      refreshScalePill();
      setInterval(refreshScalePill, 2500);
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
      refreshScalePill();
    }

    // Update S2 Fog of the Unknown HUD strip
    var legendEl = document.getElementById("haze-legend");
    var swatchEl = document.getElementById("haze-swatch");
    if (legendEl && opts.hazeLegendHtml) {
      legendEl.innerHTML = opts.hazeLegendHtml;
    }
    if (swatchEl) {
      var a = Math.max(0.08, Math.min(0.95, haze));
      swatchEl.style.background = "rgba(210, 224, 240, " + a.toFixed(2) + ")";
    }
  }

  function setCalmMode(on) {
    calmMode = Boolean(on);
    document.body.classList.toggle("calm-mode", calmMode);
    if (root.StrikeMurmuration) {
      root.StrikeMurmuration.setCalmMode(calmMode);
      refreshScalePill();
    }
  }

  function getMetrics() {
    if (root.StrikeMurmuration) return root.StrikeMurmuration.getMetrics();
    return { fps: 0, avgFrameMs: 0, activeBirds: 0, reportsPerBird: 0, calm: calmMode };
  }

  root.StrikeSky = {
    initSky: initSky,
    setSkyState: setSkyState,
    setCalmMode: setCalmMode,
    getMetrics: getMetrics,
    refreshScalePill: refreshScalePill,
  };
})(window);
