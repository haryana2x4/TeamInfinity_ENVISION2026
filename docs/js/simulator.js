/* ==========================================================================
   StrikeSense PS08 (v6 FIELD GUIDE x FLIGHT DECK) — ImpactNet Simulator
   Clean card anatomy, code-drawn Species Plate silhouette, theme-safe colors,
   kind empty search state, R5 honesty box, and live Murmuration reshaping.
   ========================================================================== */
(function (root) {
  "use strict";

  function renderSimulator(container, bundle, st, rerender) {
    var R = root.StrikeReceipts, C = root.StrikeCharts, AI = root.StrikeAI, CP = root.StrikeCopy, I = root.StrikeIcons, esc = R.escHtml;
    var speciesList = bundle.dict.species, groups = bundle.dict.groups, airports = bundle.dict.airports;

    var spIdx = st.sim.speciesIdx || 0;
    if (!speciesList[spIdx]) spIdx = 0;
    var apChoice = st.sim.airportIdx;
    var isOther = apChoice === "OTHER" || !bundle.impact.airport_te[String(apChoice)];
    var apObj = isOther ? null : airports[apChoice];

    var res = AI.predictImpact(bundle, spIdx, isOther ? "OTHER" : apChoice);
    var sp = res.species;
    var spGrpName = groups[sp.g];
    var simBand = res.pCal >= 0.30 ? "HIGH" : (res.pCal >= 0.10 ? "MODERATE" : "LOW");
    var radar2026 = (apObj && apObj.eligible) ? AI.predictRadarAirportYear(bundle, apChoice, 2026) : null;

    var hazeVal = apObj ? Math.min(0.85, apObj.unkd_share * 0.6 + apObj.unks_share * 0.4) : 0.38;
    root.StrikeSky.setSkyState({
      formation: "simulator", prob: Math.min(1, res.pCal * 1.5), band: simBand, haze: hazeVal,
      speciesGroupIdx: sp.g, speciesName: sp.name, airportId: apObj ? apObj.id : "OTHER",
    });
    root.StrikeMascot.updateMascot(simBand, esc(sp.name) + ": ImpactNet estimates " + R.num(C.fmtPct(res.pCal), "sim.prob") + " chance of recorded damage if struck.");

    var apOpts = '<option value="OTHER"' + (isOther ? " selected" : "") + ">Other airport (national baseline)</option>";
    var simApKeys = Object.keys(bundle.impact.airport_te).map(Number).sort(function (a, b) { return airports[b].n_all - airports[a].n_all; });
    for (var ai = 0; ai < simApKeys.length; ai++) {
      var idxA = simApKeys[ai], aObj = airports[idxA];
      apOpts += '<option value="' + idxA + '"' + (!isOther && apChoice === idxA ? " selected" : "") + ">" + esc(aObj.id + " \u2014 " + CP.titleCaseAirport(aObj.name) + " (" + aObj.state + ")") + "</option>";
    }

    var q = (st.sim.speciesQuery || "").trim().toLowerCase();
    var spOrder = [];
    // Pin active species at the top of the list when browsing (or when it matches search) so selection is immediately visible
    for (var si = 0; si < speciesList.length; si++) {
      var sItem0 = speciesList[si], gName0 = groups[sItem0.g];
      if (q && sItem0.name.toLowerCase().indexOf(q) < 0 && gName0.toLowerCase().indexOf(q) < 0 && sItem0.id.toLowerCase().indexOf(q) < 0) continue;
      if (si === spIdx) spOrder.unshift(si);
      else if (spOrder.length < 120) spOrder.push(si);
    }
    var spItemsHtml = spOrder.map(function (idxS) {
      var sItem = speciesList[idxS], gName = groups[sItem.g], isAct = idxS === spIdx;
      return (
        '<button type="button" class="species-item' + (isAct ? " active" : "") + '" data-sp="' + idxS + '" aria-selected="' + isAct + '">' +
        "<span>" + esc(sItem.name) + ' <span style="color:var(--text-muted);">(' + esc(gName) + ")</span></span>" +
        '<span style="color:var(--text-muted);">' + (isAct ? "Selected \u00B7 " : "") + "n=" + C.fmtInt(sItem.n_all) + "</span></button>"
      );
    }).join("");

    var peerRows = [];
    if (apObj && bundle.impact.airport_species && bundle.impact.airport_species[String(apChoice)]) {
      var apSpList = bundle.impact.airport_species[String(apChoice)];
      var targetFreq = sp.n_all;
      for (var m = 0; m < apSpList.length; m++) { if (apSpList[m][0] === spIdx) { targetFreq = apSpList[m][1]; break; } }
      peerRows = apSpList.map(function (row) { return { spIdx: row[0], nAtAp: row[1], dist: Math.abs(row[1] - targetFreq) }; })
        .sort(function (a, b) { return a.dist - b.dist || b.nAtAp - a.nAtAp; }).slice(0, 8);
    } else {
      for (var k = 0; k < Math.min(200, speciesList.length); k++) {
        peerRows.push({ spIdx: k, nAtAp: speciesList[k].n_all, dist: Math.abs(speciesList[k].n_all - sp.n_all) });
      }
      peerRows = peerRows.sort(function (a, b) { return a.dist - b.dist; }).slice(0, 8);
    }

    var scoredPeers = peerRows.map(function (pr) {
      var pRes = AI.predictImpact(bundle, pr.spIdx, isOther ? "OTHER" : apChoice);
      return { name: speciesList[pr.spIdx].name, g: groups[speciesList[pr.spIdx].g], nFreq: pr.nAtAp, pCal: pRes.pCal, isSelf: pr.spIdx === spIdx };
    }).sort(function (a, b) { return b.pCal - a.pCal; });

    var maxPeerP = 0.05;
    for (var pi = 0; pi < scoredPeers.length; pi++) { if (scoredPeers[pi].pCal > maxPeerP) maxPeerP = scoredPeers[pi].pCal; }
    var peersHtml = scoredPeers.map(function (pr, pIdx) {
      var wPct = Math.max(2, (pr.pCal / maxPeerP) * 100);
      var col = pr.isSelf ? "var(--accent)" : (pr.pCal >= 0.30 ? "var(--band-high)" : (pr.pCal >= 0.10 ? "var(--band-mod)" : "var(--band-low)"));
      return '<div style="display:grid;grid-template-columns:minmax(110px,160px) 1fr 64px;gap:8px;align-items:center;margin-bottom:8px;font-size:var(--t-xs);">' +
        '<div style="' + (pr.isSelf ? "font-weight:var(--w-bold);color:var(--accent);" : "") + 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="' + esc(pr.name) + '">' + esc(pr.name) + "</div>" +
        '<div style="background:var(--border-subtle);height:12px;border-radius:var(--r-sm);overflow:hidden;"><div class="bar-fill-anim" style="width:' + wPct.toFixed(1) + "%;height:100%;background:" + col + ";--bar-d:" + (pIdx * 35) + 'ms;"></div></div>' +
        '<div style="text-align:right;font-weight:var(--w-bold);">' + R.num(C.fmtPct(pr.pCal), "sim.prob", "n=" + pr.nFreq + " strikes") + "</div></div>";
    }).join("");

    var seriousHtml = sp.ser_rate !== null
      ? "Descriptive serious-damage (S or D) share across 1990\u20132025: " + R.num(C.fmtPct(sp.ser_rate), "sim.observed") + " (Wilson 95% CI " + R.num(C.fmtPct(sp.ser_lo), "sim.observed") + "\u2013" + R.num(C.fmtPct(sp.ser_hi), "sim.observed") + "; descriptive only due to coding drift)."
      : "Descriptive serious-damage share hidden because known-damage count (" + R.num(C.fmtInt(sp.n_known), "sim.observed") + ") is below 20.";

    var radarBadgeHtml = radar2026
      ? '<div class="chip-row"><a class="band-badge band-' + radar2026.band + '" href="#radar?a=' + encodeURIComponent(apObj.id) + '&y=2026" style="text-decoration:none;">2026 Radar: ' + radar2026.band + "</a>" +
        (radar2026.count ? '<span class="band-badge" style="background:var(--accent-soft);border-color:var(--border-strong);color:var(--text-primary);">Est. ' + R.num(radar2026.count.expectedCount.toFixed(1), "count.pred") + " dmg/yr</span>" : "") + "</div>"
      : "";

    container.innerHTML =
      '<header class="screen-header"><div><div class="screen-eyebrow">Field Guide \u00D7 ImpactNet Simulator</div>' +
      '<h1 class="screen-headline">If a ' + esc(sp.name) + " strikes at " + esc(apObj ? apObj.id : "an average airfield") + ", ImpactNet estimates " + R.num(C.fmtPct(res.pCal), "sim.prob") + " chance of recorded damage.</h1></div>" +
      '<a class="btn btn-primary" href="#radar?a=' + encodeURIComponent(apObj ? apObj.id : "KDEN") + '&y=2025">Open Airfield Radar</a></header>' +

      '<div class="sim-grid">' +
      '<div class="card card-enter"><div class="card-head"><div><h2 class="card-title">Pick Species &amp; Airfield</h2><div class="card-hint">All 974 observed species in the verified FAA archive</div></div></div>' +
      '<div class="filter-group" style="margin-bottom:12px;"><label class="filter-label" for="sim-ap-select">Airfield (50+ historical reports, or Other)</label><select id="sim-ap-select" class="select">' + apOpts + "</select></div>" +
      '<div class="filter-group"><label class="filter-label" for="sim-sp-search">Search wildlife species or group</label><input id="sim-sp-search" class="input" type="search" value="' + esc(st.sim.speciesQuery || "") + '" placeholder="e.g. Canada goose, deer, Unknown bird..."/>' +
      '<div class="species-list" role="listbox" aria-label="Species list">' +
      (spItemsHtml || '<div class="empty-state"><strong>No species match ' + esc(st.sim.speciesQuery) + '.</strong><p style="margin:6px 0 8px;">No observed FAA species name contains that term. Clear the search box to browse all 974 species.</p><button type="button" class="btn btn-sm btn-primary" id="sim-clear-search">Clear Search</button></div>') +
      "</div></div></div>" +

      '<div class="sim-readout-col" style="display:flex;flex-direction:column;gap:16px;" aria-live="polite">' +
      '<div class="card card-enter"><div class="card-head">' +
      '<div style="display:flex;align-items:center;gap:12px;"><div class="plate-art">' + I.renderSpeciesSilhouette(spGrpName, 64, 40) + '</div><div><h2 class="card-title">' + esc(sp.name) + " at " + esc(apObj ? apObj.id : "Other Airfield") + '</h2><div class="card-hint">' + esc(spGrpName) + " \u00B7 " + (sp.kept ? "Dedicated model weight" : "Pooled low-count group (<30 strikes)") + "</div></div></div>" +
      radarBadgeHtml + "</div>" +

      '<div class="dash-grid-2" style="margin-bottom:10px;align-items:center;">' +
      '<div class="gauge-wrap">' + C.renderGaugeSVG(res.pCal, simBand, "ImpactNet Calibrated Chance") +
      '<div class="gauge-big">' + R.num(C.fmtPct(res.pCal), "sim.prob") + '</div>' +
      '<div class="card-hint" style="margin-top:4px;">5-model ensemble range: ' + R.num(C.fmtPct(res.pMin), "sim.prob") + " to " + R.num(C.fmtPct(res.pMax), "sim.prob") + "</div></div>" +

      '<div style="display:flex;flex-direction:column;gap:10px;">' +
      '<div style="padding:12px;border-radius:var(--r-md);background:var(--bg-panel-soft);border:1px solid var(--border);"><div class="filter-label" style="margin-bottom:4px;">Observed Species Rates by Era</div>' +
      "<div><strong>2010\u20132021 (Baseline):</strong> " + (sp.n_train > 0 ? R.num(C.fmtPct(sp.obs_train), "sim.observed") + " (n=" + R.num(C.fmtInt(sp.n_train), "sim.observed") + ")" : "No known-damage reports") + "</div>" +
      "<div><strong>2022\u20132025 (Recent):</strong> " + (sp.n_recent > 0 ? R.num(C.fmtPct(sp.obs_recent), "sim.observed") + " (n=" + R.num(C.fmtInt(sp.n_recent), "sim.observed") + ")" : "No known-damage reports") + "</div></div>" +

      '<div style="padding:12px;border-radius:var(--r-md);background:var(--bg-panel-soft);border:1px solid var(--border);"><div class="filter-label" style="margin-bottom:4px;">Species Effect vs Airfield Shift</div>' +
      "<div><strong>Species baseline:</strong> " + R.num(C.fmtPct(res.speciesEffectP), "sim.decomp") + "</div>" +
      "<div><strong>Airfield shift:</strong> " + R.num((res.airportDelta >= 0 ? "+" : "") + (res.airportDelta * 100).toFixed(1) + " pp", "sim.decomp") + "</div></div>" +
      "</div></div>" +

      '<div class="card-hint">' + seriousHtml + "</div>" +
      '<div class="r5-box">' + esc(CP.R5_SENTENCE) + "</div></div>" +

      '<div class="card card-enter"><div class="card-head"><div><h3 class="card-title">8 Nearest-Frequency Peer Species</h3><div class="card-hint">Ranked by live ImpactNet recorded-damage probability</div></div></div>' +
      peersHtml +
      '<details class="fg-disclosure"><summary><span>Peer Species Table (Accessible Data)</span><span>Expand</span></summary><div class="fg-disclosure-body"><div class="table-wrap"><table class="data-table"><thead><tr><th>Species</th><th>Group</th><th class="num">Frequency n</th><th class="num">ImpactNet p</th></tr></thead><tbody>' +
      scoredPeers.map(function (pr) { return "<tr><td>" + esc(pr.name) + "</td><td>" + esc(pr.g) + '</td><td class="num">' + R.num(C.fmtInt(pr.nFreq), "sim.prob") + '</td><td class="num">' + R.num(C.fmtPct(pr.pCal), "sim.prob") + "</td></tr>"; }).join("") +
      "</tbody></table></div></div></details></div></div></div>";

    var apSel = container.querySelector("#sim-ap-select");
    if (apSel) apSel.addEventListener("change", function () { st.sim.airportIdx = apSel.value === "OTHER" ? "OTHER" : parseInt(apSel.value, 10); root.StrikeRouter.syncHash(bundle, st); rerender(); });
    var spSearch = container.querySelector("#sim-sp-search");
    if (spSearch) spSearch.addEventListener("input", function () {
      st.sim.speciesQuery = spSearch.value; rerender();
      var nextIn = container.querySelector("#sim-sp-search");
      if (nextIn) { nextIn.focus(); nextIn.setSelectionRange(nextIn.value.length, nextIn.value.length); }
    });
    var clrBtn = container.querySelector("#sim-clear-search");
    if (clrBtn) clrBtn.addEventListener("click", function () { st.sim.speciesQuery = ""; rerender(); });
    var spBtns = container.querySelectorAll("[data-sp]");
    for (var b = 0; b < spBtns.length; b++) {
      spBtns[b].addEventListener("click", function (ev) { st.sim.speciesIdx = parseInt(ev.currentTarget.getAttribute("data-sp"), 10); root.StrikeRouter.syncHash(bundle, st); rerender(); });
    }
  }

  root.StrikeSimulatorScreen = { renderSimulator: renderSimulator };
})(window);
