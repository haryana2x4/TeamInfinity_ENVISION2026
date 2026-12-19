/* ==========================================================================
   StrikeSense PS08 (v4 CRUSH Edition) — ImpactNet Simulator (docs/js/simulator.js)
   - Live 5-MLP ImpactNet inference + Murmuration "simulator" flock reshaping
   - AI-3 2026 Expected Damaging Strike Count & 90% interval for selected airport
   - Section 6.6 dual-era rates, 8 nearest-frequency species, Species vs Airport
     decomposition, descriptive serious CI (n>=20), and clean empty search state.
   ========================================================================== */
(function (root) {
  "use strict";

  function renderSimulator(container, bundle, st, rerender) {
    var R = root.StrikeReceipts;
    var C = root.StrikeCharts;
    var AI = root.StrikeAI;
    var CP = root.StrikeCopy;
    var esc = R.escHtml;

    var speciesList = bundle.dict.species;
    var groups = bundle.dict.groups;
    var airports = bundle.dict.airports;

    var spIdx = st.sim.speciesIdx || 0;
    if (!speciesList[spIdx]) spIdx = 0;
    var apChoice = st.sim.airportIdx;
    var isOther = apChoice === "OTHER" || !bundle.impact.airport_te[String(apChoice)];
    var apObj = isOther ? null : airports[apChoice];

    // Live ImpactNet inference
    var res = AI.predictImpact(bundle, spIdx, isOther ? "OTHER" : apChoice);
    var sp = res.species;
    var spGrpName = groups[sp.g];
    var spEmoji = CP.SPECIES_EMOJI[spGrpName] || "\uD83D\uDC26";
    var simBand = res.pCal >= 0.30 ? "HIGH" : (res.pCal >= 0.10 ? "MODERATE" : "LOW");

    // 2026 Champion Radar + AI-3 Expected Count for selected airport (if eligible)
    var radar2026 = null;
    if (apObj && apObj.eligible) {
      radar2026 = AI.predictRadarAirportYear(bundle, apChoice, 2026);
    }

    // Drive Murmuration "simulator" formation live!
    var hazeVal = apObj ? Math.min(0.85, apObj.unkd_share * 0.6 + apObj.unks_share * 0.4) : 0.38;
    root.StrikeSky.setSkyState({
      formation: "simulator",
      prob: Math.min(1, res.pCal * 1.5),
      band: simBand,
      haze: hazeVal,
      speciesGroupIdx: sp.g,
      speciesName: sp.name,
      airportId: apObj ? apObj.id : "OTHER",
      hazeLegendHtml:
        "Fog of the Unknown (S2): ImpactNet trains on known-damage strikes only · " +
        (apObj
          ? "<strong>" + esc(apObj.id) + "</strong> has " + R.num(C.fmtPct(apObj.unkd_share), "sky.haze") + " blank damage &amp; " + R.num(C.fmtPct(apObj.unks_share), "sky.haze") + " unknown species."
          : "national extract carries " + R.num(C.fmtPct(bundle.stats.drift[bundle.stats.drift.length - 2].unk_dmg_share), "sky.haze") + " blank damage (2025)."),
    });
    root.StrikeMascot.updateMascot(
      simBand,
      spEmoji + " " + esc(sp.name) + ": ImpactNet estimates " + R.num(C.fmtPct(res.pCal), "sim.prob") + " chance of recorded damage if struck."
    );

    // Build airport dropdown (>= 50 TRAIN rows + Other airport)
    var apOpts = '<option value="OTHER"' + (isOther ? " selected" : "") + ">Other airport (TRAIN base prior)</option>";
    var simApKeys = Object.keys(bundle.impact.airport_te).map(Number).sort(function (a, b) {
      return airports[b].n_all - airports[a].n_all;
    });
    for (var ai = 0; ai < simApKeys.length; ai++) {
      var idxA = simApKeys[ai];
      var aObj = airports[idxA];
      apOpts += '<option value="' + idxA + '"' + (!isOther && apChoice === idxA ? " selected" : "") + ">" +
        esc(aObj.id + " — " + aObj.name + " (" + aObj.state + ")") + "</option>";
    }

    // Build searchable species list
    var q = (st.sim.speciesQuery || "").trim().toLowerCase();
    var spItemsHtml = "";
    var shownCount = 0;
    for (var si = 0; si < speciesList.length; si++) {
      var sItem = speciesList[si];
      var gName = groups[sItem.g];
      if (q && sItem.name.toLowerCase().indexOf(q) < 0 && gName.toLowerCase().indexOf(q) < 0 && sItem.id.toLowerCase().indexOf(q) < 0) {
        continue;
      }
      if (shownCount >= 120 && si !== spIdx) continue;
      shownCount++;
      var em = CP.SPECIES_EMOJI[gName] || "\uD83D\uDC26";
      spItemsHtml +=
        '<button type="button" class="species-item' + (si === spIdx ? " active" : "") + '" data-sp="' + si + '">' +
        "<span>" + em + " " + esc(sItem.name) + ' <span style="color:var(--text-muted);">(' + esc(gName) + ")</span></span>" +
        '<span style="color:var(--text-muted);">n=' + C.fmtInt(sItem.n_all) + "</span>" +
        "</button>";
    }

    // Ranked bar list of 8 species with the nearest observed frequency
    var peerRows = [];
    if (apObj && bundle.impact.airport_species && bundle.impact.airport_species[String(apChoice)]) {
      var apSpList = bundle.impact.airport_species[String(apChoice)];
      var targetFreq = sp.n_all;
      for (var m = 0; m < apSpList.length; m++) {
        if (apSpList[m][0] === spIdx) { targetFreq = apSpList[m][1]; break; }
      }
      var cands = apSpList.map(function (row) {
        return { spIdx: row[0], nAtAp: row[1], nDmg: row[2], nKn: row[3], dist: Math.abs(row[1] - targetFreq) };
      });
      cands.sort(function (a, b) { return a.dist - b.dist || b.nAtAp - a.nAtAp; });
      peerRows = cands.slice(0, 8);
    } else {
      var natCands = [];
      for (var k = 0; k < Math.min(200, speciesList.length); k++) {
        natCands.push({ spIdx: k, nAtAp: speciesList[k].n_all, dist: Math.abs(speciesList[k].n_all - sp.n_all) });
      }
      natCands.sort(function (a, b) { return a.dist - b.dist; });
      peerRows = natCands.slice(0, 8);
    }

    var scoredPeers = peerRows.map(function (pr) {
      var pRes = AI.predictImpact(bundle, pr.spIdx, isOther ? "OTHER" : apChoice);
      return { name: speciesList[pr.spIdx].name, g: groups[speciesList[pr.spIdx].g], nFreq: pr.nAtAp, pCal: pRes.pCal, isSelf: pr.spIdx === spIdx };
    });
    scoredPeers.sort(function (a, b) { return b.pCal - a.pCal; });

    var maxPeerP = 0.05;
    for (var pi = 0; pi < scoredPeers.length; pi++) {
      if (scoredPeers[pi].pCal > maxPeerP) maxPeerP = scoredPeers[pi].pCal;
    }

    var peersHtml = scoredPeers.map(function (pr) {
      var wPct = Math.max(2, (pr.pCal / maxPeerP) * 100);
      var col = pr.isSelf ? "var(--accent)" : (pr.pCal >= 0.30 ? "var(--band-high)" : (pr.pCal >= 0.10 ? "var(--band-mod)" : "var(--band-low)"));
      return (
        '<div style="display:grid;grid-template-columns:minmax(110px,160px) 1fr 64px;gap:8px;align-items:center;margin-bottom:6px;font-size:12px;">' +
        '<div style="' + (pr.isSelf ? "font-weight:800;color:var(--accent);" : "") + 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="' + esc(pr.name) + '">' +
        (CP.SPECIES_EMOJI[pr.g] || "") + " " + esc(pr.name) + "</div>" +
        '<div style="background:rgba(255,255,255,0.12);height:12px;border-radius:4px;overflow:hidden;">' +
        '<div style="width:' + wPct.toFixed(1) + "%;height:100%;background:" + col + ';"></div></div>' +
        '<div style="text-align:right;font-weight:700;">' + R.num(C.fmtPct(pr.pCal), "sim.prob", "n=" + pr.nFreq + " strikes") + "</div>" +
        "</div>"
      );
    }).join("");

    // Descriptive serious-damage Wilson 95% CI (Section 6.7: hide n < 20)
    var seriousHtml = sp.ser_rate !== null
      ? "Descriptive serious-damage (S or D) share across 1990–2025: " +
        R.num(C.fmtPct(sp.ser_rate), "sim.observed", sp.n_known + " known-damage strikes") +
        " (Wilson 95% CI " + R.num(C.fmtPct(sp.ser_lo), "sim.observed") + "–" + R.num(C.fmtPct(sp.ser_hi), "sim.observed") +
        "; descriptive only, not modelled due to severe temporal drift)."
      : "Descriptive serious-damage (S or D) rate hidden because known-damage n (" + R.num(C.fmtInt(sp.n_known), "sim.observed") + ") is below 20.";

    // AI-3 2026 Airport Expected Damaging Count badge (when eligible)
    var radarBadgeHtml = "";
    if (radar2026) {
      var cntBit = radar2026.count
        ? " · Exp " + R.num(radar2026.count.expectedCount.toFixed(1), "count.pred", "90% interval [" + radar2026.count.ciLo.toFixed(1) + "–" + radar2026.count.ciHi.toFixed(1) + "]") + " dmg/yr"
        : "";
      radarBadgeHtml =
        '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
        '<a class="band-badge band-' + radar2026.band + '" href="#radar?a=' + encodeURIComponent(apObj.id) + '&y=2026" style="text-decoration:none;">2026 Radar: ' + radar2026.band + "</a>" +
        (cntBit ? '<span class="chip chip-info">2026 CountNet' + cntBit + "</span>" : "") +
        "</div>";
    }

    container.innerHTML =
      '<div class="sim-grid">' +
      // Left Picker Column
      '<div class="card card-enter">' +
      '<div class="card-head"><div><h2 class="card-title">1. Pick Animal &amp; Airport</h2><div class="card-hint">Includes all 974 observed species · Reshapes Murmuration flock live</div></div></div>' +
      '<div class="filter-group" style="margin-bottom:12px;">' +
      '<label class="filter-label" for="sim-ap-select">Airport (&ge;50 TRAIN strikes or Other)</label>' +
      '<select id="sim-ap-select" class="select">' + apOpts + "</select>" +
      "</div>" +
      '<div class="filter-group">' +
      '<label class="filter-label" for="sim-sp-search">Search wildlife species or group</label>' +
      '<input id="sim-sp-search" class="input" type="search" value="' + esc(st.sim.speciesQuery || "") + '" placeholder="e.g. Canada goose, deer, Unknown bird - large..."/>' +
      '<div class="species-list" role="listbox" aria-label="Species list">' +
      (spItemsHtml ||
        '<div class="empty-state">No species match <strong>' + esc(st.sim.speciesQuery) + '</strong>.<div style="margin-top:8px;"><button type="button" class="btn btn-sm" id="sim-clear-search">Clear Search</button></div></div>') +
      "</div>" +
      "</div>" +
      "</div>" +

      // Right Output Column
      '<div style="display:flex;flex-direction:column;gap:14px;" aria-live="polite">' +
      '<div class="card card-enter">' +
      '<div class="card-head"><div><h2 class="card-title">' + spEmoji + " " + esc(sp.name) + " at " + esc(apObj ? apObj.id + " — " + apObj.name : "Other Airport") + '</h2>' +
      '<div class="card-hint">Group: ' + esc(spGrpName) + " · Model encoding: " + (sp.kept ? "Dedicated species weight" : "OTHER bucket (<30 TRAIN rows)") + "</div></div>" +
      radarBadgeHtml +
      "</div>" +

      '<div class="dash-grid-2" style="margin-bottom:10px;align-items:center;">' +
      '<div class="gauge-wrap">' +
      C.renderGaugeSVG(res.pCal, simBand, "ImpactNet Calibrated Chance") +
      '<div class="gauge-big">' + R.num(C.fmtPct(res.pCal), "sim.prob", "5-MLP ImpactNet Platt calibrated") + "</div>" +
      '<div class="card-hint" style="margin-top:4px;">5-net agreement: ' + R.num(C.fmtPct(res.pMin), "sim.prob") + " to " + R.num(C.fmtPct(res.pMax), "sim.prob") + "</div>" +
      "</div>" +

      '<div style="display:flex;flex-direction:column;gap:8px;">' +
      '<div style="padding:10px 12px;border-radius:10px;background:rgba(7,17,36,0.62);border:1px solid var(--border);">' +
      '<div class="filter-label" style="margin-bottom:4px;">Observed Species Rates by Era (Section 6.6)</div>' +
      '<div><strong>2010–2021 (TRAIN era):</strong> ' +
      (sp.n_train > 0 ? R.num(C.fmtPct(sp.obs_train), "sim.observed", "n=" + sp.n_train + " known-damage strikes") + " (n=" + R.num(C.fmtInt(sp.n_train), "sim.observed") + ")" : "No known-damage records") + "</div>" +
      '<div><strong>2022–2025 (Recent era):</strong> ' +
      (sp.n_recent > 0 ? R.num(C.fmtPct(sp.obs_recent), "sim.observed", "n=" + sp.n_recent + " known-damage strikes") + " (n=" + R.num(C.fmtInt(sp.n_recent), "sim.observed") + ")" : "No known-damage records") + "</div>" +
      '<div class="card-hint" style="margin-top:4px;">ImpactNet is Platt-calibrated to VALID (2022–2023), so the two observed rates may differ.</div>' +
      "</div>" +

      '<div style="padding:10px 12px;border-radius:10px;background:rgba(7,17,36,0.62);border:1px solid var(--border);">' +
      '<div class="filter-label" style="margin-bottom:4px;">Species Effect vs Airport Effect</div>' +
      "<div><strong>Species baseline (avg airport):</strong> " + R.num(C.fmtPct(res.speciesEffectP), "sim.decomp", "Airport inputs set to TRAIN mean") + "</div>" +
      "<div><strong>Airport shift (" + esc(apObj ? apObj.id : "Other") + "):</strong> " +
      R.num((res.airportDelta >= 0 ? "+" : "") + (res.airportDelta * 100).toFixed(1) + " pp", "sim.decomp", "Full minus species-only probability") + "</div>" +
      (radar2026 && radar2026.count
        ? '<div style="margin-top:4px;border-top:1px solid var(--border);padding-top:4px;"><strong>2026 Expected Damaging Strikes at ' + esc(apObj.id) + ":</strong> " +
          R.num(radar2026.count.expectedCount.toFixed(1), "count.pred") + " (90% range " +
          R.num(radar2026.count.ciLo.toFixed(1), "count.pred") + "–" + R.num(radar2026.count.ciHi.toFixed(1), "count.pred") + ")</div>"
        : "") +
      "</div>" +
      "</div>" +
      "</div>" +

      '<div class="card-hint" style="margin-bottom:8px;">' + seriousHtml + "</div>" +
      '<div class="r5-box">' + esc(CP.R5_SENTENCE) + "</div>" +
      "</div>" +

      '<div class="card card-enter">' +
      '<div class="card-head"><div><h3 class="card-title">8 Nearest-Frequency Species at ' + esc(apObj ? apObj.id : "National Level") + '</h3><div class="card-hint">Ranked by live ImpactNet recorded-damage probability (selected species in cyan)</div></div></div>' +
      peersHtml +
      "</div>" +
      "</div>" +
      "</div>";

    var apSel = container.querySelector("#sim-ap-select");
    if (apSel) {
      apSel.addEventListener("change", function () {
        st.sim.airportIdx = apSel.value === "OTHER" ? "OTHER" : parseInt(apSel.value, 10);
        root.StrikeRouter.syncHash(bundle, st);
        rerender();
      });
    }
    var spSearch = container.querySelector("#sim-sp-search");
    if (spSearch) {
      spSearch.addEventListener("input", function () {
        st.sim.speciesQuery = spSearch.value;
        rerender();
        var nextIn = container.querySelector("#sim-sp-search");
        if (nextIn) { nextIn.focus(); nextIn.setSelectionRange(nextIn.value.length, nextIn.value.length); }
      });
    }
    var clrBtn = container.querySelector("#sim-clear-search");
    if (clrBtn) {
      clrBtn.addEventListener("click", function () {
        st.sim.speciesQuery = "";
        rerender();
      });
    }
    var spBtns = container.querySelectorAll("[data-sp]");
    for (var b = 0; b < spBtns.length; b++) {
      spBtns[b].addEventListener("click", function (ev) {
        st.sim.speciesIdx = parseInt(ev.currentTarget.getAttribute("data-sp"), 10);
        root.StrikeRouter.syncHash(bundle, st);
        rerender();
      });
    }
  }

  root.StrikeSimulatorScreen = { renderSimulator: renderSimulator };
})(window);
