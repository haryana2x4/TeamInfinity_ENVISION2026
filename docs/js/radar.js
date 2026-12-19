/* ==========================================================================
   StrikeSense PS08 (v4 CRUSH Edition) — Radar Screen (docs/js/radar.js)
   - Runs frozen v4 Champion (B2_logreg_v4) + AI-3 Poisson CountNet in browser
   - Murmuration "radar" US Tile Map formation with orbiting risk sub-flock
   - AI-2 Saturation context: Rank among 248, Surprise vs own history, Lift vs
     prior, and honest templated note for near-certain large hubs
   - S2 Fog of the Unknown, S3 Time Machine (2000-2026), S4 Devil's Advocate
     (6 disjoint v4 feature families), and live Probability + Count What-If!
   ========================================================================== */
(function (root) {
  "use strict";

  function renderRadar(container, bundle, st, rerender) {
    var R = root.StrikeReceipts;
    var C = root.StrikeCharts;
    var AI = root.StrikeAI;
    var ST = root.StrikeStats;
    var CP = root.StrikeCopy;
    var esc = R.escHtml;

    var airports = bundle.dict.airports;
    var apIdx = st.radar.airportIdx;
    if (apIdx === null || apIdx === undefined || !airports[apIdx]) {
      apIdx = bundle.radar.eligible[0];
      st.radar.airportIdx = apIdx;
    }
    var ap = airports[apIdx];
    var year = st.radar.year || 2025;
    var hasArena = Boolean(bundle.arena);
    var champName = hasArena ? bundle.arena.champion_key : "RadarNet";

    // Build searchable airport dropdown options (includes ineligible airports to verify guard!)
    var apOptionsHtml = "";
    for (var i = 0; i < airports.length; i++) {
      var a = airports[i];
      var tag = a.eligible ? "" : " [Ineligible]";
      apOptionsHtml +=
        '<option value="' + i + '"' + (i === apIdx ? " selected" : "") + ">" +
        esc(a.id + " — " + a.name + " (" + a.state + ")" + tag) +
        "</option>";
    }

    var quickYears = [2022, 2023, 2024, 2025, 2026];
    var quickHtml = "";
    for (var qi = 0; qi < quickYears.length; qi++) {
      var qy = quickYears[qi];
      var qLbl = qy === 2026 ? "2026 Forecast" : String(qy);
      quickHtml +=
        '<button type="button" class="tm-pill' + (year === qy ? " active" : "") + '" data-ry="' + qy + '">' +
        esc(qLbl) + "</button>";
    }

    var controlsHtml =
      '<div class="card card-enter" style="margin-bottom:14px;">' +
      '<div class="radar-controls" style="margin-bottom:0;">' +
      '<div class="filter-group">' +
      '<label class="filter-label" for="radar-ap-search">Airport (search ICAO or name — includes ineligible airports to test guard)</label>' +
      '<input id="radar-ap-search" class="input" type="search" placeholder="Filter by code or city (e.g. KDEN, KABQ, KLCK)..." style="margin-bottom:6px;"/>' +
      '<select id="radar-ap-select" class="select" aria-label="Select airport for Radar">' + apOptionsHtml + "</select>" +
      "</div>" +
      '<div class="tm-scrubber">' +
      '<label class="filter-label" for="radar-tm-slider">S3 Time Machine Year Scrubber (2000–2026 — inputs strictly &le; year&minus;1)</label>' +
      '<div class="tm-pills">' + quickHtml + "</div>" +
      '<div style="display:flex;align-items:center;gap:10px;">' +
      '<input id="radar-tm-slider" type="range" min="2000" max="2026" step="1" value="' + year + '" style="flex:1;accent-color:var(--accent);" aria-label="Time machine year slider"/>' +
      '<span class="chip chip-info">Year: ' + R.num(String(year), "radar.outcome", "Selected target year") + "</span>" +
      "</div>" +
      '<div class="card-hint">2000–2021: In-sample (seen during training) · 2022–2025: Held-out backtest · 2026: Labelled forecast</div>' +
      "</div>" +
      "</div>" +
      "</div>";

    // Handle INSUFFICIENT HISTORY cleanly for ineligible airports (no probability shown!)
    if (!ap.eligible) {
      root.StrikeSky.setSkyState({
        formation: "radar",
        stateCode: ap.state,
        airportId: ap.id,
        prob: 0.2,
        band: "LOW",
        haze: Math.min(1, (ap.unkd_share + ap.unks_share) * 0.6 + 0.2),
        hazeLegendHtml:
          "Fog of the Unknown (S2): <strong>" + esc(ap.id) + "</strong> has " +
          R.num(C.fmtPct(ap.unkd_share), "sky.haze", ap.n_all + " reports at " + ap.id) +
          " blank damage and " +
          R.num(C.fmtPct(ap.unks_share), "sky.haze", ap.n_all + " reports at " + ap.id) +
          " unknown species (insufficient history for modelling).",
      });
      root.StrikeMascot.updateMascot("LOW", esc(ap.id) + " has fewer than the minimum training reports, so StrikeSense refuses to guess.");

      container.innerHTML =
        controlsHtml +
        '<div class="card card-enter" role="region" aria-live="polite" style="border-color:var(--band-mod);">' +
        '<h2 style="margin:0 0 8px;color:#FFE199;">INSUFFICIENT HISTORY</h2>' +
        "<p><strong>" + esc(ap.id + " — " + ap.name + " (" + ap.state + ")") + "</strong> has " +
        R.num(C.fmtInt(ap.n_all), "meta.audit", "Total historical reports at " + ap.id) +
        " total reports and is outside the " +
        R.num(String(bundle.radar.eligible.length), "meta.audit", "Eligible airports (>=100 reports in 2000–2021)") +
        " eligible airports with at least 100 reports during TRAIN (2000–2021). StrikeSense never outputs an unsupported probability or count estimate for airports with insufficient history.</p>" +
        '<div class="r5-box">' + esc(CP.R5_SENTENCE) + "</div>" +
        "</div>";
      wireRadarControls(container, bundle, st, rerender);
      return;
    }

    // ---- Eligible Airport: Run REAL v4 Champion + Poisson CountNet Inference in Browser ----
    var pred = AI.predictRadarAirportYear(bundle, apIdx, year);
    var baseNL1 = Math.round(Math.expm1(pred.xLog[0]));
    var baseDL1 = Math.round(Math.expm1(pred.xLog[3]));

    if (!st.radar.whatIfOn || st.radar.whatIfN === null) {
      st.radar.whatIfN = baseNL1;
      st.radar.whatIfD = baseDL1;
    }

    var activePred = st.radar.whatIfOn
      ? AI.predictRadarWhatIf(bundle, pred.xV4 || pred.xLog, st.radar.whatIfN, st.radar.whatIfD)
      : pred;

    var occ = hasArena && (activePred.xV4 || pred.xV4)
      ? AI.radarOcclusion(bundle, activePred.xV4 || pred.xV4, activePred.pCal, true)
      : AI.radarOcclusion(bundle, activePred.xScaled || pred.xScaled, activePred.pCal, false);

    // Observed TEST band rate lookup
    var bandRow = null;
    for (var bi = 0; bi < bundle.metrics.radar.bands_test.length; bi++) {
      if (bundle.metrics.radar.bands_test[bi].band === activePred.band) {
        bandRow = bundle.metrics.radar.bands_test[bi];
        break;
      }
    }

    // Update Murmuration "radar" US Tile Map formation (orbits selected airport's state!)
    var tossupBoost = activePred.conformal.label === "Toss-up" ? 0.22 : 0.0;
    var hazeDensity = Math.min(0.95, (ap.unkd_share * 0.55 + ap.unks_share * 0.35) + tossupBoost);
    root.StrikeSky.setSkyState({
      formation: "radar",
      stateCode: ap.state,
      airportId: ap.id,
      prob: activePred.pCal,
      band: activePred.band,
      haze: hazeDensity,
      hazeLegendHtml:
        "Fog of the Unknown (S2): Flock orbits <strong>" + esc(ap.id + " (" + ap.state + ")") + "</strong> · Haze reflects " +
        R.num(C.fmtPct(ap.unkd_share), "sky.haze", ap.n_all + " reports at " + ap.id) +
        " blank damage &amp; " +
        R.num(C.fmtPct(ap.unks_share), "sky.haze", ap.n_all + " reports at " + ap.id) +
        " unknown species" +
        (tossupBoost > 0 ? " + conformal <strong>Toss-up</strong>." : "."),
    });

    var bandMeta = CP.BAND_META[activePred.band];
    var storyLine = CP.pickBandLine(
      activePred.band,
      { p: (activePred.pCal * 100).toFixed(1), airport: ap.id, year: year },
      apIdx + year
    ).replace(/\bRadarNet\b/g, champName);

    var cntObj = activePred.count || pred.count;
    root.StrikeMascot.updateMascot(
      activePred.band,
      esc(ap.id) + " (" + year + "): " + R.num(C.fmtPct(activePred.pCal), "radar.prob", champName) +
      (cntObj ? " · expected " + R.num(cntObj.expectedCount.toFixed(1), "count.pred") + " damaging strikes." : ".")
    );

    // S3 Time Machine Split Banner
    var splitBanner = "";
    if (year <= 2021) {
      splitBanner =
        '<div class="tm-banner-insample"><strong>IN-SAMPLE (' + year + '):</strong> The model saw this year while learning (TRAIN 2000–2021). Do not compare in-sample replays to held-out accuracy.</div>';
    } else if (year <= 2025) {
      var splitTag = year <= 2023 ? "HELD-OUT VALIDATION" : "HELD-OUT TEST";
      splitBanner =
        '<div class="tm-banner-heldout"><strong>' + splitTag + " (" + year + "):</strong> Out-of-sample backtest using strictly prior-year inputs (&le; " + (year - 1) + "). Actual recorded outcome is shown beside the estimate.</div>";
    } else {
      splitBanner =
        '<div class="tm-banner-forecast"><strong>2026 FORECAST:</strong> Built strictly from complete reports through 2025. Partial 2026 counter so far: ' +
        R.num(C.fmtInt(ap.n_2026), "radar.outcome", "Partial 2026 rows at " + ap.id) + " reports (" +
        R.num(C.fmtInt(ap.n_2026_dmg), "radar.outcome", "Partial 2026 damaging rows at " + ap.id) + " damaging; year incomplete).</div>";
    }

    // AI-2 Saturation Context Strip (Rank among 248, Surprise vs own history, Lift vs prior, near-certain note)
    var surpPP = (pred.surpriseVsHistory * 100);
    var surpStr = (Math.abs(surpPP) < 0.05 ? "0.0" : (surpPP >= 0 ? "+" : "") + surpPP.toFixed(1)) + " pp";
    var liftStr = pred.liftVsPrior !== null ? pred.liftVsPrior.toFixed(2) + "x" : "\u2014";
    var satHtml =
      '<div class="radar-sat-grid">' +
      '<div class="radar-sat-cell">' +
      '<div class="kpi-label">Rank in ' + year + "</div>" +
      '<div class="radar-sat-val">' + R.num("#" + pred.rankInYear + " / " + pred.totalInYear, "radar.rank", "Sorted by live " + champName + " probability across all 248 airports in " + year) + "</div>" +
      '<div class="card-hint">Across all eligible US airports</div>' +
      "</div>" +
      '<div class="radar-sat-cell">' +
      '<div class="kpi-label">Surprise vs Own History</div>' +
      '<div class="radar-sat-val">' + R.num(surpStr, "radar.rank", "Champion p minus airport TRAIN prior (" + C.fmtPct(pred.b0Prior) + ")") + "</div>" +
      '<div class="card-hint">Own TRAIN prior: ' + R.num(C.fmtPct(pred.b0Prior), "radar.rank") + "</div>" +
      "</div>" +
      '<div class="radar-sat-cell">' +
      '<div class="kpi-label">Lift vs Airport Prior</div>' +
      '<div class="radar-sat-val">' + R.num(liftStr, "radar.rank", "p_hat / b0_prior") + "</div>" +
      '<div class="card-hint">' + (pred.isNearCertain ? "Near-certain at this volume" : "Non-trivial signal regime") + "</div>" +
      "</div>" +
      "</div>" +
      (pred.isNearCertain
        ? '<div class="warn-banner" style="margin-top:8px;padding:8px 12px;border-radius:8px;background:var(--band-mod-bg);border:1px solid var(--band-mod);color:#FFE4A3;font-size:12px;line-height:1.45;">At this airport\u2019s historical traffic volume (prior ' +
          R.num(C.fmtPct(pred.b0Prior), "radar.rank") +
          '), at least one reported damaging strike occurs nearly every year; inspect the <strong>expected count</strong> and <strong>rank</strong> below rather than yes/no alone.</div>'
        : "");

    // AI-3 Expected Damaging Strike Count Readout + 90% Split-Conformal Interval
    var countBoxHtml = "";
    if (cntObj) {
      var cntConfCov = bundle.arena ? bundle.arena.count_model.metrics.conformal.test_coverage : 0.90;
      countBoxHtml =
        '<div class="count-panel">' +
        '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap;">' +
        '<span class="kpi-label" style="color:var(--amber-spark);">AI-3 Expected Damaging Strikes (' + year + ")</span>" +
        '<span class="card-hint">90% Conformal Interval (TEST cov ' + R.num(C.fmtPct(cntConfCov), "count.metrics") + ")</span>" +
        "</div>" +
        '<div style="display:flex;align-items:baseline;gap:12px;margin-top:4px;flex-wrap:wrap;">' +
        '<span style="font-size:var(--t-xl);font-weight:800;color:#FFFFFF;">' +
        R.num(cntObj.expectedCount.toFixed(1), "count.pred", "Poisson CountNet (" + cntObj.championKey + ")") +
        "</span>" +
        '<span style="font-size:13px;color:var(--text-secondary);">strikes · 90% range [' +
        R.num(cntObj.ciLo.toFixed(1), "count.pred", "VALID split-conformal lower bound") + " – " +
        R.num(cntObj.ciHi.toFixed(1), "count.pred", "VALID split-conformal upper bound") + "]</span>" +
        "</div>" +
        "</div>";
    }

    // Actual outcome box (for 2000-2025) or Partial 2026 note
    var actualHtml = "";
    if (year <= 2025) {
      var actYes = pred.label === 1;
      actualHtml =
        '<div style="margin-top:10px;padding:10px 12px;border-radius:10px;background:rgba(7,17,36,0.62);border:1px solid var(--border);">' +
        '<div class="card-hint">Recorded ' + year + " Outcome (" + (year <= 2021 ? "In-Sample" : "Held-Out Truth") + ")</div>" +
        '<div style="font-size:15px;font-weight:800;color:' + (actYes ? "#FFC6A5" : "#7CFFD4") + ';">' +
        (actYes ? "YES — Damaging strike reported" : "NO — Zero damaging strikes reported") +
        "</div>" +
        '<div class="card-hint">' +
        R.num(C.fmtInt(pred.n_dmg), "radar.outcome", "Recorded damaging strikes in " + year) + " damaging out of " +
        R.num(C.fmtInt(pred.n_rep), "radar.outcome", "Recorded total strikes in " + year) + " total reports</div>" +
        "</div>";
    } else {
      actualHtml =
        '<div style="margin-top:10px;padding:10px 12px;border-radius:10px;background:rgba(86,180,233,0.12);border:1px solid var(--accent);">' +
        '<div class="card-hint">2026 Partial Counter (Incomplete Year)</div>' +
        '<div style="font-size:14px;font-weight:700;">' +
        R.num(C.fmtInt(ap.n_2026), "radar.outcome", "Partial 2026 reports at " + ap.id) + " reports so far (" +
        R.num(C.fmtInt(ap.n_2026_dmg), "radar.outcome", "Partial 2026 damaging at " + ap.id) + " damaging)</div>" +
        "</div>";
    }

    // S4 DEVIL'S ADVOCATE: 2 families pushing UP most & 2 pushing DOWN most + cross-family agreement
    var pushUp = occ.filter(function (o) { return o.delta > 0.0005; }).sort(function (a, b) { return b.delta - a.delta; }).slice(0, 2);
    var pushDown = occ.filter(function (o) { return o.delta < -0.0005; }).sort(function (a, b) { return a.delta - b.delta; }).slice(0, 2);

    var upHtml = pushUp.length
      ? pushUp.map(function (o) {
          return "<li><strong>" + esc(o.family) + "</strong> pushes the estimate UP by " +
            R.num("+" + (o.delta * 100).toFixed(1) + " pp", "radar.occlusion", "Live occlusion vs TRAIN mean") +
            " (without it: " + R.num(C.fmtPct(o.pWithout), "radar.occlusion", "Occluded probability") + ").</li>";
        }).join("")
      : "<li>No input family strongly pushes this estimate above the TRAIN-average baseline.</li>";

    var downHtml = pushDown.length
      ? pushDown.map(function (o) {
          return "<li><strong>" + esc(o.family) + "</strong> pulls the estimate DOWN by " +
            R.num((o.delta * 100).toFixed(1) + " pp", "radar.occlusion", "Live occlusion vs TRAIN mean") +
            " (without it: " + R.num(C.fmtPct(o.pWithout), "radar.occlusion", "Occluded probability") + ").</li>";
        }).join("")
      : "<li>No input family strongly pulls this estimate below the TRAIN-average baseline.</li>";

    // Cross-family Arena comparison pills (LogReg v4, 5-MLP v4, HGB Trees v4)
    var famPills = "";
    if (activePred.perModel) {
      famPills =
        '<div class="chip-row" style="margin-top:8px;">' +
        '<span class="chip">LogReg v4: ' + R.num(C.fmtPct(activePred.perModel.logreg_v4), "arena.leaderboard") + "</span>" +
        '<span class="chip">5-MLP v4: ' + R.num(C.fmtPct(activePred.perModel.mlp_v4), "arena.leaderboard") + "</span>" +
        '<span class="chip">HGB Trees v4: ' + R.num(C.fmtPct(activePred.perModel.hgb_v4), "arena.leaderboard") + "</span>" +
        "</div>";
    }

    var det = ST.getAirportDetail(bundle, apIdx, { yearMin: 1990, yearMax: 2025, include2026: false });
    var prio = ST.computePriorities(bundle, { airportIdx: apIdx });
    var prioHtml = prio.topGroups.map(function (g) {
      return "<li><strong>" + esc(g.name) + ":</strong> " +
        R.num(C.fmtInt(g.damaging), "panel.priorities", g.known + " known-damage strikes") + " damaging (" +
        R.num(C.fmtPct(g.dmgShare), "panel.priorities", "Wilson 95% CI " + C.fmtPct(g.ciLo) + "–" + C.fmtPct(g.ciHi)) +
        ", 95% CI " + R.num(C.fmtPct(g.ciLo), "panel.priorities") + "–" + R.num(C.fmtPct(g.ciHi), "panel.priorities") + ")</li>";
    }).join("");

    var cardStyle = year <= 2021 ? ' style="border-style:dashed;border-color:rgba(230,159,0,0.65);"' : "";

    container.innerHTML =
      controlsHtml +
      splitBanner +
      '<div class="radar-hero-grid" aria-live="polite">' +
      // Col 1: Gauge + Band + Conformal + Agreement
      '<div class="card card-enter gauge-wrap"' + cardStyle + ">" +
      C.renderGaugeSVG(activePred.pCal, activePred.band, st.radar.whatIfOn ? "What-If (Approximate)" : champName + " Calibrated p") +
      '<div class="gauge-big">' + R.num(C.fmtPct(activePred.pCal), st.radar.whatIfOn ? "radar.whatif" : "radar.prob", champName + " calibrated probability") + "</div>" +
      '<div class="chip-row" style="justify-content:center;margin-top:10px;">' +
      '<span class="band-badge band-' + activePred.band + '">' + bandMeta.icon + " " + bandMeta.label + "</span>" +
      '<span class="conf-chip conf-' + activePred.conformal.label + '">' +
      R.num(activePred.conformal.label, "radar.conformal", "90% split-conformal set {" + activePred.conformal.set.join(", ") + "}") +
      "</span>" +
      "</div>" +
      '<div class="card-hint" style="margin-top:8px;">Cross-model agreement span: ' +
      R.num(C.fmtPct(activePred.pMin), "radar.agreement", "Lowest calibrated probability across v4 model families") + " to " +
      R.num(C.fmtPct(activePred.pMax), "radar.agreement", "Highest calibrated probability across v4 model families") + "</div>" +
      '<div class="card-hint">Observed TEST rate of ' + activePred.band + " band: " +
      R.num(bandRow ? C.fmtPct(bandRow.obs_rate) : "\u2014", "radar.band_obs", bandRow ? bandRow.n + " TEST rows in band" : "") + "</div>" +
      "</div>" +

      // Col 2: Airport Summary + AI-2 Saturation Strip + AI-3 Count Box + Actual + R5
      '<div class="card card-enter"' + cardStyle + ">" +
      '<div class="card-head"><div><h2 class="card-title">' + esc(ap.id + " — " + ap.name) + '</h2><div class="card-hint">' + esc(ap.state + " · Target year " + year + " · Active Champion: " + champName) + (st.radar.whatIfOn ? " · What-If mode" : "") + "</div></div>" +
      '<a class="btn btn-sm" href="#sim?a=' + encodeURIComponent(ap.id) + '">Open in Simulator &rarr;</a></div>' +
      "<p style='margin:0 0 8px;'>" + esc(storyLine) + "</p>" +
      satHtml +
      countBoxHtml +
      actualHtml +
      '<div class="r5-box">' + esc(CP.R5_SENTENCE) + "</div>" +
      "</div>" +

      // Col 3: S4 DEVIL'S ADVOCATE + Arena family pills
      '<div class="card card-enter">' +
      '<div class="card-head"><div><h3 class="card-title">S4 Devil\u2019s Advocate</h3><div class="card-hint">Every estimate argues against itself via live 6-family occlusion</div></div></div>' +
      '<div class="da-grid">' +
      '<div class="da-col da-up"><h4 style="color:#FFC6A5;">Case for Higher Risk</h4><ul style="margin:0;padding-left:16px;font-size:12px;">' + upHtml + "</ul></div>" +
      '<div class="da-col da-down"><h4 style="color:#7CFFD4;">Case for Lower Risk</h4><ul style="margin:0;padding-left:16px;font-size:12px;">' + downHtml + "</ul></div>" +
      "</div>" +
      famPills +
      '<div class="card-hint" style="margin-top:8px;">Model uncertainty span: ' +
      R.num(((activePred.pMax - activePred.pMin) * 100).toFixed(1) + " pp", "radar.agreement") +
      " · conformal set <strong>{" + esc(activePred.conformal.set.join(", ")) + "}</strong>. Never certainty.</div>" +
      "</div>" +
      "</div>" +

      // Row 2: Live 6-Family Occlusion Why Bars + What-If Sliders
      '<div class="dash-grid-2">' +
      '<div class="card card-enter">' +
      '<div class="card-head"><div><h3 class="card-title">Why This Estimate? (Live 6-Family Occlusion)</h3><div class="card-hint">Each disjoint v4 input family replaced with its TRAIN mean</div></div></div>' +
      C.renderOcclusionSVG(occ) +
      "</div>" +

      '<div class="card card-enter">' +
      '<div class="card-head"><div><h3 class="card-title">What-If Simulator (Approximate)</h3><div class="card-hint">Adjust prior-year reports (n_l1) &amp; damaging strikes (d_l1); updates both risk &amp; expected count live</div></div>' +
      (st.radar.whatIfOn ? '<button type="button" class="btn btn-sm" id="whatif-reset-btn">Reset to Actual</button>' : "") + "</div>" +
      '<div class="filter-group" style="margin-bottom:12px;">' +
      '<label class="filter-label" for="whatif-n">Prior-year reports (n_l1): ' + R.num(C.fmtInt(st.radar.whatIfN), "radar.whatif", "Actual n_l1 = " + baseNL1) + "</label>" +
      '<input id="whatif-n" type="range" min="0" max="' + Math.max(100, baseNL1 * 3) + '" value="' + st.radar.whatIfN + '" style="width:100%;accent-color:var(--accent);"/>' +
      "</div>" +
      '<div class="filter-group">' +
      '<label class="filter-label" for="whatif-d">Prior-year damaging strikes (d_l1): ' + R.num(C.fmtInt(st.radar.whatIfD), "radar.whatif", "Actual d_l1 = " + baseDL1) + "</label>" +
      '<input id="whatif-d" type="range" min="0" max="' + Math.max(25, Math.min(st.radar.whatIfN, Math.max(25, baseDL1 * 4))) + '" value="' + Math.min(st.radar.whatIfD, st.radar.whatIfN) + '" style="width:100%;accent-color:var(--band-high);"/>' +
      "</div>" +
      '<div class="card-hint" style="margin-top:10px;">Recomputed dshare_l1 = ' +
      R.num(st.radar.whatIfN > 0 ? C.fmtPct(Math.min(st.radar.whatIfD, st.radar.whatIfN) / st.radar.whatIfN) : "0.0%", "radar.whatif") +
      " · Actual " + (year - 1) + " baseline: " + R.num(C.fmtInt(baseNL1), "radar.outcome") + " reports, " + R.num(C.fmtInt(baseDL1), "radar.outcome") + " damaging.</div>" +
      "</div>" +
      "</div>" +

      // Row 3: Airport History Chart + Airport Priorities
      '<div class="dash-grid-2">' +
      '<div class="card card-enter">' +
      '<div class="card-head"><div><h3 class="card-title">' + esc(ap.id) + " Strike History (1990–2025)</h3><div class=\"card-hint\">Blue = total reports · Orange = damaging · Dashed yellow = selected year</div></div></div>" +
      C.renderAirportHistorySVG(det.yearly, year <= 2025 ? year : null) +
      "</div>" +
      '<div class="card card-enter">' +
      '<div class="card-head"><div><h3 class="card-title">Data-Derived Monitoring Priorities (' + esc(ap.id) + ')</h3><div class="card-hint">Evidence tier: <strong>' + esc(prio.evidence) + "</strong> (" + R.num(C.fmtInt(prio.totalReports), "panel.priorities") + " reports)</div></div></div>" +
      '<ul style="margin:0 0 8px;padding-left:18px;font-size:13px;">' + prioHtml + "</ul>" +
      '<div class="card-hint">Damaging strikes 2021–2025 vs 2016–2020: ' +
      R.num(C.fmtInt(prio.dmgLast5), "panel.priorities") + " vs " + R.num(C.fmtInt(prio.dmgPrev5), "panel.priorities") +
      " (" + R.num((prio.delta5 >= 0 ? "+" : "") + C.fmtInt(prio.delta5), "panel.priorities") + ")</div>" +
      (prio.unkSpWarning ? '<div class="chip chip-warn" style="margin-top:8px;">Unknown-species share is ' + R.num(C.fmtPct(prio.unkSpShare), "panel.priorities") + " (&gt;40%): prioritize species ID logging.</div>" : "") +
      "</div>" +
      "</div>";

    wireRadarControls(container, bundle, st, rerender);
  }

  function wireRadarControls(container, bundle, st, rerender) {
    var searchEl = container.querySelector("#radar-ap-search");
    var selEl = container.querySelector("#radar-ap-select");
    if (searchEl && selEl) {
      searchEl.addEventListener("input", function () {
        var q = searchEl.value.trim().toLowerCase();
        var opts = selEl.options;
        var firstVis = -1;
        for (var i = 0; i < opts.length; i++) {
          var match = !q || opts[i].text.toLowerCase().indexOf(q) >= 0;
          opts[i].hidden = !match;
          if (match && firstVis < 0) firstVis = i;
        }
        if (q && firstVis >= 0 && opts[selEl.selectedIndex].hidden) {
          selEl.selectedIndex = firstVis;
        }
      });
      selEl.addEventListener("change", function () {
        st.radar.airportIdx = parseInt(selEl.value, 10);
        st.radar.whatIfOn = false;
        st.radar.whatIfN = null;
        root.StrikeRouter.syncHash(bundle, st);
        rerender();
      });
    }

    var pills = container.querySelectorAll("[data-ry]");
    for (var p = 0; p < pills.length; p++) {
      pills[p].addEventListener("click", function (ev) {
        st.radar.year = parseInt(ev.currentTarget.getAttribute("data-ry"), 10);
        st.radar.whatIfOn = false;
        st.radar.whatIfN = null;
        root.StrikeRouter.syncHash(bundle, st);
        rerender();
      });
    }

    var tm = container.querySelector("#radar-tm-slider");
    if (tm) {
      tm.addEventListener("input", function () {
        st.radar.year = parseInt(tm.value, 10);
        st.radar.whatIfOn = false;
        st.radar.whatIfN = null;
        root.StrikeRouter.syncHash(bundle, st);
        rerender();
      });
    }

    var wn = container.querySelector("#whatif-n");
    var wd = container.querySelector("#whatif-d");
    var wReset = container.querySelector("#whatif-reset-btn");
    if (wn) {
      wn.addEventListener("input", function () {
        st.radar.whatIfOn = true;
        st.radar.whatIfN = parseInt(wn.value, 10);
        if (st.radar.whatIfD > st.radar.whatIfN) st.radar.whatIfD = st.radar.whatIfN;
        rerender();
      });
    }
    if (wd) {
      wd.addEventListener("input", function () {
        st.radar.whatIfOn = true;
        st.radar.whatIfD = parseInt(wd.value, 10);
        rerender();
      });
    }
    if (wReset) {
      wReset.addEventListener("click", function () {
        st.radar.whatIfOn = false;
        st.radar.whatIfN = null;
        rerender();
      });
    }
  }

  root.StrikeRadarScreen = { renderRadar: renderRadar };
})(window);
