/* ==========================================================================
   StrikeSense PS08 (v6 FIELD GUIDE x FLIGHT DECK) — Radar Screen
   - ATC Flight Strip picker + 3-strip Compare Strip Rack (D3)
   - One headline sentence + one primary action; zero dark-only inline colors
   - Runs frozen v4 Champion + AI-3 Poisson CountNet live in browser
   ========================================================================== */
(function (root) {
  "use strict";

  function buildRadarStripHtml(bundle, apIdx, year, st, isDocked) {
    var R = root.StrikeReceipts, C = root.StrikeCharts, AI = root.StrikeAI, ST = root.StrikeStats, I = root.StrikeIcons, esc = R.escHtml;
    var ap = bundle.dict.airports[apIdx];
    var det = ST.getAirportDetail(bundle, apIdx, { yearMin: 1990, yearMax: 2025, include2026: false });
    var band = "NA", metricHtml = "N/A", sparkCol = "var(--text-muted)";
    if (ap.eligible) {
      var pr = AI.predictRadarAirportYear(bundle, apIdx, year);
      band = pr.band;
      metricHtml = R.num(C.fmtPct(pr.pCal), "radar.prob", "Calibrated probability for " + ap.id + " in " + year);
      sparkCol = band === "HIGH" ? "var(--band-high)" : (band === "MODERATE" ? "var(--band-mod)" : "var(--band-low)");
    }
    var cmp = st.radar.compareAirports || [];
    var inCmp = cmp.indexOf(apIdx) >= 0;
    var cmpFull = !inCmp && cmp.length >= 3;
    return (
      '<article class="flight-strip' + (st.radar.airportIdx === apIdx ? " active" : "") + '">' +
      '<div class="strip-tab strip-tab-' + band + '" title="Band: ' + band + '">' + (band === "NA" ? "\u2014" : band[0]) + "</div>" +
      '<button type="button" class="strip-body" data-rad-pick="' + apIdx + '">' +
      '<span class="strip-code">' + esc(ap.id) + " \u00B7 " + esc(ap.state) + "</span>" +
      '<span class="strip-name" title="' + esc(root.StrikeCopy.titleCaseAirport(ap.name)) + '">' + esc(root.StrikeCopy.titleCaseAirport(ap.name)) + "</span>" +
      '<span class="strip-name">' + R.num(C.fmtInt(ap.n_all), "table.airports") + " reports</span>" +
      "</button>" +
      '<div class="strip-right">' +
      '<span class="strip-metric">' + metricHtml + "</span>" +
      I.renderSparklineSVG(det.yearly, sparkCol) +
      '<div class="strip-actions">' +
      (isDocked
        ? '<button type="button" class="chip-remove" data-rad-rm-cmp="' + apIdx + '" aria-label="Remove ' + esc(ap.id) + ' from strip rack">\u2715</button>'
        : '<button type="button" class="btn btn-sm' + (inCmp ? " btn-primary" : "") + '" data-rad-cmp="' + apIdx + '"' + (cmpFull ? " disabled" : "") + ">" + (inCmp ? "\u2713 Rack" : "+ Rack") + "</button>") +
      "</div></div></article>"
    );
  }

  function renderRadar(container, bundle, st, rerender) {
    var R = root.StrikeReceipts, C = root.StrikeCharts, AI = root.StrikeAI, ST = root.StrikeStats, CP = root.StrikeCopy, I = root.StrikeIcons, esc = R.escHtml;

    var airports = bundle.dict.airports;
    st.radar.compareAirports = st.radar.compareAirports || [];
    var apIdx = st.radar.airportIdx;
    if (apIdx === null || apIdx === undefined || !airports[apIdx]) {
      apIdx = bundle.radar.eligible[0];
      st.radar.airportIdx = apIdx;
    }
    var ap = airports[apIdx];
    var year = st.radar.year || 2025;
    var hasArena = Boolean(bundle.arena);
    var champName = hasArena ? bundle.arena.champion_key : "RadarNet";
    var champDisplay = CP.humanModelName(champName);
    var apTitleName = CP.titleCaseAirport(ap.name);

    // Top 3 quick-pick flight strips (selected + 2 high-volume peers)
    var quickPickIdxs = [apIdx];
    for (var qi0 = 0; qi0 < bundle.radar.eligible.length && quickPickIdxs.length < 3; qi0++) {
      var cand = bundle.radar.eligible[qi0];
      if (quickPickIdxs.indexOf(cand) < 0) quickPickIdxs.push(cand);
    }

    var apOptionsHtml = airports.map(function (a, i) {
      return '<option value="' + i + '"' + (i === apIdx ? " selected" : "") + ">" + esc(a.id + " \u2014 " + CP.titleCaseAirport(a.name) + " (" + a.state + ")" + (a.eligible ? "" : " [Low history]")) + "</option>";
    }).join("");

    var quickYears = [2022, 2023, 2024, 2025, 2026];
    var quickHtml = quickYears.map(function (qy) {
      return '<button type="button" class="tm-pill' + (year === qy ? " active" : "") + '" data-ry="' + qy + '">' + (qy === 2026 ? "2026 Fcst" : String(qy)) + "</button>";
    }).join("");

    var rackHtml = "";
    if (st.radar.compareAirports.length > 0) {
      rackHtml =
        '<section class="strip-rack-shell card-enter" style="margin-bottom:16px;" aria-label="Radar ATC Compare Strip Rack">' +
        '<div class="strip-rack-head"><span class="fd-micro-label">' + I.UI.compare + " RADAR STRIP RACK \u00B7 " + R.num(String(st.radar.compareAirports.length), "table.airports") + " OF 3 DOCKED (" + year + ")</span>" +
        '<button type="button" class="btn btn-sm btn-ghost" id="rad-clear-rack">Clear Rack</button></div>' +
        '<div class="strip-rack">' + st.radar.compareAirports.map(function (idx) { return buildRadarStripHtml(bundle, idx, year, st, true); }).join("") + "</div></section>";
    }

    var controlsHtml =
      '<div class="card card-enter" style="margin-bottom:16px;">' +
      '<div class="radar-controls">' +
      '<div class="filter-group">' +
      '<label class="filter-label" for="radar-ap-search">Airfield Flight Strip Picker</label>' +
      '<input id="radar-ap-search" class="input" type="search" placeholder="Filter by ICAO or city (e.g. KDEN, KABQ, KLCK)..."/>' +
      '<select id="radar-ap-select" class="select" aria-label="Select airport for Radar">' + apOptionsHtml + "</select>" +
      '<div class="card-hint">Includes low-history airfields (guardrail active below 100 prior reports)</div>' +
      "</div>" +
      '<div class="tm-scrubber">' +
      '<label class="filter-label" for="radar-tm-slider">Time Machine Year Scrubber (2000\u20132026)</label>' +
      '<div class="tm-pills">' + quickHtml + "</div>" +
      '<div style="display:flex;align-items:center;gap:10px;">' +
      '<input id="radar-tm-slider" type="range" min="2000" max="2026" step="1" value="' + year + '" style="flex:1;accent-color:var(--accent);min-height:44px;" aria-label="Time machine year slider"/>' +
      '<span class="chip chip-info">Year: ' + R.num(String(year), "radar.outcome", "Selected target year") + "</span>" +
      "</div>" +
      '<div class="card-hint">Inputs strictly &le; year&minus;1 \u00B7 2000\u20132021 in-sample \u00B7 2022\u20132025 held-out \u00B7 2026 forecast</div>' +
      "</div></div>" +
      '<div class="strip-rack-shell" style="margin-top:12px;"><div class="strip-rack-head"><span class="fd-micro-label">QUICK-PICK ATC STRIPS (' + year + ')</span><span class="fd-micro-label">DOCK UP TO 3 TO COMPARE</span></div>' +
      '<div class="strip-rack">' + quickPickIdxs.map(function (idx) { return buildRadarStripHtml(bundle, idx, year, st, false); }).join("") + "</div></div>" +
      "</div>" + rackHtml;

    if (!ap.eligible) {
      root.StrikeSky.setSkyState({ formation: "radar", stateCode: ap.state, airportId: ap.id, prob: 0.2, band: "LOW", haze: Math.min(1, (ap.unkd_share + ap.unks_share) * 0.6 + 0.2) });
      root.StrikeMascot.updateMascot("LOW", esc(ap.id) + " falls below the minimum training history, so StrikeSense refuses to guess.");
      container.innerHTML =
        '<header class="screen-header"><div><div class="screen-eyebrow">Flight Deck \u00B7 Airport Risk Radar</div>' +
        '<h1 class="screen-headline">' + esc(ap.id) + " has insufficient training history for a calibrated forecast.</h1></div>" +
        '<a class="btn btn-primary" href="#radar?a=KDEN&y=2025">Return to KDEN</a></header>' +
        controlsHtml +
        '<div class="card card-enter" role="region" aria-live="polite" style="border-color:var(--band-mod);">' +
        '<h2 class="card-title" style="margin-bottom:8px;">INSUFFICIENT HISTORY</h2>' +
        "<p><strong>" + esc(ap.id + " \u2014 " + ap.name + " (" + ap.state + ")") + "</strong> has " +
        R.num(C.fmtInt(ap.n_all), "meta.audit") + " total reports and sits outside the " +
        R.num(String(bundle.radar.eligible.length), "meta.audit") + " eligible airfields (&ge;100 reports during 2000\u20132021). StrikeSense never outputs an unsupported estimate.</p>" +
        '<div class="r5-box">' + esc(CP.R5_SENTENCE) + "</div></div>";
      wireRadarControls(container, bundle, st, rerender);
      return;
    }

    var pred = AI.predictRadarAirportYear(bundle, apIdx, year);
    var baseNL1 = Math.round(Math.expm1(pred.xLog[0]));
    var baseDL1 = Math.round(Math.expm1(pred.xLog[3]));
    if (!st.radar.whatIfOn || st.radar.whatIfN === null) { st.radar.whatIfN = baseNL1; st.radar.whatIfD = baseDL1; }
    var activePred = st.radar.whatIfOn ? AI.predictRadarWhatIf(bundle, pred.xV4 || pred.xLog, st.radar.whatIfN, st.radar.whatIfD) : pred;
    var occ = hasArena && (activePred.xV4 || pred.xV4)
      ? AI.radarOcclusion(bundle, activePred.xV4 || pred.xV4, activePred.pCal, true)
      : AI.radarOcclusion(bundle, activePred.xScaled || pred.xScaled, activePred.pCal, false);

    var bandRow = bundle.metrics.radar.bands_test.filter(function (b) { return b.band === activePred.band; })[0] || null;
    var tossupBoost = activePred.conformal.label === "Toss-up" ? 0.22 : 0.0;
    root.StrikeSky.setSkyState({
      formation: "radar", stateCode: ap.state, airportId: ap.id, prob: activePred.pCal, band: activePred.band,
      haze: Math.min(0.95, (ap.unkd_share * 0.55 + ap.unks_share * 0.35) + tossupBoost),
    });

    var bandMeta = CP.BAND_META[activePred.band];
    var storyLine = CP.pickBandLine(activePred.band, { p: (activePred.pCal * 100).toFixed(1), airport: ap.id, year: year }, apIdx + year).replace(/\bRadarNet\b/g, champDisplay);
    var cntObj = activePred.count || pred.count;
    root.StrikeMascot.updateMascot(activePred.band, esc(ap.id) + " (" + year + "): " + R.num(C.fmtPct(activePred.pCal), "radar.prob") + (cntObj ? " \u00B7 expected " + R.num(cntObj.expectedCount.toFixed(1), "count.pred") + " damaging strikes." : "."));

    var splitBanner = year <= 2021
      ? '<div class="tm-banner-insample"><strong>IN-SAMPLE (' + year + "):</strong> Seen during training (2000\u20132021). Do not compare in-sample replays to held-out accuracy.</div>"
      : (year <= 2025
          ? '<div class="tm-banner-heldout"><strong>' + (year <= 2023 ? "HELD-OUT VALIDATION" : "HELD-OUT TEST") + " (" + year + "):</strong> Out-of-sample backtest using strictly prior-year inputs (&le; " + (year - 1) + ").</div>"
          : '<div class="tm-banner-forecast"><strong>2026 FORECAST:</strong> Built strictly from complete reports through 2025. Partial 2026 rows so far: ' + R.num(C.fmtInt(ap.n_2026), "radar.outcome") + " reports (" + R.num(C.fmtInt(ap.n_2026_dmg), "radar.outcome") + " damaging).</div>");

    var surpPP = pred.surpriseVsHistory * 100;
    var surpStr = (Math.abs(surpPP) < 0.05 ? "0.0" : (surpPP >= 0 ? "+" : "") + surpPP.toFixed(1)) + " pp";
    var liftStr = pred.liftVsPrior !== null ? pred.liftVsPrior.toFixed(2) + "x" : "\u2014";
    var satHtml =
      '<div class="radar-sat-grid">' +
      '<div class="radar-sat-cell"><div class="kpi-label">Rank in ' + year + '</div><div class="radar-sat-val">' + R.num("#" + pred.rankInYear + " / " + pred.totalInYear, "radar.rank") + '</div><div class="card-hint">Eligible US airfields</div></div>' +
      '<div class="radar-sat-cell"><div class="kpi-label">Surprise vs History</div><div class="radar-sat-val">' + R.num(surpStr, "radar.rank") + '</div><div class="card-hint">TRAIN prior ' + R.num(C.fmtPct(pred.b0Prior), "radar.rank") + "</div></div>" +
      '<div class="radar-sat-cell"><div class="kpi-label">Lift vs Prior</div><div class="radar-sat-val">' + R.num(liftStr, "radar.rank") + '</div><div class="card-hint">' + (pred.isNearCertain ? "High-volume regime" : "Non-trivial signal") + "</div></div></div>" +
      (pred.isNearCertain
        ? '<div class="warn-banner">At this airfield\u2019s historical traffic volume (prior ' + R.num(C.fmtPct(pred.b0Prior), "radar.rank") + "), at least one damaging strike is reported nearly every year; inspect the <strong>expected count</strong> and <strong>rank</strong> alongside yes/no odds.</div>"
        : "");

    var countBoxHtml = cntObj
      ? '<div class="count-panel"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap;"><span class="kpi-label">Expected Damaging Strikes (' + year + ')</span><span class="card-hint">90% Conformal (TEST cov ' + R.num(C.fmtPct(bundle.arena ? bundle.arena.count_model.metrics.conformal.test_coverage : 0.9), "count.metrics") + ")</span></div>" +
        '<div style="display:flex;align-items:baseline;gap:12px;margin-top:4px;flex-wrap:wrap;"><span style="font-size:var(--t-xl);font-weight:var(--w-bold);">' + R.num(cntObj.expectedCount.toFixed(1), "count.pred") + '</span><span style="font-size:var(--t-sm);color:var(--text-secondary);">strikes \u00B7 90% range [' + R.num(cntObj.ciLo.toFixed(1), "count.pred") + " \u2013 " + R.num(cntObj.ciHi.toFixed(1), "count.pred") + "]</span></div></div>"
      : "";

    var actualHtml = year <= 2025
      ? '<div style="margin-top:10px;padding:10px 12px;border-radius:var(--r-md);background:var(--bg-panel-soft);border:1px solid var(--border);"><div class="card-hint">Recorded ' + year + " Outcome (" + (year <= 2021 ? "In-Sample" : "Held-Out Truth") + ')</div><div style="font-size:var(--t-md);font-weight:var(--w-bold);color:' + (pred.label === 1 ? "var(--band-high-fg)" : "var(--band-low-fg)") + ';">' + (pred.label === 1 ? "YES \u2014 Damaging strike reported" : "NO \u2014 Zero damaging strikes reported") + '</div><div class="card-hint">' + R.num(C.fmtInt(pred.n_dmg), "radar.outcome") + " damaging out of " + R.num(C.fmtInt(pred.n_rep), "radar.outcome") + " reports</div></div>"
      : '<div style="margin-top:10px;padding:10px 12px;border-radius:var(--r-md);background:var(--accent-soft);border:1px solid var(--accent);"><div class="card-hint">2026 Partial Counter (Incomplete Year)</div><div style="font-weight:var(--w-bold);">' + R.num(C.fmtInt(ap.n_2026), "radar.outcome") + " reports so far (" + R.num(C.fmtInt(ap.n_2026_dmg), "radar.outcome") + " damaging)</div></div>";

    var pushUp = occ.filter(function (o) { return o.delta > 0.0005; }).sort(function (a, b) { return b.delta - a.delta; }).slice(0, 2);
    var pushDown = occ.filter(function (o) { return o.delta < -0.0005; }).sort(function (a, b) { return a.delta - b.delta; }).slice(0, 2);
    var upHtml = pushUp.length ? pushUp.map(function (o) { return "<li><strong>" + esc(o.family) + "</strong> pushes UP by " + R.num("+" + (o.delta * 100).toFixed(1) + " pp", "radar.occlusion") + " (without: " + R.num(C.fmtPct(o.pWithout), "radar.occlusion") + ").</li>"; }).join("") : "<li>No input family strongly raises this estimate above baseline.</li>";
    var downHtml = pushDown.length ? pushDown.map(function (o) { return "<li><strong>" + esc(o.family) + "</strong> pulls DOWN by " + R.num((o.delta * 100).toFixed(1) + " pp", "radar.occlusion") + " (without: " + R.num(C.fmtPct(o.pWithout), "radar.occlusion") + ").</li>"; }).join("") : "<li>No input family strongly pulls this estimate below baseline.</li>";

    var famPills = activePred.perModel
      ? '<div class="chip-row" style="margin-top:8px;"><span class="chip">LogReg v4: ' + R.num(C.fmtPct(activePred.perModel.logreg_v4), "arena.leaderboard") + '</span><span class="chip">5-MLP v4: ' + R.num(C.fmtPct(activePred.perModel.mlp_v4), "arena.leaderboard") + '</span><span class="chip">HGB Trees v4: ' + R.num(C.fmtPct(activePred.perModel.hgb_v4), "arena.leaderboard") + "</span></div>"
      : "";

    var det = ST.getAirportDetail(bundle, apIdx, { yearMin: 1990, yearMax: 2025, include2026: false });
    var prio = ST.computePriorities(bundle, { airportIdx: apIdx });
    var prioHtml = prio.topGroups.map(function (g) {
      return "<li><strong>" + esc(g.name) + ":</strong> " + R.num(C.fmtInt(g.damaging), "panel.priorities") + " damaging (" + R.num(C.fmtPct(g.dmgShare), "panel.priorities") + ", 95% CI " + R.num(C.fmtPct(g.ciLo), "panel.priorities") + "\u2013" + R.num(C.fmtPct(g.ciHi), "panel.priorities") + ")</li>";
    }).join("");

    var headerHtml =
      '<header class="screen-header"><div><div class="screen-eyebrow">Flight Deck \u00B7 Airport Risk Radar</div>' +
      '<h1 class="screen-headline">' + esc(ap.id) + " (" + year + "): " + R.num(C.fmtPct(activePred.pCal), "radar.prob") + " calibrated chance of a reported damaging strike (" + activePred.band + " band).</h1></div>" +
      '<a class="btn btn-primary" href="#sim?a=' + encodeURIComponent(ap.id) + '">Test Species in Simulator</a></header>';

    container.innerHTML =
      headerHtml +
      controlsHtml +
      splitBanner +
      '<div class="radar-hero-grid" aria-live="polite">' +
      '<div class="card card-enter gauge-wrap">' +
      C.renderGaugeSVG(activePred.pCal, activePred.band, st.radar.whatIfOn ? "What-If Estimate" : "Calibrated Risk Estimate") +
      '<div class="gauge-big">' + R.num(C.fmtPct(activePred.pCal), st.radar.whatIfOn ? "radar.whatif" : "radar.prob") + "</div>" +
      '<div class="chip-row" style="justify-content:center;margin-top:6px;">' +
      '<span class="band-badge band-' + activePred.band + '">' + bandMeta.icon + " " + bandMeta.label + "</span>" +
      '<span class="conf-chip conf-' + activePred.conformal.label + '">' + R.num(activePred.conformal.label, "radar.conformal") + "</span></div>" +
      '<div class="card-hint" style="margin-top:6px;">Cross-model span: ' + R.num(C.fmtPct(activePred.pMin), "radar.agreement") + " to " + R.num(C.fmtPct(activePred.pMax), "radar.agreement") + "</div>" +
      '<div class="card-hint">Observed band rate (' + activePred.band + "): " + R.num(bandRow ? C.fmtPct(bandRow.obs_rate) : "\u2014", "radar.band_obs") + "</div></div>" +

      '<div class="card card-enter"><div class="card-head"><div><h2 class="card-title">' + esc(ap.id + " \u2014 " + apTitleName) + '</h2><div class="card-hint">' + esc(ap.state + " \u00B7 " + year + " \u00B7 " + champDisplay) + "</div></div></div>" +
      "<p style='margin:0 0 8px;'>" + esc(storyLine) + "</p>" + satHtml + countBoxHtml + actualHtml + '<div class="r5-box">' + esc(CP.R5_SENTENCE) + "</div></div>" +

      '<div class="card card-enter"><div class="card-head"><div><h3 class="card-title">Devil\u2019s Advocate</h3><div class="card-hint">Live 6-family occlusion argues for and against every estimate</div></div></div>' +
      '<div class="da-grid"><div class="da-col da-up"><h4 style="color:var(--band-high-fg);">Case for Higher Risk</h4><ul style="margin:0;padding-left:16px;font-size:var(--t-xs);">' + upHtml + '</ul></div>' +
      '<div class="da-col da-down"><h4 style="color:var(--band-low-fg);">Case for Lower Risk</h4><ul style="margin:0;padding-left:16px;font-size:var(--t-xs);">' + downHtml + "</ul></div></div>" +
      famPills +
      '<div class="card-foot"><span>Spread: ' + R.num(((activePred.pMax - activePred.pMin) * 100).toFixed(1) + " pp", "radar.agreement") + "</span><span>Conformal {" + esc(activePred.conformal.set.join(", ")) + "}</span></div></div></div>" +

      '<div class="dash-grid-2">' +
      '<div class="card card-enter"><div class="card-head"><div><h3 class="card-title">Why This Estimate? (6-Family Occlusion)</h3><div class="card-hint">Each input family replaced with its TRAIN mean</div></div></div>' + C.renderOcclusionSVG(occ) + "</div>" +
      '<div class="card card-enter"><div class="card-head"><div><h3 class="card-title">What-If Simulator (Approximate)</h3><div class="card-hint">Adjust prior-year reports and damaging strikes to test sensitivity</div></div>' +
      (st.radar.whatIfOn ? '<button type="button" class="btn btn-sm" id="whatif-reset-btn">Reset to Actual</button>' : "") + "</div>" +
      '<div class="filter-group" style="margin-bottom:12px;"><label class="filter-label" for="whatif-n">Prior-year reports (n_l1): ' + R.num(C.fmtInt(st.radar.whatIfN), "radar.whatif") + '</label><input id="whatif-n" type="range" min="0" max="' + Math.max(100, baseNL1 * 3) + '" value="' + st.radar.whatIfN + '" style="width:100%;accent-color:var(--accent);min-height:44px;"/></div>' +
      '<div class="filter-group"><label class="filter-label" for="whatif-d">Prior-year damaging (d_l1): ' + R.num(C.fmtInt(st.radar.whatIfD), "radar.whatif") + '</label><input id="whatif-d" type="range" min="0" max="' + Math.max(25, Math.min(st.radar.whatIfN, Math.max(25, baseDL1 * 4))) + '" value="' + Math.min(st.radar.whatIfD, st.radar.whatIfN) + '" style="width:100%;accent-color:var(--band-high);min-height:44px;"/></div>' +
      '<div class="card-foot"><span>Actual ' + (year - 1) + ": " + R.num(C.fmtInt(baseNL1), "radar.outcome") + " reports, " + R.num(C.fmtInt(baseDL1), "radar.outcome") + " damaging</span></div></div></div>" +

      '<div class="dash-grid-2">' +
      '<div class="card card-enter"><div class="card-head"><div><h3 class="card-title">' + esc(ap.id) + ' Strike History (1990\u20132025)</h3><div class="card-hint">Total reports and recorded damaging strikes per year</div></div></div>' + C.renderAirportHistorySVG(det.yearly, year <= 2025 ? year : null) + "</div>" +
      '<div class="card card-enter"><div class="card-head"><div><h3 class="card-title">Monitoring Priorities (' + esc(ap.id) + ')</h3><div class="card-hint">Evidence tier: <strong>' + esc(prio.evidence) + "</strong> (" + R.num(C.fmtInt(prio.totalReports), "panel.priorities") + " reports)</div></div></div>" +
      '<ul style="margin:0 0 8px;padding-left:18px;font-size:var(--t-sm);">' + prioHtml + "</ul>" +
      '<div class="card-foot"><span>2021\u201325 vs 2016\u201320: ' + R.num(C.fmtInt(prio.dmgLast5), "panel.priorities") + " vs " + R.num(C.fmtInt(prio.dmgPrev5), "panel.priorities") + "</span></div></div></div>";

    wireRadarControls(container, bundle, st, rerender);
  }

  function wireRadarControls(container, bundle, st, rerender) {
    var searchEl = container.querySelector("#radar-ap-search"), selEl = container.querySelector("#radar-ap-select");
    if (searchEl && selEl) {
      searchEl.addEventListener("input", function () {
        var q = searchEl.value.trim().toLowerCase(), opts = selEl.options, firstVis = -1;
        for (var i = 0; i < opts.length; i++) {
          var match = !q || opts[i].text.toLowerCase().indexOf(q) >= 0;
          opts[i].hidden = !match;
          if (match && firstVis < 0) firstVis = i;
        }
        if (q && firstVis >= 0 && opts[selEl.selectedIndex].hidden) selEl.selectedIndex = firstVis;
      });
      selEl.addEventListener("change", function () {
        st.radar.airportIdx = parseInt(selEl.value, 10); st.radar.whatIfOn = false; st.radar.whatIfN = null;
        root.StrikeRouter.syncHash(bundle, st); rerender();
      });
    }
    var pills = container.querySelectorAll("[data-ry]");
    for (var p = 0; p < pills.length; p++) {
      pills[p].addEventListener("click", function (ev) {
        st.radar.year = parseInt(ev.currentTarget.getAttribute("data-ry"), 10); st.radar.whatIfOn = false; st.radar.whatIfN = null;
        root.StrikeRouter.syncHash(bundle, st); rerender();
      });
    }
    var tm = container.querySelector("#radar-tm-slider");
    if (tm) tm.addEventListener("input", function () { st.radar.year = parseInt(tm.value, 10); st.radar.whatIfOn = false; st.radar.whatIfN = null; root.StrikeRouter.syncHash(bundle, st); rerender(); });
    var wn = container.querySelector("#whatif-n"), wd = container.querySelector("#whatif-d"), wReset = container.querySelector("#whatif-reset-btn");
    if (wn) wn.addEventListener("input", function () { st.radar.whatIfOn = true; st.radar.whatIfN = parseInt(wn.value, 10); if (st.radar.whatIfD > st.radar.whatIfN) st.radar.whatIfD = st.radar.whatIfN; rerender(); });
    if (wd) wd.addEventListener("input", function () { st.radar.whatIfOn = true; st.radar.whatIfD = parseInt(wd.value, 10); rerender(); });
    if (wReset) wReset.addEventListener("click", function () { st.radar.whatIfOn = false; st.radar.whatIfN = null; rerender(); });

    var picks = container.querySelectorAll("[data-rad-pick]");
    for (var pk = 0; pk < picks.length; pk++) {
      picks[pk].addEventListener("click", function (ev) {
        if (ev.target.closest(".ev-num")) return;
        st.radar.airportIdx = parseInt(ev.currentTarget.getAttribute("data-rad-pick"), 10);
        st.radar.whatIfOn = false; st.radar.whatIfN = null;
        root.StrikeRouter.syncHash(bundle, st); rerender();
      });
    }
    var cmps = container.querySelectorAll("[data-rad-cmp]");
    for (var ci = 0; ci < cmps.length; ci++) {
      cmps[ci].addEventListener("click", function (ev) {
        var idx = parseInt(ev.currentTarget.getAttribute("data-rad-cmp"), 10);
        var arr = st.radar.compareAirports || [];
        var pos = arr.indexOf(idx);
        if (pos >= 0) arr.splice(pos, 1);
        else if (arr.length < 3) arr.push(idx);
        st.radar.compareAirports = arr;
        rerender();
      });
    }
    var rms = container.querySelectorAll("[data-rad-rm-cmp]");
    for (var ri = 0; ri < rms.length; ri++) {
      rms[ri].addEventListener("click", function (ev) {
        var idx = parseInt(ev.currentTarget.getAttribute("data-rad-rm-cmp"), 10);
        st.radar.compareAirports = (st.radar.compareAirports || []).filter(function (v) { return v !== idx; });
        rerender();
      });
    }
    var clr = container.querySelector("#rad-clear-rack");
    if (clr) clr.addEventListener("click", function () { st.radar.compareAirports = []; rerender(); });
  }

  root.StrikeRadarScreen = { renderRadar: renderRadar };
})(window);
