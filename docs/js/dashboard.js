/* ==========================================================================
   StrikeSense PS08 (v6 FIELD GUIDE x FLIGHT DECK) — Dashboard Screen
   Tournament Winner (Direction B): Sectional Cockpit Chart + ATC Strip Rack.
   Signature elements: D1 METAR sync, D2 Species Plates, D3 ATC Flight Strips
   & Strip Rack, D4 Sectional Chart Furniture (compass rose + grid ticks),
   D6 Care Layer & Sober Mode for fatal-event / serious-damage focus.
   Zero inline <style>, zero hardcoded stats, every number receipted.
   ========================================================================== */
(function (root) {
  "use strict";

  /* LAYOUT CONSTANT, NOT DATA — Sectional chart damaging-share ramp (>= 4.5:1 with white ink) */
  var STATE_COLOR_STEPS = [
    { max: 0.08, bg: "#1B6B4D", label: "Lower (<8%)" },
    { max: 0.13, bg: "#1B5E86", label: "Mid-Low (8-13%)" },
    { max: 0.18, bg: "#8F5200", label: "Elevated (13-18%)" },
    { max: 1.01, bg: "#A63300", label: "Higher (>=18%)" },
  ];

  /* LAYOUT CONSTANT, NOT DATA — Severity token references */
  var DMG_COLORS = {
    N: "var(--dmg-N)",
    M: "var(--dmg-M)",
    "M?": "var(--dmg-Mq)",
    S: "var(--dmg-S)",
    D: "var(--dmg-D)",
    U: "var(--dmg-U)",
  };

  /* LAYOUT CONSTANT, NOT DATA — Wilson minimum known-damage floors */
  var DEFAULT_MIN_KNOWN = 100;
  var SPECIES_MIN_KNOWN = 20;

  /* LAYOUT CONSTANT, NOT DATA — Diagnostic calculation methodology notes */
  var TAKEAWAY_FORMULAS = {
    T1: "Aggregated live from the year-state-species-damage cube under active filters. Damaging share = damaging / known (blank U rows excluded from denominator).",
    T2: "Compares earliest vs latest complete calendar year with matching rows in the active trend series. Fold change = end reports / start reports.",
    T3: "Ranks wildlife species groups by recorded damaging count (excluding Unknown bird unless it is the only group) with binomial 95% Wilson intervals.",
    T4: "Ranks US states and territories by damaging count and by 95% Wilson lower bound among states meeting the minimum known-damage floor.",
    T5: "Measures completeness directly in the filtered cube: unknown-airport/blank-state share (ZZZZ), blank-damage share (U), and Unknown bird species share.",
    T6: "Identifies the tracked airfield with the highest 95% Wilson lower bound among airfields meeting the minimum known-damage floor.",
  };

  var ui = {
    drawerOpen: false,
    drawerStateTab: "US",
    drawerStateQuery: "",
    apSearchQuery: "",
    apSearchOpen: false,
    tableSearch: "",
    tableShowAll: false,
    platesShowAll: false,
    speciesView: "plates", // "plates" | "chart" | "table"
    openHowId: null,
    inspectedStateIdx: null,
    emptyVariant: 0,
    stageMode: "chart", // "chart" | "murmuration" | "table"
    flightPlaying: false,
    flightSnap: null,
    flightCalmNote: false,
    scrubYear: null,
  };

  var cachedFlightBundleRef = null;
  var cachedFlightMeta = null;

  function toggleArrayVal(arr, val) {
    var idx = arr.indexOf(val);
    if (idx >= 0) arr.splice(idx, 1);
    else arr.push(val);
  }

  function getYearBounds(bundle) {
    var yMin = (bundle.meta && bundle.meta.years && bundle.meta.years[0]) || 1990;
    var yMax = (bundle.meta && bundle.meta.years && bundle.meta.years[1]) || 2025;
    var yPart = (bundle.meta && bundle.meta.partial_year) || 2026;
    return { min: yMin, max: yMax, partial: yPart };
  }

  function countActiveFilterDims(bundle, f) {
    var yb = getYearBounds(bundle);
    var count = 0;
    if (f.yearMin !== yb.min || f.yearMax !== yb.max) count++;
    if (f.include2026) count++;
    count += f.states.length + f.groups.length + f.damages.length;
    if (f.selectedAirport !== null) count++;
    count += f.compareAirports.length;
    if (f.fatalFocus) count++;
    return count;
  }

  function buildScopeNote(bundle, f) {
    var yb = getYearBounds(bundle);
    var parts = [];
    parts.push(f.yearMin + "\u2013" + (f.include2026 ? yb.partial + " (incl. partial)" : f.yearMax));
    if (f.states.length) parts.push("States: " + f.states.map(function (i) { return bundle.dict.states[i]; }).join(", "));
    if (f.groups.length) parts.push("Groups: " + f.groups.map(function (i) { return bundle.dict.groups[i]; }).join(", "));
    if (f.damages.length) parts.push("Damage: " + f.damages.map(function (i) { return bundle.dict.damage[i]; }).join(", "));
    return parts.join(" \u00B7 ");
  }

  function stateColorFor(stRec) {
    if (!stRec || stRec.reports === 0 || stRec.known === 0) return "#64748B";
    for (var i = 0; i < STATE_COLOR_STEPS.length; i++) {
      if (stRec.dmgShare < STATE_COLOR_STEPS[i].max) return STATE_COLOR_STEPS[i].bg;
    }
    return STATE_COLOR_STEPS[STATE_COLOR_STEPS.length - 1].bg;
  }

  function stateVolumeTier(reports, maxLogRep) {
    if (!reports || reports <= 0 || maxLogRep <= 0) return 0;
    var ratio = Math.log1p(reports) / maxLogRep;
    if (ratio < 0.45) return 1;
    if (ratio < 0.68) return 2;
    if (ratio < 0.86) return 3;
    return 4;
  }

  function renderScopeIcons(scopes, bundle, f, customTitle) {
    var esc = root.StrikeReceipts.escHtml;
    var I = root.StrikeIcons.UI;
    var yb = getYearBounds(bundle);
    var activeMap = {
      year: f.yearMin !== yb.min || f.yearMax !== yb.max || Boolean(f.include2026),
      state: f.states.length > 0,
      species: f.groups.length > 0,
      damage: f.damages.length > 0,
    };
    var labels = {
      year: "Year Range",
      state: "State / Territory",
      species: "Wildlife Species Group",
      damage: "Damage Level",
    };
    var tip = customTitle || ("Responds to: " + scopes.map(function (k) { return labels[k] || k; }).join(", "));
    var inner = scopes.map(function (k) {
      var cls = activeMap[k] ? (k === "damage" ? " is-amber" : " is-active") : "";
      var subTip = (labels[k] || k) + (activeMap[k] ? " (filtered)" : " (all)");
      return '<span class="fd-scope-dot' + cls + '" title="' + esc(subTip) + '">' + (I[k] || "") + "</span>";
    }).join("");
    return '<span class="fd-scope-icons" title="' + esc(tip) + '" aria-label="' + esc(tip) + '">' + inner + "</span>";
  }

  function getFlightMeta(bundle) {
    if (cachedFlightBundleRef === bundle && cachedFlightMeta) return cachedFlightMeta;
    var yb = getYearBounds(bundle);
    var yMin = yb.min, yMax = yb.partial;
    var nYears = yMax - yMin + 1;
    var yrRep = new Int32Array(nYears), yrKn = new Int32Array(nYears), yrDmg = new Int32Array(nYears), yrUnk = new Int32Array(nYears);
    var ysgd = bundle.cubes.ysgd.data;
    for (var i = 0; i < ysgd.length; i += 6) {
      var yi = ysgd[i] - yMin;
      if (yi < 0 || yi >= nYears) continue;
      var d = ysgd[i + 3], n = ysgd[i + 4];
      yrRep[yi] += n;
      if (d === 5) yrUnk[yi] += n;
      else { yrKn[yi] += n; if (d >= 1 && d <= 4) yrDmg[yi] += n; }
    }
    var series = [], byYear = {}, cum = 0, peakComplete = null;
    for (var k = 0; k < nYears; k++) {
      var yr = yMin + k;
      cum += yrRep[k];
      var rec = {
        year: yr, reports: yrRep[k], known: yrKn[k], damaging: yrDmg[k], unknown: yrUnk[k],
        dmgShare: yrKn[k] > 0 ? yrDmg[k] / yrKn[k] : null,
        unkShare: yrRep[k] > 0 ? yrUnk[k] / yrRep[k] : null,
        cumReports: cum, isPartial: yr === yb.partial,
      };
      series.push(rec);
      byYear[yr] = rec;
      if (!rec.isPartial && (!peakComplete || rec.reports > peakComplete.reports)) peakComplete = rec;
    }
    cachedFlightBundleRef = bundle;
    cachedFlightMeta = {
      yMin: yMin, yMax: yMax, yCompleteMax: yb.max, yPartial: yb.partial,
      series: series, byYear: byYear, startRec: byYear[yMin] || series[0],
      rec2019: byYear[2019] || null, rec2020: byYear[2020] || null,
      peakRec: peakComplete || series[series.length - 1], partialRec: byYear[yb.partial] || null,
    };
    return cachedFlightMeta;
  }

  function buildFlightNarrationHtml(bundle, yearOrNull, liveSnap) {
    var R = root.StrikeReceipts, C = root.StrikeCharts, fm = getFlightMeta(bundle);
    if (yearOrNull === null || yearOrNull === undefined) {
      var sR = fm.startRec, pR = fm.peakRec, d20 = fm.rec2020, d19 = fm.rec2019, p26 = fm.partialRec;
      var fold = sR && sR.reports > 0 ? pR.reports / sR.reports : null;
      var dipPct = (d20 && d19 && d19.reports > 0) ? (d20.reports - d19.reports) / d19.reports : null;
      var line =
        "<strong>Archive Arc (" + R.num(String(sR.year), "chart.trend") + "\u2013" + R.num(String(fm.yPartial), "chart.trend") + "):</strong> " +
        "Baseline " + R.num(String(sR.year), "chart.trend") + " logged " + R.num(C.fmtInt(sR.reports), "chart.trend") +
        " reports (" + R.num(C.fmtPct(sR.dmgShare), "chart.trend") + " damaging of known)";
      if (d20 && dipPct !== null) {
        line += " \u2192 " + R.num(String(d20.year), "chart.trend") + " dip (" +
          R.num((dipPct * 100).toFixed(1) + "%", "chart.trend") + " to " + R.num(C.fmtInt(d20.reports), "chart.trend") + ")";
      }
      line += " \u2192 peak year " + R.num(String(pR.year), "chart.trend") + " at " +
        R.num(C.fmtInt(pR.reports), "chart.trend") + " reports (" + R.num(fold !== null ? fold.toFixed(1) + "x" : "\u2014", "chart.trend") + ")";
      if (p26) line += " \u2192 partial " + R.num(String(p26.year), "chart.trend") + " (" + R.num(C.fmtInt(p26.reports), "chart.trend") + " reports).";
      else line += ".";
      return {
        isAmber: false,
        textHtml: line,
        metaHtml: "<span>Select Play Year Flight or any milestone above to inspect a single year.</span>",
      };
    }

    var yr = Math.max(fm.yMin, Math.min(fm.yMax, parseInt(yearOrNull, 10) || fm.yMin));
    var rec = fm.byYear[yr] || fm.startRec;
    var rep = liveSnap && liveSnap.year === yr ? liveSnap.reports : rec.reports;
    var dmg = liveSnap && liveSnap.year === yr ? liveSnap.damaging : rec.damaging;
    var dmgShare = liveSnap && liveSnap.year === yr ? liveSnap.dmgShare : rec.dmgShare;
    var unkShare = liveSnap && liveSnap.year === yr ? liveSnap.unkShare : rec.unkShare;
    var cumRep = liveSnap && liveSnap.year === yr ? liveSnap.cumulativeReports : rec.cumReports;
    var isAmber = yr === 2020 || yr === fm.peakRec.year || yr === fm.yPartial;
    var textHtml =
      "<strong>Year " + R.num(String(yr), "chart.trend") + (yr === fm.yPartial ? " (partial)" : "") + ":</strong> " +
      R.num(C.fmtInt(rep), "chart.trend") + " reports logged, " + R.num(C.fmtInt(dmg), "chart.trend") +
      " damaging (" + R.num(C.fmtPct(dmgShare), "chart.trend") + " of known), and " +
      R.num(C.fmtPct(unkShare), "sky.haze") + " blank damage code (U).";
    var metaHtml =
      "<span>Year: <strong>" + R.num(String(yr), "chart.trend") + "</strong></span>" +
      "<span>Reports: " + R.num(C.fmtInt(rep), "chart.trend") + "</span>" +
      "<span>Dmg %: " + R.num(C.fmtPct(dmgShare), "chart.trend") + "</span>" +
      "<span>Fog (U): " + R.num(C.fmtPct(unkShare), "sky.haze") + "</span>" +
      "<span>Cumulative: " + R.num(C.fmtInt(cumRep), "chart.trend") + "</span>";
    return { isAmber: isAmber, textHtml: textHtml, metaHtml: metaHtml };
  }

  function renderS2FogGaugeSVG(k, C) {
    var total = Math.max(1, k.reports || 1);
    var pNon = Math.max(0, (k.known || 0) - (k.damaging || 0)) / total;
    var pDmg = Math.max(0, k.damaging || 0) / total;
    var pUnk = Math.max(0, k.unkDmgCount || 0) / total;
    var W = 320, H = 56, pad = 6, barY = 20, barH = 14, bw = W - pad * 2;
    var wNon = pNon * bw, wDmg = pDmg * bw, wUnk = pUnk * bw;
    var fogMarkerX = pad + (1 - pUnk) * bw;
    return (
      '<svg class="chart-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Fog of the Unknown damage breakdown">' +
      '<defs><pattern id="fdFogHatch" width="6" height="6" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">' +
      '<line x1="0" y1="0" x2="0" y2="6" stroke="var(--text-primary)" stroke-width="1.5" opacity="0.22"/></pattern></defs>' +
      '<text x="' + pad + '" y="12" fill="var(--chart-axis)" font-size="9.5" font-weight="700">RECORDED (' + C.fmtPct(1 - pUnk) + ")</text>" +
      '<text x="' + (W - pad) + '" y="12" text-anchor="end" fill="var(--chart-label)" font-size="9.5" font-weight="700">BLANK U FOG (' + C.fmtPct(pUnk) + ")</text>" +
      '<rect x="' + pad + '" y="' + barY + '" width="' + bw + '" height="' + barH + '" rx="4" fill="var(--chart-grid)"/>' +
      (wNon > 0.5 ? '<rect x="' + pad + '" y="' + barY + '" width="' + wNon.toFixed(1) + '" height="' + barH + '" rx="3" fill="var(--dmg-N)"/>' : "") +
      (wDmg > 0.5 ? '<rect x="' + (pad + wNon).toFixed(1) + '" y="' + barY + '" width="' + wDmg.toFixed(1) + '" height="' + barH + '" fill="var(--dmg-Mq)"/>' : "") +
      (wUnk > 0.5 ? '<rect x="' + (pad + wNon + wDmg).toFixed(1) + '" y="' + barY + '" width="' + wUnk.toFixed(1) + '" height="' + barH + '" rx="2" fill="var(--dmg-U)"/>' : "") +
      (wUnk > 0.5 ? '<rect x="' + (pad + wNon + wDmg).toFixed(1) + '" y="' + barY + '" width="' + wUnk.toFixed(1) + '" height="' + barH + '" rx="2" fill="url(#fdFogHatch)" pointer-events="none"/>' : "") +
      '<line x1="' + fogMarkerX.toFixed(1) + '" y1="' + (barY - 3) + '" x2="' + fogMarkerX.toFixed(1) + '" y2="' + (barY + barH + 3) + '" stroke="var(--chart-label)" stroke-width="1.6"/>' +
      '<text x="' + pad + '" y="49" fill="var(--dmg-N)" font-size="9.5">\u25A0 None</text>' +
      '<text x="' + (pad + 54) + '" y="49" fill="var(--dmg-Mq)" font-size="9.5">\u25A0 Damaging</text>' +
      '<text x="' + (W - pad) + '" y="49" text-anchor="end" fill="var(--chart-axis)" font-size="9.5">\u25A0 Blank U (Sky Haze)</text>' +
      "</svg>"
    );
  }

  function buildDiagnosticTakeaways(bundle, agg, f, R, C) {
    var esc = R.escHtml, k = agg.kpis, items = [];
    var knownShare = k.reports > 0 ? k.known / k.reports : null;
    items.push({
      id: "T1", label: "01 \u00B7 Scope Summary", color: "var(--accent)",
      body: k.reports > 0
        ? "Active slice holds " + R.num(C.fmtInt(k.reports), "insight.cards") + " reports; " +
          R.num(C.fmtPct(knownShare), "insight.cards") + " record a damage level, and " +
          R.num(C.fmtPct(k.dmgShare), "insight.cards") + " of those were damaging."
        : "No strike records match the current filters.",
    });

    var completeTrend = agg.trend.filter(function (t) { return !t.isPartial && t.reports > 0; });
    var t2Body = completeTrend.length >= 2
      ? "From " + R.num(String(completeTrend[0].year), "insight.cards") + " to " +
        R.num(String(completeTrend[completeTrend.length - 1].year), "insight.cards") +
        ", reports shifted " + R.num((completeTrend[completeTrend.length - 1].reports / Math.max(1, completeTrend[0].reports)).toFixed(1) + "x", "insight.cards") +
        " while damaging share moved from " + R.num(C.fmtPct(completeTrend[0].dmgShare), "insight.cards") +
        " to " + R.num(C.fmtPct(completeTrend[completeTrend.length - 1].dmgShare), "insight.cards") + "."
      : "Widen the year range to compare multi-year reporting drift.";
    items.push({ id: "T2", label: "02 \u00B7 Era Drift", color: "var(--band-mod)", body: t2Body });

    var unkGrpIdx = bundle.dict.groups.indexOf("Unknown bird");
    var grpPool = agg.groups.filter(function (g) { return g.g !== unkGrpIdx && g.damaging > 0; });
    if (!grpPool.length) grpPool = agg.groups.filter(function (g) { return g.damaging > 0; });
    grpPool = grpPool.slice().sort(function (a, b) { return b.damaging - a.damaging; });
    var t3Body = grpPool.length
      ? "<strong>" + esc(grpPool[0].name) + "</strong> leads recorded damaging strikes with " +
        R.num(C.fmtInt(grpPool[0].damaging), "insight.cards") + " hits (" +
        R.num(C.fmtPct(grpPool[0].dmgShare), "insight.cards") + " of known; 95% CI " +
        R.num(C.fmtPct(grpPool[0].ciLo), "insight.cards") + "\u2013" + R.num(C.fmtPct(grpPool[0].ciHi), "insight.cards") + ")."
      : "No damaging species-group strikes recorded in the active slice.";
    items.push({ id: "T3", label: "03 \u00B7 Leading Species", color: "var(--band-high)", body: t3Body });

    var validStates = agg.states.filter(function (s) { return s.reports > 0 && s.region !== "Unknown" && s.region !== "Foreign"; });
    if (!validStates.length) validStates = agg.states.filter(function (s) { return s.reports > 0; });
    var byDmg = validStates.slice().sort(function (a, b) { return b.damaging - a.damaging; });
    var qualLB = validStates.filter(function (s) { return s.known >= DEFAULT_MIN_KNOWN; }).sort(function (a, b) { return b.ciLo - a.ciLo; });
    var t4Body = byDmg.length && byDmg[0].damaging > 0
      ? "<strong>" + esc(byDmg[0].code) + "</strong> logs the most damaging strikes (" + R.num(C.fmtInt(byDmg[0].damaging), "insight.cards") + ")." +
        (qualLB.length ? " By 95% Wilson lower bound, <strong>" + esc(qualLB[0].code) + "</strong> leads at " + R.num(C.fmtPct(qualLB[0].ciLo), "insight.cards") + "." : "")
      : "No state-level damaging strikes match the active filters.";
    items.push({ id: "T4", label: "04 \u00B7 State Hotspots", color: "var(--band-low)", body: t4Body });

    items.push({
      id: "T5", label: "05 \u00B7 Reporting Limits", color: "var(--band-unk)",
      body: k.reports > 0
        ? R.num(C.fmtPct(k.unkStateShare), "insight.cards") + " lack a known airport (<strong>ZZZZ</strong>), " +
          R.num(C.fmtPct(k.unkDmgShare), "insight.cards") + " lack a damage code (<strong>U</strong>), and " +
          R.num(C.fmtPct(k.unkSpShare), "insight.cards") + " are logged as Unknown bird."
        : "No reports in scope to measure reporting completeness.",
    });

    var apQual = agg.airports.filter(function (a) { return a.known >= DEFAULT_MIN_KNOWN; }).sort(function (a, b) { return b.wilsonLo - a.wilsonLo; });
    var t6ApIdx = apQual.length ? apQual[0].a : null;
    items.push({
      id: "T6", label: "06 \u00B7 Airfield Spotlight", color: "var(--accent-2)", airportIdx: t6ApIdx,
      body: apQual.length
        ? "<strong>" + esc(apQual[0].id) + "</strong> (" + esc(root.StrikeCopy.titleCaseAirport(apQual[0].name)) + ", " + esc(apQual[0].state) +
          ") leads tracked airfields at 95% lower bound " + R.num(C.fmtPct(apQual[0].wilsonLo), "insight.cards") +
          " (" + R.num(C.fmtPct(apQual[0].dmgShare), "insight.cards") + " across " + R.num(C.fmtInt(apQual[0].known), "insight.cards") + " known)."
        : "Lower the minimum known threshold below to inspect smaller airfields.",
    });
    return items;
  }

  /* D3 ATC Flight Strip builder (shared by quick-pick strip rack & 3-airport compare rack) */
  function buildFlightStripHtml(bundle, row, st, isCompareCard) {
    var R = root.StrikeReceipts, C = root.StrikeCharts, ST = root.StrikeStats, I = root.StrikeIcons, esc = R.escHtml;
    var det = ST.getAirportDetail(bundle, row.a, st.filters);
    var band = row.known >= 20 ? (row.wilsonLo >= 0.22 ? "HIGH" : (row.wilsonLo >= 0.12 ? "MODERATE" : "LOW")) : "NA";
    var tabChar = band === "NA" ? "\u2014" : band[0];
    var inCmp = st.filters.compareAirports.indexOf(row.a) >= 0;
    var cmpFull = !inCmp && st.filters.compareAirports.length >= 3;
    var isSel = st.filters.selectedAirport === row.a;
    var sparkCol = band === "HIGH" ? "var(--band-high)" : (band === "MODERATE" ? "var(--band-mod)" : "var(--accent)");

    return (
      '<article class="flight-strip' + (isSel ? " active" : "") + '" aria-label="Flight strip ' + esc(row.id) + '">' +
      '<div class="strip-tab strip-tab-' + band + '" title="Risk tier: ' + band + '">' + tabChar + "</div>" +
      '<button type="button" class="strip-body" data-open-ap="' + row.a + '">' +
      '<span class="strip-code">' + esc(row.id) + " \u00B7 " + esc(row.state) + "</span>" +
      '<span class="strip-name" title="' + esc(root.StrikeCopy.titleCaseAirport(row.name)) + '">' + esc(root.StrikeCopy.titleCaseAirport(row.name)) + "</span>" +
      '<span class="strip-name">' + R.num(C.fmtInt(row.reports), "table.airports") + " rpts \u00B7 LB " + R.num(C.fmtPct(row.known > 0 ? row.wilsonLo : null), "table.airports") + "</span>" +
      "</button>" +
      '<div class="strip-right">' +
      '<span class="strip-metric">' + R.num(C.fmtPct(row.known > 0 ? row.dmgShare : null), "table.airports") + "</span>" +
      I.renderSparklineSVG(det.yearly, sparkCol) +
      '<div class="strip-actions">' +
      (isCompareCard
        ? '<a class="btn btn-sm btn-ghost" href="#radar?a=' + encodeURIComponent(row.id) + '&y=2025">Radar</a>' +
          '<button type="button" class="chip-remove" data-rm="cmpap" data-val="' + row.a + '" aria-label="Remove ' + esc(row.id) + '">\u2715</button>'
        : '<button type="button" class="btn btn-sm' + (inCmp ? " btn-primary" : "") + '" data-toggle-cmp="' + row.a + '"' + (cmpFull ? " disabled" : "") + ">" + (inCmp ? "\u2713 Rack" : "+ Rack") + "</button>") +
      "</div>" +
      "</div>" +
      "</article>"
    );
  }

  /* ========================================================================
     Main Render Entry Point: window.StrikeDashboardScreen.renderDashboard
     ======================================================================== */
  function renderDashboard(container, bundle, st, rerender) {
    var R = root.StrikeReceipts, C = root.StrikeCharts, ST = root.StrikeStats, CP = root.StrikeCopy, I = root.StrikeIcons;
    var esc = R.escHtml;
    var yb = getYearBounds(bundle);
    var f = st.filters;
    f.states = f.states || [];
    f.groups = f.groups || [];
    f.damages = f.damages || [];
    f.compareAirports = f.compareAirports || [];
    st.dashSort = st.dashSort || { col: "wilsonLo", dir: "desc", minN: DEFAULT_MIN_KNOWN };
    st.tableViews = st.tableViews || {};

    if (root.StrikeMurmuration && root.StrikeMurmuration.getMetrics) {
      if (!root.StrikeMurmuration.getMetrics().yearFlightActive) ui.flightPlaying = false;
    }
    if (root.StrikeRouter && root.StrikeRouter.syncHash) root.StrikeRouter.syncHash(bundle, st);

    // 1. Live client-side cube aggregation
    var agg = ST.aggregateDashboard(bundle, f);
    var k = agg.kpis;
    var scopeNote = buildScopeNote(bundle, f);
    var yearLbl = f.yearMin + "-" + (f.include2026 ? yb.partial : f.yearMax);

    // Sober Mode check: triggered when fatal focus is active OR damage filters include S (3) or D (4)
    var hasSevereDmg = f.damages.indexOf(3) >= 0 || f.damages.indexOf(4) >= 0;
    var isSober = Boolean(f.fatalFocus || hasSevereDmg);
    if (root.StrikeSober) {
      root.StrikeSober.setSober(isSober, isSober ? "Fatal-event or serious-damage (S/D) scope" : "");
    }

    // 2. Drive Murmuration, Focus Dimming & D1 METAR Line
    var dmgVal = k.dmgShare !== null ? k.dmgShare : 0;
    var unkVal = k.unkDmgShare !== null ? k.unkDmgShare : 0;
    var skyBand = dmgVal >= 0.22 ? "HIGH" : (dmgVal >= 0.13 ? "MODERATE" : "LOW");
    root.StrikeSky.setFocusDim(ui.stageMode !== "murmuration");
    root.StrikeSky.setSkyState({
      formation: "timeline",
      prob: Math.min(1, dmgVal * 2.2),
      band: skyBand,
      haze: unkVal,
    });
    root.StrikeSky.renderMetar(bundle, k, yearLbl, scopeNote);

    var finnTip = isSober
      ? "Showing descriptive fatal-event and serious-damage records. Across the active slice, " +
        R.num(C.fmtInt(k.fatalReports), "kpi.fatal") + " reports record fatalities and " +
        R.num(C.fmtInt(k.serious), "kpi.dmg_share") + " record substantial or destroyed outcomes."
      : (k.reports > 0
          ? "Inspecting " + R.num(C.fmtInt(k.reports), "kpi.reports") + " verified FAA reports (" +
            R.num(C.fmtPct(k.dmgShare), "kpi.dmg_share") + " damaging of known). Toggle Receipts or select any figure to inspect its formula."
          : esc(CP.pickEmptyLine("dashboard", ui.emptyVariant)));
    root.StrikeMascot.updateMascot(skyBand, finnTip);

    // 3. Screen Header (1 headline sentence + 1 primary action + Fog of Unknown sentence)
    var flightBtnLabel = ui.flightPlaying
      ? I.UI.stop + " <span>Stop Flight \u00B7 " + (ui.flightSnap ? ui.flightSnap.year : yb.min) + "</span>"
      : I.UI.play + " <span>Play Year Flight</span>";

    var headerHtml =
      '<header class="screen-header">' +
      "<div>" +
      '<div class="screen-eyebrow">Field Guide \u00D7 Flight Deck \u00B7 Archive Dashboard</div>' +
      '<h1 class="screen-headline">' +
      (k.reports > 0
        ? R.num(C.fmtInt(k.reports), "kpi.reports", "Matching strike reports", scopeNote) +
          " FAA strike reports across " + R.num(C.fmtInt(k.airportsReporting), "kpi.airports") +
          " tracked airfields, with " + R.num(C.fmtPct(k.dmgShare), "kpi.dmg_share") + " of known strikes causing damage."
        : "Zero strike records match the active filter combination.") +
      "</h1>" +
      '<p class="screen-sub">Fog of the Unknown: ' +
      R.num(C.fmtPct(k.unkDmgShare), "sky.haze", C.fmtInt(k.unkDmgCount) + " blank U / " + C.fmtInt(k.reports) + " reports") +
      " of reports in this scope carry a blank damage code (U) and control the sky haze.</p>" +
      "</div>" +
      '<button type="button" id="fd-play-flight" class="btn' + (isSober ? "" : " btn-primary") + '" aria-pressed="' + Boolean(ui.flightPlaying) + '">' + (isSober && !ui.flightPlaying ? "Step Year by Year" : flightBtnLabel) + "</button>" +
      "</header>";

    // 4. Primary 5-Readout Instrument KPI Strip (strict aligned baseline, zero icon clutter)
    var baselineTotal = f.include2026 ? bundle.meta.rows_total : bundle.meta.rows_1990_2025;
    var kpiStripHtml =
      '<section class="fd-kpi-strip" aria-label="Primary archive indicators">' +
      '<article class="fd-kpi-cell">' +
      '<div class="fd-kpi-top"><span class="fd-kpi-lbl">Reports</span></div>' +
      '<div class="fd-kpi-num is-cyan">' + R.num(C.fmtInt(k.reports), "kpi.reports", "Filtered reports", scopeNote) + "</div>" +
      '<div class="fd-kpi-sub">of ' + R.num(C.fmtInt(baselineTotal), "meta.audit") + " (" + esc(f.include2026 ? "incl. " + yb.partial : "complete years") + ")</div>" +
      "</article>" +
      '<article class="fd-kpi-cell">' +
      '<div class="fd-kpi-top"><span class="fd-kpi-lbl">Damaging Share</span></div>' +
      '<div class="fd-kpi-num is-amber">' + R.num(C.fmtPct(k.dmgShare), "kpi.dmg_share", C.fmtInt(k.damaging) + " / " + C.fmtInt(k.known) + " known", scopeNote) + "</div>" +
      '<div class="fd-kpi-sub">' + R.num(C.fmtInt(k.damaging), "kpi.dmg_share") + " / " + R.num(C.fmtInt(k.known), "kpi.dmg_share") + " known</div>" +
      "</article>" +
      '<article class="fd-kpi-cell">' +
      '<div class="fd-kpi-top"><span class="fd-kpi-lbl">Unknown / Fog U</span></div>' +
      '<div class="fd-kpi-num">' + R.num(C.fmtPct(k.unkDmgShare), "kpi.unk_dmg", C.fmtInt(k.unkDmgCount) + " blank U", scopeNote) + "</div>" +
      '<div class="fd-kpi-sub">' + R.num(C.fmtInt(k.unkDmgCount), "kpi.unk_dmg") + " blank U reports</div>" +
      '<div class="fd-kpi-bar" aria-hidden="true"><span style="width:' + ((unkVal || 0) * 100).toFixed(1) + '%;"></span></div>' +
      "</article>" +
      '<article class="fd-kpi-cell">' +
      '<div class="fd-kpi-top"><span class="fd-kpi-lbl">Active Airfields</span></div>' +
      '<div class="fd-kpi-num">' + R.num(C.fmtInt(k.airportsReporting), "kpi.airports") + "</div>" +
      '<div class="fd-kpi-sub">of ' + R.num(C.fmtInt(bundle.meta.airport_counts.ayd_cube_ge50_non_fn), "meta.audit") + " tracked airfields</div>" +
      "</article>" +
      '<button type="button" class="fd-kpi-cell fd-kpi-cell-sober" id="btn-fatal-focus" aria-pressed="' + Boolean(f.fatalFocus) + '" title="Inspect fatal-event and serious-injury summary in Sober Mode">' +
      '<div class="fd-kpi-top"><span class="fd-kpi-lbl">Fatal-Event Reports</span></div>' +
      '<div class="fd-kpi-num">' + R.num(C.fmtInt(k.fatalReports), "kpi.fatal", "Reports with recorded fatalities", scopeNote) + "</div>" +
      '<div class="fd-kpi-sub">Descriptive \u00B7 ' + R.num(C.fmtInt(k.serious), "kpi.dmg_share") + " serious (S/D)</div>" +
      "</button>" +
      "</section>";

    // Optional Sober Mode quiet panel when user inspects fatal/serious outcomes (balanced 2-column colophon)
    var soberPanelHtml = "";
    if (isSober) {
      soberPanelHtml =
        '<section class="dedication-panel sober-copy" id="sober-fatal-panel" aria-label="Fatal-event and serious-damage note">' +
        '<div>' +
        '<p class="dedication-lead">Behind every row is a person who filed a report.</p>' +
        '<p class="dedication-body">This scope includes ' + R.num(C.fmtInt(k.fatalReports), "kpi.fatal") +
        " reports with recorded human fatalities and " + R.num(C.fmtInt(k.serious), "kpi.dmg_share") +
        " reports coded as Substantial (S) or Destroyed (D). These counts are presented strictly as descriptive historical records and are never modelled or gamified.</p>" +
        (f.fatalFocus ? '<div style="margin-top:12px;"><button type="button" class="btn btn-sm" id="btn-exit-fatal-focus">Return to Standard View</button></div>' : "") +
        "</div>" +
        '<div class="dedication-stats">' +
        '<div><span class="dedication-stat-val">' + R.num(C.fmtInt(k.fatalReports), "kpi.fatal") + '</span><span class="dedication-stat-lbl">Fatal-event reports</span></div>' +
        '<div><span class="dedication-stat-val">' + R.num(C.fmtInt(k.serious), "kpi.dmg_share") + '</span><span class="dedication-stat-lbl">Serious damage (S/D)</span></div>' +
        '<div><span class="dedication-stat-val">Descriptive</span><span class="dedication-stat-lbl">Never modelled</span></div>' +
        "</div>" +
        "</section>";
    }

    // 5. Clean Control Bar (5 visible interactive controls <= 7; rest live inside More Filters drawer)
    var activeFilterCount = countActiveFilterDims(bundle, f);
    var y0Opts = "", y1Opts = "";
    for (var yrOpt = yb.min; yrOpt <= yb.max; yrOpt++) {
      y0Opts += '<option value="' + yrOpt + '"' + (yrOpt === f.yearMin ? " selected" : "") + ">" + yrOpt + "</option>";
      y1Opts += '<option value="' + yrOpt + '"' + (yrOpt === f.yearMax ? " selected" : "") + ">" + yrOpt + "</option>";
    }

    var activeChips = [];
    if (f.yearMin !== yb.min || f.yearMax !== yb.max) {
      activeChips.push('<span class="chip chip-info">' + I.UI.year + " " + f.yearMin + "\u2013" + f.yearMax + '<button type="button" class="chip-remove" data-rm="years" aria-label="Reset year range">\u2715</button></span>');
    }
    if (f.include2026) {
      activeChips.push('<span class="chip chip-warn">' + yb.partial + ' partial<button type="button" class="chip-remove" data-rm="p26" aria-label="Exclude partial year">\u2715</button></span>');
    }
    for (var fsi = 0; fsi < f.states.length; fsi++) {
      var sIdxC = f.states[fsi];
      activeChips.push('<span class="chip">' + I.UI.state + " " + esc(bundle.dict.states[sIdxC]) + '<button type="button" class="chip-remove" data-rm="state" data-val="' + sIdxC + '" aria-label="Remove state">\u2715</button></span>');
    }
    for (var fgi = 0; fgi < f.groups.length; fgi++) {
      var gIdxC = f.groups[fgi];
      activeChips.push('<span class="chip">' + I.UI.species + " " + esc(bundle.dict.groups[gIdxC]) + '<button type="button" class="chip-remove" data-rm="group" data-val="' + gIdxC + '" aria-label="Remove group">\u2715</button></span>');
    }
    for (var fdi = 0; fdi < f.damages.length; fdi++) {
      var dIdxC = f.damages[fdi];
      var dCodeC = bundle.dict.damage[dIdxC];
      activeChips.push('<span class="chip"><span class="fd-dmg-dot" style="background:' + DMG_COLORS[dCodeC] + '"></span>' + esc(CP.DAMAGE_LABELS[dCodeC] || dCodeC) + '<button type="button" class="chip-remove" data-rm="damage" data-val="' + dIdxC + '" aria-label="Remove damage">\u2715</button></span>');
    }

    var drawerHtml = "";
    if (ui.drawerOpen) {
      var grpChipsHtml = bundle.dict.groups.map(function (gn, gi) {
        var gAct = f.groups.indexOf(gi) >= 0;
        return '<button type="button" class="chip chip-btn' + (gAct ? " active" : "") + '" data-toggle-group="' + gi + '" aria-pressed="' + gAct + '">' + esc(gn) + "</button>";
      }).join("");
      var dmgChipsHtml = bundle.dict.damage.map(function (dc, di) {
        var dAct = f.damages.indexOf(di) >= 0;
        return '<button type="button" class="chip chip-btn' + (dAct ? " active" : "") + '" data-toggle-dmg="' + di + '" aria-pressed="' + dAct + '"><span class="fd-dmg-dot" style="background:' + DMG_COLORS[dc] + '"></span>' + esc(CP.DAMAGE_LABELS[dc] || dc) + "</button>";
      }).join("");

      drawerHtml =
        '<div class="fd-drawer" id="fd-filters-drawer" role="region" aria-label="More filters and options">' +
        '<div class="fd-drawer-mobile-top">' +
        '<div class="fd-year-seg" style="flex-wrap:wrap;">' +
        '<span class="fd-micro-label">Years</span>' +
        '<select id="fd-y0-mob" class="fd-select" aria-label="Start year (mobile)">' + y0Opts + "</select>" +
        "<span>\u2013</span>" +
        '<select id="fd-y1-mob" class="fd-select" aria-label="End year (mobile)">' + y1Opts + "</select>" +
        "</div>" +
        '<div class="fd-ap-wrap" style="max-width:100%;"><input id="fd-ap-search-mob" class="fd-ap-input" type="search" autocomplete="off" placeholder="Search airport ICAO or city..." value="' + esc(ui.apSearchQuery) + '"/>' +
        '<div id="fd-ap-results-mob" class="fd-ap-drop" style="display:' + (ui.apSearchOpen && ui.apSearchQuery.trim() ? "flex" : "none") + ';">' +
        (ui.apSearchOpen && ui.apSearchQuery.trim() ? buildAirportSearchHtml(bundle, f, ui.apSearchQuery, C, esc) : "") + "</div></div>" +
        "</div>" +

        '<div class="chip-row">' +
        '<button type="button" id="fd-p26" class="chip chip-btn' + (f.include2026 ? " active" : "") + '" aria-pressed="' + Boolean(f.include2026) + '">Include Partial ' + yb.partial + " Reports</button>" +
        '<span class="fd-panel-sub">Season slicing is unavailable because the FAA source files store calendar year only (no month column).</span>' +
        "</div>" +

        '<div class="fd-drawer-grid">' +
        '<div class="fd-drawer-col">' +
        '<div class="fd-drawer-head"><span class="fd-micro-label">' + I.UI.state + " States &amp; Territories</span>" +
        '<div class="chip-row">' +
        ["US", "TERR", "OTHER", "ALL"].map(function (tb) {
          return '<button type="button" class="btn btn-sm' + (ui.drawerStateTab === tb ? " btn-primary" : "") + '" data-st-tab="' + tb + '">' + tb + "</button>";
        }).join("") + "</div></div>" +
        '<input type="search" id="fd-st-search" class="input" placeholder="Filter state code (TX, CA, PR)..." value="' + esc(ui.drawerStateQuery) + '" aria-label="Filter state chips"/>' +
        '<div class="fd-state-scroll" id="fd-st-chip-grid">' + buildStateDrawerChipsHtml(bundle, f) + "</div>" +
        "</div>" +

        '<div class="fd-drawer-col">' +
        '<div class="fd-drawer-head"><span class="fd-micro-label">' + I.UI.species + " Wildlife Species Groups</span>" +
        (f.groups.length ? '<button type="button" class="btn btn-sm btn-ghost" id="fd-clear-groups">Clear</button>' : "") + "</div>" +
        '<div class="chip-row">' + grpChipsHtml + "</div>" +
        "</div>" +

        '<div class="fd-drawer-col">' +
        '<div class="fd-drawer-head"><span class="fd-micro-label">' + I.UI.damage + " Damage Level</span>" +
        (f.damages.length ? '<button type="button" class="btn btn-sm btn-ghost" id="fd-clear-dmgs">Clear</button>' : "") + "</div>" +
        '<div class="chip-row">' + dmgChipsHtml + "</div>" +
        '<div class="fd-panel-sub">Selecting Substantial (S) or Destroyed (D) switches to Sober Mode automatically.</div>' +
        "</div>" +
        "</div></div>";
    }

    var barResetId = k.reports === 0 ? "fd-bar-reset" : "btn-reset-filters";
    var controlBarHtml =
      '<section class="fd-ctrl-shell" aria-label="Archive filter controls">' +
      '<div class="fd-ctrl-bar">' +
      '<div class="fd-desktop-inline">' +
      '<div class="fd-year-seg">' +
      '<label class="fd-micro-label" for="fd-y0">' + I.UI.year + " Years</label>" +
      '<select id="fd-y0" class="fd-select" aria-label="Start year">' + y0Opts + "</select>" +
      "<span>\u2013</span>" +
      '<select id="fd-y1" class="fd-select" aria-label="End year">' + y1Opts + "</select>" +
      "</div>" +
      '<div class="fd-ap-wrap">' +
      '<label class="sr-only" for="fd-ap-search">Search airport to inspect or add to strip rack</label>' +
      '<input id="fd-ap-search" class="fd-ap-input" type="search" autocomplete="off" placeholder="Airport ICAO or city..." value="' + esc(ui.apSearchQuery) + '"/>' +
      '<div id="fd-ap-results" class="fd-ap-drop" style="display:' + (ui.apSearchOpen && ui.apSearchQuery.trim() ? "flex" : "none") + ';">' +
      (ui.apSearchOpen && ui.apSearchQuery.trim() ? buildAirportSearchHtml(bundle, f, ui.apSearchQuery, C, esc) : "") +
      "</div></div>" +
      "</div>" +
      '<button type="button" id="fd-filters-toggle" class="btn btn-sm" aria-expanded="' + Boolean(ui.drawerOpen) + '" aria-controls="fd-filters-drawer">' +
      I.UI.sliders + " <span>Filters</span>" +
      (activeFilterCount > 0 ? '<span class="fd-badge-cnt">' + activeFilterCount + "</span>" : "") + "</button>" +
      '<button type="button" id="' + barResetId + '" class="btn btn-sm">Reset</button>' +
      "</div>" +
      '<div class="fd-active-strip" aria-live="polite"><span class="fd-micro-label">Scope:</span>' +
      (activeChips.length ? activeChips.join("") : "<span>Complete 1990\u20132025 FAA archive (no filters narrowed)</span>") + "</div>" +
      drawerHtml +
      "</section>";

    // 6. Kind Empty State (what happened, why, one clear next step)
    if (k.reports === 0) {
      container.innerHTML =
        '<div class="fd-deck">' + headerHtml + kpiStripHtml + controlBarHtml +
        '<section class="fd-empty card-enter" role="status" aria-live="polite">' +
        '<span class="fd-micro-label">Zero Matching Records</span>' +
        '<h2 style="margin:0;font-family:var(--font-serif);font-size:var(--t-lg);">No records match this filter slice</h2>' +
        '<p style="margin:0;color:var(--text-secondary);">' + esc(CP.pickEmptyLine("dashboard", ui.emptyVariant)) + "</p>" +
        '<button type="button" class="btn btn-primary" id="btn-reset-filters">Reset All Filters</button>' +
        "</section></div>";
      wireDashboardEvents(container, bundle, st, agg, {}, rerender);
      return;
    }

    // 7. Timeline Stage + Right Progressive Disclosure Dock
    var fm = getFlightMeta(bundle);
    var activeScrubYear = ui.flightPlaying && ui.flightSnap ? ui.flightSnap.year : ui.scrubYear;
    var narr = buildFlightNarrationHtml(bundle, activeScrubYear, ui.flightSnap);
    var scrubSliderVal = activeScrubYear !== null ? activeScrubYear : fm.yMax;
    var initProgPct = activeScrubYear !== null ? Math.max(0, Math.min(100, ((activeScrubYear - fm.yMin) / Math.max(1, fm.yMax - fm.yMin)) * 100)) : 100;
    var murMetrics = (root.StrikeMurmuration && root.StrikeMurmuration.getMetrics) ? root.StrikeMurmuration.getMetrics() : { activeBirds: 0, reportsPerBird: 0 };

    var stageBodyHtml = "";
    if (ui.stageMode === "table") {
      stageBodyHtml =
        '<div class="table-wrap" style="max-height:300px;overflow-y:auto;">' +
        '<table class="data-table"><thead><tr><th>Year</th><th class="num">Reports</th><th class="num">Known</th><th class="num">Damaging</th><th class="num">Damaging %</th><th class="num">Unknown %</th></tr></thead><tbody>' +
        agg.trend.map(function (t) {
          return "<tr><td>" + R.num(String(t.year) + (t.isPartial ? " (partial)" : ""), "chart.trend") + "</td>" +
            '<td class="num">' + R.num(C.fmtInt(t.reports), "chart.trend") + "</td>" +
            '<td class="num">' + R.num(C.fmtInt(t.known), "chart.trend") + "</td>" +
            '<td class="num">' + R.num(C.fmtInt(t.damaging), "chart.trend") + "</td>" +
            '<td class="num">' + R.num(C.fmtPct(t.dmgShare), "chart.trend") + "</td>" +
            '<td class="num">' + R.num(C.fmtPct(t.unkShare), "chart.trend") + "</td></tr>";
        }).join("") + "</tbody></table></div>";
    } else if (ui.stageMode === "murmuration") {
      stageBodyHtml =
        '<div class="fd-sky-viewport" aria-label="Open Murmuration sky observation viewport">' +
        '<div class="fd-sky-hud-top">' +
        '<span class="fd-sky-pill">Timeline Flock \u00B7 ' + R.num(String(fm.yMin), "chart.trend") + "\u2013" + R.num(String(fm.yMax), "chart.trend") + "</span>" +
        '<span class="fd-sky-pill" id="fd-flight-year-badge">' + (activeScrubYear !== null ? ("Year " + R.num(String(activeScrubYear), "chart.trend")) : "All Years Active") + "</span>" +
        "</div>" +
        '<div class="fd-sky-hud-bot">' +
        "<span>Scale: 1 bird = " + R.num(C.fmtInt(murMetrics.reportsPerBird || 0), "murmuration.scale") + " reports</span>" +
        "<span>Active flock: " + R.num(C.fmtInt(murMetrics.activeBirds || 0), "murmuration.scale") + " birds</span>" +
        "</div></div>";
    } else {
      stageBodyHtml = '<div class="fd-chart-well">' + C.renderTrendSVG(agg.trend) + "</div>";
    }

    var milestoneList = [
      { yr: fm.yMin, lbl: String(fm.yMin) },
      { yr: 2020, lbl: "2020 Dip" },
      { yr: fm.peakRec.year, lbl: fm.peakRec.year + " Peak" },
      { yr: fm.yPartial, lbl: fm.yPartial + " Partial" },
    ];

    var timelineStageHtml =
      '<article class="fd-panel fd-stage-left' + (ui.stageMode === "murmuration" ? " is-sky-mode" : "") + ' card-enter">' +
      '<div class="fd-panel-head">' +
      '<div class="fd-panel-title-wrap"><h2 class="fd-panel-title">Annual Strike Trend</h2>' +
      '<div class="fd-panel-sub">Annual reports and damaging share of known strikes across the archive</div></div>' +
      '<div class="fd-seg-group" role="group" aria-label="Timeline display mode">' +
      '<button type="button" class="fd-seg-btn" data-stage-mode="chart" aria-pressed="' + (ui.stageMode === "chart") + '">' + I.UI.chart + " Chart Overlay</button>" +
      '<button type="button" class="fd-seg-btn" data-stage-mode="murmuration" aria-pressed="' + (ui.stageMode === "murmuration") + '">' + I.UI.sky + " Open Murmuration</button>" +
      '<button type="button" class="fd-seg-btn" data-stage-mode="table" aria-pressed="' + (ui.stageMode === "table") + '">' + I.UI.table + " Data Table</button>" +
      "</div></div>" +
      stageBodyHtml +
      '<div class="fd-flight-console">' +
      '<div class="fd-flight-row">' +
      '<div class="fd-flight-milestones" role="group" aria-label="Timeline milestones">' +
      '<button type="button" class="fd-ms-btn' + (activeScrubYear === null ? " active" : "") + '" data-scrub-year="all">Full Arc</button>' +
      milestoneList.map(function (ms) {
        return '<button type="button" class="fd-ms-btn' + (activeScrubYear === ms.yr ? " active" : "") + '" data-scrub-year="' + ms.yr + '">' + esc(ms.lbl) + "</button>";
      }).join("") +
      "</div>" +
      '<div class="fd-scrub-track-wrap">' +
      '<label class="sr-only" for="fd-flight-range">Scrub timeline year</label>' +
      '<input id="fd-flight-range" class="fd-scrub-range" type="range" min="' + fm.yMin + '" max="' + fm.yMax + '" step="1" value="' + scrubSliderVal + '"/>' +
      '<span class="fd-micro-label" id="fd-flight-year-readout">' + (activeScrubYear !== null ? activeScrubYear : fm.yMin + "\u2013" + fm.yCompleteMax) + "</span>" +
      "</div></div>" +
      '<div class="fd-progress-rail" aria-hidden="true"><div class="fd-progress-fill" id="fd-flight-fill" style="width:' + (ui.flightPlaying || activeScrubYear !== null ? initProgPct.toFixed(1) : "0") + '%;"></div></div>' +
      '<div class="fd-narration-box' + (narr.isAmber ? " is-amber" : "") + '" id="fd-flight-narration" aria-live="polite">' +
      '<div id="fd-flight-caption">' + narr.textHtml + "</div>" +
      '<div class="fd-narration-meta" id="fd-flight-metrics">' + narr.metaHtml + "</div>" +
      "</div></div></article>";

    // Right Dock (summary first, progressive disclosure for deeper breakdown)
    var prioScope = f.selectedAirport !== null ? { airportIdx: f.selectedAirport } : { states: f.states };
    var prio = ST.computePriorities(bundle, prioScope);
    var maxPrioDmg = prio.topGroups.length ? Math.max(1, prio.topGroups[0].damaging) : 1;
    var prioGroupsHtml = prio.topGroups.length
      ? prio.topGroups.map(function (pg, idx) {
          var pctW = Math.max(8, (pg.damaging / maxPrioDmg) * 100);
          var barCol = pg.dmgShare >= 0.35 ? "var(--band-high)" : (pg.dmgShare >= 0.15 ? "var(--band-mod)" : "var(--accent)");
          return '<div class="fd-prio-row"><div class="fd-prio-top"><span><strong>#' + (idx + 1) + " " + esc(pg.name) + "</strong></span><span>" +
            R.num(C.fmtInt(pg.damaging), "panel.priorities") + " dmg (" + R.num(C.fmtPct(pg.dmgShare), "panel.priorities") + ")</span></div>" +
            '<div class="fd-prio-bar" aria-hidden="true"><span style="width:' + pctW.toFixed(1) + "%;background:" + barCol + ';"></span></div>' +
            '<div class="fd-prio-meta"><span>Known n=' + R.num(C.fmtInt(pg.known), "panel.priorities") + "</span><span>95% CI " + R.num(C.fmtPct(pg.ciLo), "panel.priorities") + "\u2013" + R.num(C.fmtPct(pg.ciHi), "panel.priorities") + "</span></div></div>";
        }).join("")
      : '<div class="card-hint">No damaging species-group records in this priority scope.</div>';

    var deltaSign = prio.delta5 > 0 ? "+" : "";
    var deltaPctTxt = prio.pctChange5 !== null ? (deltaSign + (prio.pctChange5 * 100).toFixed(1) + "%") : "\u2014";
    var rightDockHtml =
      '<div class="fd-dock-right">' +
      '<article class="fd-panel card-enter" aria-label="Fog of the Unknown gauge">' +
      '<div class="fd-panel-head"><div class="fd-panel-title-wrap"><h2 class="fd-panel-title">Fog of the Unknown</h2>' +
      '<div class="fd-panel-sub">Missing-field share driving atmospheric visibility</div></div>' +
      '<span class="fd-micro-label">' + R.num(C.fmtPct(k.unkDmgShare), "sky.haze") + " HAZE</span></div>" +
      '<div class="chart-box">' + renderS2FogGaugeSVG(k, C) + "</div>" +
      '<div class="fd-fog-metrics">' +
      '<div class="fd-fog-cell"><span class="fd-fog-val">' + R.num(C.fmtPct(k.unkDmgShare), "sky.haze") + '</span><span class="fd-fog-lbl">Blank Damage (U)</span></div>' +
      '<div class="fd-fog-cell"><span class="fd-fog-val">' + R.num(C.fmtPct(k.unkSpShare), "insight.cards") + '</span><span class="fd-fog-lbl">Unknown Bird</span></div>' +
      '<div class="fd-fog-cell"><span class="fd-fog-val">' + R.num(C.fmtPct(k.unkStateShare), "insight.cards") + '</span><span class="fd-fog-lbl">Unknown Airport</span></div>' +
      "</div></article>" +

      '<article class="fd-panel card-enter" aria-label="Action priorities">' +
      '<div class="fd-panel-head"><div class="fd-panel-title-wrap"><h2 class="fd-panel-title">Field Priorities</h2>' +
      '<div class="fd-panel-sub">' + esc(prio.scopeLabel) + " \u00B7 n=" + R.num(C.fmtInt(prio.totalReports), "panel.priorities") + "</div></div>" +
      '<span class="band-badge band-' + (prio.evidence === "High" ? "LOW" : (prio.evidence === "Medium" ? "MODERATE" : "HIGH")) + '">' + esc(prio.evidence) + "</span></div>" +
      '<div class="fd-prio-list">' + prioGroupsHtml + "</div>" +
      '<details class="fg-disclosure"><summary><span>5-Year Damaging Shift &amp; Attribution Limits</span><span>Details</span></summary><div class="fg-disclosure-body">' +
      '<div class="fd-delta-strip">' +
      '<div class="fd-delta-cell"><div class="fd-delta-lbl">2021\u201325 vs 2016\u201320</div><div class="fd-delta-num">' + R.num(C.fmtInt(prio.dmgLast5), "panel.priorities") + " vs " + R.num(C.fmtInt(prio.dmgPrev5), "panel.priorities") + "</div></div>" +
      '<div class="fd-delta-cell"><div class="fd-delta-lbl">Net Shift</div><div class="fd-delta-num">' + R.num(deltaSign + C.fmtInt(prio.delta5), "panel.priorities") + " (" + R.num(deltaPctTxt, "panel.priorities") + ")</div></div>" +
      "</div>" +
      '<div class="card-hint">Unknown bird share: ' + R.num(C.fmtPct(prio.unkSpShare), "panel.priorities") + (prio.unkSpWarning ? " (exceeds 40%; species ID logging is a priority)." : " in scope.") + "</div>" +
      "</div></details></article>" +
      "</div>";

    // 8. D2 SPECIES PLATES + SEVERITY BY ERA
    var qualSpecies = agg.groups.filter(function (g) { return g.known >= SPECIES_MIN_KNOWN; }).sort(function (a, b) { return b.damaging - a.damaging; });
    var speciesBodyHtml = "";
    if (!qualSpecies.length) {
      speciesBodyHtml = '<div class="empty-state">No species groups meet the minimum known-damage floor for 95% Wilson intervals.</div>';
    } else if (ui.speciesView === "table") {
      speciesBodyHtml =
        '<div class="table-wrap" style="max-height:340px;overflow-y:auto;"><table class="data-table"><thead><tr><th>Species Group</th><th class="num">Reports</th><th class="num">Damaging</th><th class="num">Damaging %</th><th class="num">95% Wilson CI</th></tr></thead><tbody>' +
        qualSpecies.map(function (g) {
          return "<tr><td><strong>" + esc(g.name) + '</strong></td><td class="num">' + R.num(C.fmtInt(g.reports), "chart.species") + '</td><td class="num">' + R.num(C.fmtInt(g.damaging), "chart.species") + '</td><td class="num">' + R.num(C.fmtPct(g.dmgShare), "chart.species") + '</td><td class="num">' + R.num(C.fmtPct(g.ciLo), "chart.species") + "\u2013" + R.num(C.fmtPct(g.ciHi), "chart.species") + "</td></tr>";
        }).join("") + "</tbody></table></div>";
    } else if (ui.speciesView === "chart") {
      speciesBodyHtml = '<div class="fd-chart-well">' + C.renderSpeciesBarsSVG(agg.groups) + "</div>";
    } else {
      var shownPlates = ui.platesShowAll ? qualSpecies : qualSpecies.slice(0, 6);
      speciesBodyHtml =
        '<div class="species-plate-grid">' +
        shownPlates.map(function (g) {
          var spec = I.PLATES[g.name] || I.PLATES["Other birds"];
          return (
            '<article class="species-plate" aria-label="Species plate ' + esc(g.name) + '">' +
            '<div class="plate-top"><div><div class="plate-name">' + esc(g.name) + '</div><div class="plate-meta">' +
            R.num(C.fmtInt(g.damaging), "chart.species", C.fmtInt(g.known) + " known strikes") + ' damaging<br/>' + R.num(C.fmtInt(g.known), "chart.species") + ' known' +
            '</div></div><div class="plate-art">' + I.renderSpeciesSilhouette(g.name, 64, 40) + "</div></div>" +
            '<div class="plate-range-wrap"><div class="plate-range-row"><span><strong>' + R.num(C.fmtPct(g.dmgShare), "chart.species") + "</strong></span><span>95% CI " +
            R.num(C.fmtPct(g.ciLo), "chart.species") + "\u2013" + R.num(C.fmtPct(g.ciHi), "chart.species") + "</span></div>" +
            I.renderWilsonBarSVG(g.dmgShare, g.ciLo, g.ciHi, spec.token) + "</div></article>"
          );
        }).join("") +
        "</div>" +
        (qualSpecies.length > 6
          ? '<div style="margin-top:12px;"><button type="button" class="btn btn-sm" id="fd-plates-more">' +
            (ui.platesShowAll ? "Show Top 6 Plates" : "Show All " + qualSpecies.length + " Species Plates") + "</button></div>"
          : "");
    }

    var speciesPanelHtml =
      '<article class="fd-panel card-enter">' +
      '<div class="fd-panel-head"><div class="fd-panel-title-wrap"><h2 class="fd-panel-title">Field Guide \u00B7 Species Plates</h2>' +
      '<div class="fd-panel-sub">Code-drawn silhouettes, plumage patterns, damaging counts, and 95% Wilson intervals</div></div>' +
      '<div class="fd-seg-group" role="group" aria-label="Species view">' +
      '<button type="button" class="fd-seg-btn" data-sp-view="plates" aria-pressed="' + (ui.speciesView === "plates") + '">Plates</button>' +
      '<button type="button" class="fd-seg-btn" data-sp-view="chart" aria-pressed="' + (ui.speciesView === "chart") + '">Bars</button>' +
      '<button type="button" class="fd-seg-btn" data-sp-view="table" aria-pressed="' + (ui.speciesView === "table") + '">Table</button>' +
      "</div></div>" +
      speciesBodyHtml +
      '<div class="card-foot"><span>Range bar scale: 0% to 75% damaging share (known n &ge; 20)</span><span>Pattern + label ensure color is never the sole cue</span></div>' +
      "</article>";

    var sevBodyHtml = "";
    if (!agg.severityByEra || !agg.severityByEra.length) {
      sevBodyHtml = '<div class="empty-state">No era severity breakdown matches the active filters.</div>';
    } else if (st.tableViews.severity) {
      sevBodyHtml =
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Era</th><th class="num">Total</th>' +
        bundle.dict.damage.map(function (dc) { return '<th class="num">' + esc(dc) + "</th>"; }).join("") +
        "</tr></thead><tbody>" +
        agg.severityByEra.map(function (er) {
          return "<tr><td><strong>" + esc(er.era) + '</strong></td><td class="num">' + R.num(C.fmtInt(er.total), "chart.severity") + "</td>" +
            er.breakdown.map(function (b) { return '<td class="num">' + R.num(C.fmtPct(b.share), "chart.severity") + "</td>"; }).join("") + "</tr>";
        }).join("") + "</tbody></table></div>";
    } else {
      var eraRowsHtml = agg.severityByEra.map(function (er) {
        var bMap = {};
        for (var bi = 0; bi < er.breakdown.length; bi++) bMap[er.breakdown[bi].code] = er.breakdown[bi];
        var dmgSum = (bMap.M ? bMap.M.count : 0) + (bMap["M?"] ? bMap["M?"].count : 0) + (bMap.S ? bMap.S.count : 0) + (bMap.D ? bMap.D.count : 0);
        return '<div class="fd-era-row"><span><strong>' + esc(er.era) + "</strong> \u00B7 " + R.num(C.fmtInt(er.total), "chart.severity") + '</span><div class="fd-era-pills">' +
          '<span><span class="fd-sw" style="background:var(--dmg-N);"></span>None ' + R.num(C.fmtPct(bMap.N ? bMap.N.share : 0), "chart.severity") + "</span>" +
          '<span><span class="fd-sw" style="background:var(--dmg-S);"></span>Dmg ' + R.num(C.fmtPct(er.total > 0 ? dmgSum / er.total : 0), "chart.severity") + "</span>" +
          '<span><span class="fd-sw" style="background:var(--dmg-U);"></span>U ' + R.num(C.fmtPct(bMap.U ? bMap.U.share : 0), "chart.severity") + "</span></div></div>";
      }).join("");
      var eraShiftHtml = "";
      if (agg.severityByEra.length >= 2) {
        var eFirst = agg.severityByEra[0], eLast = agg.severityByEra[agg.severityByEra.length - 1];
        function codeShare(erObj, codeKey) {
          for (var ci0 = 0; ci0 < erObj.breakdown.length; ci0++) {
            if (erObj.breakdown[ci0].code === codeKey) return erObj.breakdown[ci0].share;
          }
          return 0;
        }
        function dmgTotalShare(erObj) {
          return codeShare(erObj, "M") + codeShare(erObj, "M?") + codeShare(erObj, "S") + codeShare(erObj, "D");
        }
        eraShiftHtml =
          '<div class="era-shift-strip">' +
          '<div class="era-shift-cell"><div class="fd-delta-lbl">Blank U Shift (' + esc(eFirst.era) + " \u2192 " + esc(eLast.era) + ')</div><div class="fd-delta-num">' +
          R.num(C.fmtPct(codeShare(eFirst, "U")), "chart.severity") + " \u2192 " + R.num(C.fmtPct(codeShare(eLast, "U")), "chart.severity") + "</div></div>" +
          '<div class="era-shift-cell"><div class="fd-delta-lbl">Damaging Share of Era Total</div><div class="fd-delta-num">' +
          R.num(C.fmtPct(dmgTotalShare(eFirst)), "chart.severity") + " \u2192 " + R.num(C.fmtPct(dmgTotalShare(eLast)), "chart.severity") + "</div></div>" +
          "</div>";
      }
      sevBodyHtml = '<div class="fd-chart-well">' + C.renderSeverityMixSVG(agg.severityByEra) + '</div><div class="fd-era-list">' + eraRowsHtml + "</div>" + eraShiftHtml;
    }

    var severityPanelHtml =
      '<article class="fd-panel card-enter">' +
      '<div class="fd-panel-head"><div class="fd-panel-title-wrap"><h2 class="fd-panel-title">Severity by Era</h2>' +
      '<div class="fd-panel-sub">Stacked share of era reports across None (N), Minor (M/M?), Serious (S/D), and Blank (U)</div></div>' +
      '<button type="button" class="btn btn-sm" data-toggle-table="severity" aria-pressed="' + Boolean(st.tableViews.severity) + '">' + (st.tableViews.severity ? "Chart" : "Table") + "</button></div>" +
      sevBodyHtml +
      '<div class="card-foot"><span>Compare raw reporting expansion alongside blank-U completeness shifts across eras.</span></div>' +
      "</article>";

    // 9. D4 SECTIONAL CHART US TILE MAP + DIAGNOSTIC TAKEAWAYS
    var stateByCode = {}, maxStateLog = 0, topStateByRep = null;
    for (var si = 0; si < agg.states.length; si++) {
      var sr = agg.states[si];
      stateByCode[sr.code] = sr;
      if (sr.region === "US" && sr.reports > 0) {
        var lg = Math.log1p(sr.reports);
        if (lg > maxStateLog) maxStateLog = lg;
      }
      if (sr.reports > 0 && (!topStateByRep || sr.reports > topStateByRep.reports) && sr.region !== "Unknown" && sr.region !== "Foreign") {
        topStateByRep = sr;
      }
    }
    if (ui.inspectedStateIdx === null || !agg.states[ui.inspectedStateIdx] || agg.states[ui.inspectedStateIdx].reports === 0) {
      ui.inspectedStateIdx = f.states.length && agg.states[f.states[0]] ? f.states[0] : (topStateByRep ? topStateByRep.s : null);
    }

    var stateMapBodyHtml = "";
    if (st.tableViews.states) {
      var stRows = agg.states.filter(function (s) { return s.reports > 0; }).sort(function (a, b) { return b.reports - a.reports; });
      stateMapBodyHtml =
        '<div class="table-wrap" style="max-height:360px;overflow-y:auto;"><table class="data-table"><thead><tr><th>State</th><th>Region</th><th class="num">Reports</th><th class="num">Damaging</th><th class="num">Damaging %</th><th class="num">Wilson LB</th></tr></thead><tbody>' +
        stRows.map(function (s) {
          return '<tr class="clickable' + (f.states.indexOf(s.s) >= 0 ? " selected-row" : "") + '" data-toggle-state="' + s.s + '"><td><strong>' + esc(s.code) + "</strong></td><td>" + esc(s.region) + '</td><td class="num">' + R.num(C.fmtInt(s.reports), "chart.states") + '</td><td class="num">' + R.num(C.fmtInt(s.damaging), "chart.states") + '</td><td class="num">' + R.num(C.fmtPct(s.known > 0 ? s.dmgShare : null), "chart.states") + '</td><td class="num">' + R.num(C.fmtPct(s.known > 0 ? s.ciLo : null), "chart.states") + "</td></tr>";
        }).join("") + "</tbody></table></div>";
    } else {
      var tilesHtml = CP.US_TILE_MAP.map(function (pos) {
        var rec = stateByCode[pos.code];
        var stIdx = rec ? rec.s : -1;
        var isAct = stIdx >= 0 && f.states.indexOf(stIdx) >= 0;
        var bg = stateColorFor(rec);
        var tier = rec ? stateVolumeTier(rec.reports, maxStateLog) : 0;
        var tip = rec ? pos.code + ": " + C.fmtInt(rec.reports) + " reports, " + (rec.known > 0 ? C.fmtPct(rec.dmgShare) + " damaging" : "no known damage") : pos.code + ": no reports";
        return '<button type="button" class="fd-tile-slot' + (isAct ? " active" : "") + '" style="grid-row:' + pos.r + ";grid-column:" + pos.c + ';" data-toggle-state="' + stIdx + '" data-inspect-state="' + stIdx + '" aria-pressed="' + isAct + '" aria-label="' + esc(tip) + '" title="' + esc(tip) + '">' +
          '<span class="fd-tile-box tier-' + tier + '" style="background:' + bg + ';"><span>' + esc(pos.code) + "</span></span></button>";
      }).join("");

      var terrHtml = CP.TERRITORY_CODES.concat(["Unknown", "FN"]).map(function (code) {
        var rec = stateByCode[code];
        if (!rec) return "";
        var isAct = f.states.indexOf(rec.s) >= 0;
        var disp = code === "Unknown" ? "UNK" : code;
        var tip = code === "Unknown" ? "Unknown state / ZZZZ airport" : (code === "FN" ? "Foreign airfields (FN)" : code);
        return '<button type="button" class="fd-terr-chip' + (isAct ? " active" : "") + '" style="background:' + stateColorFor(rec) + ';" data-toggle-state="' + rec.s + '" data-inspect-state="' + rec.s + '" aria-pressed="' + isAct + '" title="' + esc(tip) + '">' + esc(disp) + "</button>";
      }).join("");

      var usOnly = agg.states.filter(function (s) { return s.region === "US" && s.reports > 0; });
      var qTopDmg = usOnly.slice().sort(function (a, b) { return b.damaging - a.damaging; })[0];
      var qTopRep = usOnly.slice().sort(function (a, b) { return b.reports - a.reports; })[0];
      var qTopLb = usOnly.filter(function (s) { return s.known >= DEFAULT_MIN_KNOWN; }).sort(function (a, b) { return b.ciLo - a.ciLo; })[0];
      var quickStates = [];
      [
        { rec: qTopDmg, tag: "Most damaging" },
        { rec: qTopRep, tag: "Most reports" },
        { rec: qTopLb, tag: "Highest 95% LB" },
      ].forEach(function (item) {
        if (item.rec && !quickStates.some(function (x) { return x.rec.s === item.rec.s; })) quickStates.push(item);
      });
      var stateQuickHtml = quickStates.length
        ? '<div class="state-quick-strip"><span class="fd-micro-label">Quick-Filter Leaders:</span>' +
          quickStates.map(function (qs) {
            var actQ = f.states.indexOf(qs.rec.s) >= 0;
            return '<button type="button" class="chip chip-btn' + (actQ ? " active" : "") + '" data-toggle-state="' + qs.rec.s + '" aria-pressed="' + actQ + '">' +
              esc(qs.rec.code) + " \u00B7 " + esc(qs.tag) + "</button>";
          }).join("") + "</div>"
        : "";

      var inspRec = ui.inspectedStateIdx !== null ? agg.states[ui.inspectedStateIdx] : null;
      stateMapBodyHtml =
        '<div class="sectional-legend">' +
        "<span>SECTIONAL LEGEND · DAMAGING SHARE</span>" +
        '<div class="chip-row" style="gap:10px;">' +
        STATE_COLOR_STEPS.map(function (stStep) {
          return '<span><span class="fd-sw" style="background:' + stStep.bg + ';"></span>' + esc(stStep.label) + "</span>";
        }).join("") +
        "</div></div>" +
        /* LAYOUT CONSTANT, NOT DATA — Sectional chart reference grid ticks & compass rose */
        '<div class="sectional-frame">' +
        '<div class="sectional-ticks-top" aria-hidden="true"><span>125°W</span><span>105°W</span><span>90°W</span><span>75°W</span></div>' +
        '<div class="sectional-ticks-left" aria-hidden="true"><span>45°N</span><span>38°N</span><span>30°N</span></div>' +
        '<div class="fd-tile-grid" role="group" aria-label="US 50 states and DC sectional tile map">' + tilesHtml + "</div>" +
        '<div class="sectional-compass" aria-hidden="true">' + I.UI.compass + "</div>" +
        "</div>" +
        '<div class="territories-strip"><span class="fd-micro-label">Territories &amp; Non-US:</span>' + terrHtml + '<span class="card-hint" style="margin:0;">FN = Foreign · UNK = Unknown</span></div>' +
        '<div class="fd-state-inspector" id="fd-state-inspector">' + buildStateInspectorHtml(inspRec, R, C, esc) + "</div>" +
        stateQuickHtml;
    }

    var stateMapPanelHtml =
      '<article class="fd-panel card-enter">' +
      '<div class="fd-panel-head"><div class="fd-panel-title-wrap"><h2 class="fd-panel-title">Sectional State Chart</h2>' +
      '<div class="fd-panel-sub">Color-coded by damaging strike share · click any state or territory to filter</div></div>' +
      '<div class="fd-actions">' +
      (f.states.length ? '<button type="button" class="btn btn-sm btn-ghost" id="fd-clear-states">Clear States</button>' : "") +
      '<button type="button" class="btn btn-sm" data-toggle-table="states" aria-pressed="' + Boolean(st.tableViews.states) + '">' + (st.tableViews.states ? "Map" : "Table") + "</button>" +
      "</div></div>" + stateMapBodyHtml + "</article>";

    var takeaways = buildDiagnosticTakeaways(bundle, agg, f, R, C);
    var diagnosticsPanelHtml =
      '<article class="fd-panel card-enter" aria-label="Diagnostic logbook">' +
      '<div class="fd-panel-head"><div class="fd-panel-title-wrap"><h2 class="fd-panel-title">Diagnostic Logbook</h2>' +
      '<div class="fd-panel-sub">Six computed takeaways · select any figure for its Evidence Receipt</div></div></div>' +
      '<ol class="fd-diag-list">' +
      takeaways.map(function (tk) {
        var isHowOpen = ui.openHowId === tk.id;
        return '<li class="fd-diag-item"><div class="fd-diag-head"><span class="fd-diag-title"><span class="fd-diag-pip" style="background:' + tk.color + ';"></span>' + esc(tk.label) + '</span><div class="fd-actions">' +
          (tk.airportIdx !== undefined && tk.airportIdx !== null ? '<button type="button" class="btn btn-sm btn-ghost" data-open-ap="' + tk.airportIdx + '">Inspect ' + esc(bundle.dict.airports[tk.airportIdx].id) + "</button>" : "") +
          '<button type="button" class="btn btn-sm btn-ghost" data-how-id="' + tk.id + '" aria-expanded="' + isHowOpen + '">Formula</button></div></div>' +
          '<p class="fd-diag-body">' + tk.body + "</p>" +
          (isHowOpen ? '<div class="fd-how-pop">' + esc(TAKEAWAY_FORMULAS[tk.id]) + "</div>" : "") + "</li>";
      }).join("") + "</ol></article>";

    // 10. D3 ATC STRIP RACK (Compare up to 3) + AIRPORT DETAIL + LEADERBOARD
    var minN = st.dashSort.minN !== undefined ? st.dashSort.minN : DEFAULT_MIN_KNOWN;
    var sortedAirports = getFilteredSortedAirports(agg.airports, st.dashSort, ui.tableSearch);

    var compareRackHtml = "";
    if (f.compareAirports.length > 0) {
      var cmpRows = f.compareAirports.map(function (idx) {
        return agg.airports.filter(function (r) { return r.a === idx; })[0] || {
          a: idx, id: bundle.dict.airports[idx].id, name: bundle.dict.airports[idx].name, state: bundle.dict.airports[idx].state,
          reports: 0, known: 0, damaging: 0, dmgShare: 0, wilsonLo: 0,
        };
      });
      compareRackHtml =
        '<section class="strip-rack-shell card-enter" aria-label="ATC Compare Strip Rack">' +
        '<div class="strip-rack-head">' +
        '<span class="fd-micro-label">' + I.UI.compare + " ATC STRIP RACK · COMPARING " + R.num(String(cmpRows.length), "table.airports") + " OF 3 AIRFIELDS</span>" +
        '<button type="button" class="btn btn-sm btn-ghost" id="fd-clear-cmp">Clear Strip Rack</button>' +
        "</div>" +
        '<div class="strip-rack">' + cmpRows.map(function (r) { return buildFlightStripHtml(bundle, r, st, true); }).join("") + "</div>" +
        "</section>";
    }

    var detailDrawerHtml = (f.selectedAirport !== null && bundle.dict.airports[f.selectedAirport])
      ? buildAirportDetailHtml(bundle, st, f.selectedAirport, R, C, ST, esc)
      : "";

    var top3StripsHtml = sortedAirports.slice(0, 3).map(function (r) {
      return buildFlightStripHtml(bundle, r, st, false);
    }).join("");

    var leaderboardPanelHtml =
      '<section class="fd-panel card-enter" aria-label="Airfield flight strips and sortable table">' +
      '<div class="fd-panel-head"><div class="fd-panel-title-wrap"><h2 class="fd-panel-title">Flight Strips &amp; Airfield Leaderboard</h2>' +
      '<div class="fd-panel-sub">Tracked non-Foreign airfields (\u226550 reports) ranked by 95% Wilson lower bound · dock up to 3 strips on the rack</div></div>' +
      '<div class="fd-actions"><span class="chip chip-info" id="fd-lb-count">' + R.num(C.fmtInt(sortedAirports.length), "table.airports") + " matching</span>" +
      (f.compareAirports.length === 0 && sortedAirports.length >= 2 ? '<button type="button" class="btn btn-sm btn-primary" id="fd-cmp-top3">Dock Top 3 Strips</button>' : "") +
      "</div></div>" +
      (top3StripsHtml
        ? '<div class="strip-rack-shell" style="margin-bottom:16px;"><div class="strip-rack-head"><span class="fd-micro-label">TOP RANKED ATC FLIGHT STRIPS</span><span class="fd-micro-label">SPARKLINE 1990\u20132025</span></div><div class="strip-rack">' + top3StripsHtml + "</div></div>"
        : "") +
      '<div class="fd-lb-toolbar">' +
      '<input type="search" id="fd-lb-search" class="input fd-lb-search" placeholder="Search airfield by ICAO, name, or state..." value="' + esc(ui.tableSearch) + '" aria-label="Search airport leaderboard"/>' +
      '<div class="fd-minn-group" role="group" aria-label="Minimum known-damage floor"><span class="fd-micro-label">Min Known n:</span>' +
      [100, 50, 1].map(function (mn) {
        var act = minN === mn;
        return '<button type="button" class="chip chip-btn' + (act ? " active" : "") + '" data-min-n="' + mn + '" aria-pressed="' + act + '">' + (mn === 1 ? "All" : "n \u2265 " + mn) + "</button>";
      }).join("") + "</div></div>" +
      '<div id="fd-lb-table-wrap">' + buildLeaderboardTableHtml(sortedAirports, st, f, R, C, esc) + "</div>" +
      "</section>";

    container.innerHTML =
      '<div class="fd-deck">' +
      headerHtml +
      kpiStripHtml +
      soberPanelHtml +
      controlBarHtml +
      '<section class="fd-stage-grid" aria-label="Annual trend and field priorities">' + timelineStageHtml + rightDockHtml + "</section>" +
      '<section class="fd-split-2" aria-label="Species plates and severity by era">' + speciesPanelHtml + severityPanelHtml + "</section>" +
      '<section class="fd-geo-grid" aria-label="Sectional state chart and diagnostic logbook">' + stateMapPanelHtml + diagnosticsPanelHtml + "</section>" +
      compareRackHtml +
      detailDrawerHtml +
      leaderboardPanelHtml +
      "</div>";

    wireDashboardEvents(container, bundle, st, agg, stateByCode, rerender);
  }

  function buildStateDrawerChipsHtml(bundle, f) {
    var esc = root.StrikeReceipts.escHtml;
    var q = (ui.drawerStateQuery || "").trim().toLowerCase();
    var out = [];
    for (var i = 0; i < bundle.dict.states.length; i++) {
      var code = bundle.dict.states[i], reg = bundle.dict.state_regions[i];
      if (ui.drawerStateTab === "US" && reg !== "US") continue;
      if (ui.drawerStateTab === "TERR" && reg !== "US territory") continue;
      if (ui.drawerStateTab === "OTHER" && (reg === "US" || reg === "US territory")) continue;
      if (q && code.toLowerCase().indexOf(q) < 0 && reg.toLowerCase().indexOf(q) < 0) continue;
      var act = f.states.indexOf(i) >= 0;
      out.push('<button type="button" class="chip chip-btn' + (act ? " active" : "") + '" data-toggle-state="' + i + '" aria-pressed="' + act + '">' + esc(code) + "</button>");
    }
    return out.length ? out.join("") : '<span class="fd-panel-sub">No states match that query.</span>';
  }

  function buildAirportSearchHtml(bundle, f, query, C, esc) {
    var R = root.StrikeReceipts, q = query.trim().toLowerCase(), matches = [], aps = bundle.dict.airports;
    for (var i = 0; i < aps.length; i++) {
      var a = aps[i];
      if (!a.in_ayd) continue;
      if (a.id.toLowerCase().indexOf(q) >= 0 || a.name.toLowerCase().indexOf(q) >= 0 || a.state.toLowerCase().indexOf(q) >= 0) {
        matches.push({ idx: i, a: a });
        if (matches.length >= 10) break;
      }
    }
    if (!matches.length) return '<div class="fd-panel-sub" style="padding:8px;">No matching tracked airfields found.</div>';
    return matches.map(function (m) {
      var inCmp = f.compareAirports.indexOf(m.idx) >= 0;
      var cmpDisabled = !inCmp && f.compareAirports.length >= 3;
      return '<div class="fd-ap-item"><button type="button" class="fd-ap-item-main" data-pick-ap="' + m.idx + '"><strong>' + esc(m.a.id) + "</strong> \u00B7 " + esc(m.a.state) + '<span class="fd-ap-item-sub">' + esc(m.a.name) + "</span></button>" +
        '<span class="fd-panel-sub">' + R.num(C.fmtInt(m.a.n_full), "table.airports") + "</span>" +
        '<button type="button" class="btn btn-sm' + (inCmp ? " btn-primary" : "") + '" data-toggle-cmp="' + m.idx + '"' + (cmpDisabled ? " disabled" : "") + ">" + (inCmp ? "\u2713 Rack" : "+ Rack") + "</button></div>";
    }).join("");
  }

  function buildStateInspectorHtml(rec, R, C, esc) {
    if (!rec) return "<span>Hover or focus any state tile to inspect its computed statistics.</span>";
    return "<span><strong>" + esc(rec.code) + "</strong> (" + esc(rec.region) + "): " +
      R.num(C.fmtInt(rec.reports), "chart.states") + " reports \u00B7 Damaging " +
      R.num(C.fmtPct(rec.known > 0 ? rec.dmgShare : null), "chart.states") + " (95% CI " +
      R.num(C.fmtPct(rec.known > 0 ? rec.ciLo : null), "chart.states") + "\u2013" + R.num(C.fmtPct(rec.known > 0 ? rec.ciHi : null), "chart.states") + ")</span>" +
      '<span class="fd-micro-label">Click tile to filter</span>';
  }

  function buildAirportDetailHtml(bundle, st, apIdx, R, C, ST, esc) {
    var det = ST.getAirportDetail(bundle, apIdx, st.filters);
    var ap = det.airport;
    var totR = 0, totK = 0, totD = 0, totU = 0;
    for (var i = 0; i < det.yearly.length; i++) {
      totR += det.yearly[i].reports; totK += det.yearly[i].known; totD += det.yearly[i].damaging; totU += det.yearly[i].unknown;
    }
    var ci = ST.wilsonCI(totD, totK);
    var inCmp = st.filters.compareAirports.indexOf(apIdx) >= 0;
    var cmpFull = !inCmp && st.filters.compareAirports.length >= 3;
    var simTarget = ap.in_sim || (bundle.impact && bundle.impact.airport_te && bundle.impact.airport_te[String(apIdx)]) ? ap.id : "OTHER";
    var topMix = det.groupMix.slice(0, 6);
    var mixTableHtml = topMix.length
      ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Species Group</th><th class="num">1990-09</th><th class="num">2010-25</th><th class="num">Damaging</th><th class="num">Dmg %</th></tr></thead><tbody>' +
        topMix.map(function (gm) {
          return "<tr><td><strong>" + esc(gm.name) + '</strong></td><td class="num">' + R.num(C.fmtInt(gm.era0), "table.airports") + '</td><td class="num">' + R.num(C.fmtInt(gm.era1), "table.airports") + '</td><td class="num">' + R.num(C.fmtInt(gm.damaging), "table.airports") + '</td><td class="num">' + R.num(C.fmtPct(gm.known > 0 ? gm.dmgShare : null), "table.airports") + "</td></tr>";
        }).join("") + "</tbody></table></div>"
      : '<div class="empty-state">No species-group rows match active filters at this airfield.</div>';

    return (
      '<section class="fd-panel fd-detail-panel card-enter" id="fd-airport-detail" aria-label="Airfield detail">' +
      '<div class="fd-panel-head"><div class="fd-panel-title-wrap"><h2 class="fd-panel-title"><code>' + esc(ap.id) + "</code> \u2014 " + esc(ap.name + " (" + ap.state + ")") + "</h2>" +
      '<div class="fd-panel-sub">' + (ap.eligible ? "Eligible for live Radar modeling" : "Below Radar training floor (flagged as Insufficient History)") + "</div></div>" +
      '<div class="fd-actions">' +
      '<button type="button" class="btn btn-sm btn-primary" data-deep-nav="#radar?a=' + encodeURIComponent(ap.id) + '&y=2025">Open in Radar</button>' +
      '<button type="button" class="btn btn-sm" data-deep-nav="#sim?a=' + encodeURIComponent(simTarget) + '">Simulator</button>' +
      '<button type="button" class="btn btn-sm" data-toggle-cmp="' + apIdx + '"' + (cmpFull ? " disabled" : "") + ">" + (inCmp ? "\u2713 On Rack" : "+ Strip Rack") + "</button>" +
      '<button type="button" class="btn btn-sm btn-ghost" id="fd-close-detail" aria-label="Close detail">\u2715 Close</button>' +
      "</div></div>" +
      '<div class="fd-detail-kpis">' +
      '<div class="fd-detail-kpi"><div class="fd-delta-lbl">Reports</div><div class="fd-delta-num">' + R.num(C.fmtInt(totR), "table.airports") + "</div></div>" +
      '<div class="fd-detail-kpi"><div class="fd-delta-lbl">Damaging Share</div><div class="fd-delta-num">' + R.num(C.fmtPct(totK > 0 ? ci.p : null), "table.airports") + "</div></div>" +
      '<div class="fd-detail-kpi"><div class="fd-delta-lbl">95% Wilson CI</div><div class="fd-delta-num">' + R.num(C.fmtPct(totK > 0 ? ci.lo : null), "table.airports") + "\u2013" + R.num(C.fmtPct(totK > 0 ? ci.hi : null), "table.airports") + "</div></div>" +
      '<div class="fd-detail-kpi"><div class="fd-delta-lbl">Unknown (U)</div><div class="fd-delta-num">' + R.num(C.fmtPct(totR > 0 ? totU / totR : null), "table.airports") + "</div></div>" +
      "</div>" +
      '<div class="fd-detail-grid"><div><div class="fd-micro-label" style="margin-bottom:6px;">Yearly Reports &amp; Damaging Strikes</div><div class="fd-chart-well">' + C.renderAirportHistorySVG(det.yearly) + "</div></div>" +
      '<div><div class="fd-micro-label" style="margin-bottom:6px;">Species-Group Mix</div>' + mixTableHtml + "</div></div></section>"
    );
  }

  function getFilteredSortedAirports(rows, sortCfg, searchStr) {
    var minN = sortCfg.minN !== undefined ? sortCfg.minN : DEFAULT_MIN_KNOWN;
    var q = (searchStr || "").trim().toLowerCase();
    var out = rows.filter(function (r) {
      if (r.known < minN) return false;
      if (q && r.id.toLowerCase().indexOf(q) < 0 && r.name.toLowerCase().indexOf(q) < 0 && r.state.toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var col = sortCfg.col || "wilsonLo", dir = sortCfg.dir === "asc" ? 1 : -1;
    out.sort(function (a, b) {
      var av = a[col], bv = b[col];
      if (typeof av === "string" || typeof bv === "string") return String(av).localeCompare(String(bv)) * dir;
      var diff = (Number(av) || 0) - (Number(bv) || 0);
      return diff !== 0 ? diff * dir : (b.reports - a.reports);
    });
    return out;
  }

  function buildLeaderboardTableHtml(sortedRows, st, f, R, C, esc) {
    if (!sortedRows.length) {
      return '<div class="empty-state">No airfields match your search and minimum known-damage floor. Try choosing All or clearing the search box.</div>';
    }
    var sortCol = st.dashSort.col || "wilsonLo", sortDir = st.dashSort.dir || "desc";
    function th(colKey, label, isNum) {
      var isCur = sortCol === colKey;
      var arrow = isCur ? (sortDir === "asc" ? " \u25B2" : " \u25BC") : "";
      return '<th class="sortable' + (isNum ? " num" : "") + (colKey === "wilsonLo" ? " fd-col-hi" : "") + '" data-sort-col="' + colKey + '" tabindex="0">' + esc(label) + arrow + "</th>";
    }
    var cap = ui.tableShowAll || ui.tableSearch.trim() ? sortedRows.length : Math.min(15, sortedRows.length);
    var bodyRows = [];
    for (var i = 0; i < cap; i++) {
      var r = sortedRows[i];
      var inCmp = f.compareAirports.indexOf(r.a) >= 0;
      var cmpDisabled = !inCmp && f.compareAirports.length >= 3;
      bodyRows.push(
        '<tr class="clickable' + (f.selectedAirport === r.a ? " selected-row" : "") + '" data-row-ap="' + r.a + '">' +
        "<td>" + (i + 1) + "</td>" +
        '<td><code>' + esc(r.id) + "</code>" + (r.eligible ? '<span class="fd-elig-dot" title="Radar eligible"></span>' : "") + " " + esc(r.name) + " (" + esc(r.state) + ")</td>" +
        '<td class="num">' + R.num(C.fmtInt(r.reports), "table.airports") + "</td>" +
        '<td class="num">' + R.num(C.fmtPct(r.known > 0 ? r.dmgShare : null), "table.airports") + "</td>" +
        '<td class="num fd-col-hi">' + R.num(C.fmtPct(r.known > 0 ? r.wilsonLo : null), "table.airports") + "</td>" +
        '<td class="num">' + R.num(C.fmtPct(r.unkShare), "table.airports") + "</td>" +
        '<td><div class="chip-row" style="justify-content:flex-end;flex-wrap:nowrap;">' +
        '<button type="button" class="btn btn-sm btn-ghost" data-open-ap="' + r.a + '">Detail</button>' +
        '<button type="button" class="btn btn-sm' + (inCmp ? " btn-primary" : "") + '" data-toggle-cmp="' + r.a + '"' + (cmpDisabled ? " disabled" : "") + ">" + (inCmp ? "\u2713 Rack" : "+ Rack") + "</button>" +
        "</div></td></tr>"
      );
    }
    var moreBtnHtml = (sortedRows.length > 15 && !ui.tableSearch.trim())
      ? '<div style="text-align:center;margin-top:12px;"><button type="button" class="btn btn-sm" id="fd-lb-toggle-all">' + (ui.tableShowAll ? "Show Compact Top 15" : "Expand All " + sortedRows.length + " Airfields") + "</button></div>"
      : "";
    return '<div class="table-wrap"><table class="data-table"><thead><tr><th>#</th>' +
      th("name", "Airfield", false) + th("reports", "Reports", true) + th("dmgShare", "Damaging %", true) +
      th("wilsonLo", "Wilson 95% LB", true) + th("unkShare", "Unknown %", true) + '<th class="num">Actions</th></tr></thead><tbody>' +
      bodyRows.join("") + "</tbody></table></div>" + moreBtnHtml;
  }

  function updateFlightHudInPlace(container, bundle, yearOrNull, liveSnap) {
    var fm = getFlightMeta(bundle), narr = buildFlightNarrationHtml(bundle, yearOrNull, liveSnap), I = root.StrikeIcons.UI;
    var capEl = container.querySelector("#fd-flight-caption");
    var metEl = container.querySelector("#fd-flight-metrics");
    var boxEl = container.querySelector("#fd-flight-narration");
    var fillEl = container.querySelector("#fd-flight-fill");
    var rangeEl = container.querySelector("#fd-flight-range");
    var readEl = container.querySelector("#fd-flight-year-readout");
    var badgeEl = container.querySelector("#fd-flight-year-badge");
    var playBtn = container.querySelector("#fd-play-flight");
    if (capEl) capEl.innerHTML = narr.textHtml;
    if (metEl) metEl.innerHTML = narr.metaHtml;
    if (boxEl) boxEl.classList.toggle("is-amber", Boolean(narr.isAmber));
    var pct = yearOrNull !== null ? Math.max(0, Math.min(100, ((yearOrNull - fm.yMin) / Math.max(1, fm.yMax - fm.yMin)) * 100)) : 100;
    if (fillEl) fillEl.style.width = pct.toFixed(1) + "%";
    if (rangeEl && yearOrNull !== null) rangeEl.value = String(yearOrNull);
    if (readEl) readEl.textContent = yearOrNull !== null ? String(yearOrNull) : (fm.yMin + "\u2013" + fm.yCompleteMax);
    if (badgeEl) badgeEl.innerHTML = yearOrNull !== null ? ("Year " + root.StrikeReceipts.num(String(yearOrNull), "chart.trend")) : "All Years Active";
    if (playBtn) {
      playBtn.setAttribute("aria-pressed", String(Boolean(ui.flightPlaying)));
      playBtn.innerHTML = ui.flightPlaying ? (I.stop + " <span>Stop Flight \u00B7 " + (yearOrNull || fm.yMin) + "</span>") : (I.play + " <span>Play Year Flight</span>");
    }
    var msBtns = container.querySelectorAll("[data-scrub-year]");
    for (var i = 0; i < msBtns.length; i++) {
      var val = msBtns[i].getAttribute("data-scrub-year");
      msBtns[i].classList.toggle("active", (yearOrNull === null && val === "all") || (yearOrNull !== null && val === String(yearOrNull)));
    }
  }

  function wireDashboardEvents(container, bundle, st, agg, stateByCode, rerender) {
    var R = root.StrikeReceipts, C = root.StrikeCharts, esc = R.escHtml, yb = getYearBounds(bundle), f = st.filters;
    function stopFlightQuietly() {
      if (ui.flightPlaying && root.StrikeMurmuration && root.StrikeMurmuration.stopYearFlight) root.StrikeMurmuration.stopYearFlight();
      ui.flightPlaying = false; ui.flightSnap = null; ui.flightCalmNote = false;
    }
    function doReset() {
      stopFlightQuietly();
      root.StrikeState.resetFilters();
      ui.apSearchQuery = ""; ui.apSearchOpen = false; ui.tableSearch = ""; ui.tableShowAll = false;
      ui.openHowId = null; ui.inspectedStateIdx = null; ui.scrubYear = null;
      ui.emptyVariant = (ui.emptyVariant + 1) % 3;
      st.dashSort.col = "wilsonLo"; st.dashSort.dir = "desc"; st.dashSort.minN = DEFAULT_MIN_KNOWN;
      rerender();
    }
    function launchFlight() {
      if (!root.StrikeMurmuration || !root.StrikeMurmuration.startYearFlight) return;
      var m = root.StrikeMurmuration.getMetrics ? root.StrikeMurmuration.getMetrics() : { calm: false };
      ui.stageMode = "murmuration";
      ui.flightCalmNote = Boolean(m.calm || st.calmMode);
      ui.flightPlaying = !ui.flightCalmNote;
      ui.scrubYear = yb.min;
      ui.flightSnap = null;
      rerender();
      root.StrikeMurmuration.startYearFlight(
        function (info) { if (!document.getElementById("fd-flight-caption")) return; ui.flightSnap = info; ui.scrubYear = info.year; updateFlightHudInPlace(container, bundle, info.year, info); },
        function () { ui.flightPlaying = false; if (document.getElementById("fd-flight-caption")) updateFlightHudInPlace(container, bundle, ui.scrubYear, ui.flightSnap); },
        { durationSec: 20 }
      );
    }

    var playBtn = container.querySelector("#fd-play-flight");
    if (playBtn) playBtn.addEventListener("click", function () { if (ui.flightPlaying) { stopFlightQuietly(); updateFlightHudInPlace(container, bundle, ui.scrubYear, ui.flightSnap); } else launchFlight(); });
    var fatalBtn = container.querySelector("#btn-fatal-focus");
    if (fatalBtn) fatalBtn.addEventListener("click", function (ev) { if (ev.target.closest(".ev-num")) return; f.fatalFocus = !f.fatalFocus; rerender(); });
    var exitFatal = container.querySelector("#btn-exit-fatal-focus");
    if (exitFatal) exitFatal.addEventListener("click", function () { f.fatalFocus = false; rerender(); });

    var scrubRange = container.querySelector("#fd-flight-range");
    if (scrubRange) scrubRange.addEventListener("input", function () { if (ui.flightPlaying) stopFlightQuietly(); var v = parseInt(scrubRange.value, 10); if (!isNaN(v)) { ui.scrubYear = v; updateFlightHudInPlace(container, bundle, v, null); } });

    function wireYears(y0Id, y1Id) {
      var y0 = container.querySelector(y0Id), y1 = container.querySelector(y1Id);
      if (y0) y0.addEventListener("change", function () { stopFlightQuietly(); f.yearMin = Math.max(yb.min, Math.min(yb.max, parseInt(y0.value, 10) || yb.min)); if (f.yearMax < f.yearMin) f.yearMax = f.yearMin; rerender(); });
      if (y1) y1.addEventListener("change", function () { stopFlightQuietly(); f.yearMax = Math.max(yb.min, Math.min(yb.max, parseInt(y1.value, 10) || yb.max)); if (f.yearMin > f.yearMax) f.yearMin = f.yearMax; rerender(); });
    }
    wireYears("#fd-y0", "#fd-y1"); wireYears("#fd-y0-mob", "#fd-y1-mob");

    var p26 = container.querySelector("#fd-p26");
    if (p26) p26.addEventListener("click", function () { stopFlightQuietly(); f.include2026 = !f.include2026; rerender(); });
    var drawerToggle = container.querySelector("#fd-filters-toggle");
    if (drawerToggle) drawerToggle.addEventListener("click", function () { ui.drawerOpen = !ui.drawerOpen; rerender(); });
    var resetBtn = container.querySelector("#btn-reset-filters");
    if (resetBtn) resetBtn.addEventListener("click", doReset);
    var barReset = container.querySelector("#fd-bar-reset");
    if (barReset) barReset.addEventListener("click", doReset);

    function wireApSearch(inId, dropId) {
      var inp = container.querySelector(inId), drop = container.querySelector(dropId);
      if (inp && drop) {
        inp.addEventListener("input", function () {
          ui.apSearchQuery = inp.value; ui.apSearchOpen = Boolean(ui.apSearchQuery.trim());
          drop.innerHTML = ui.apSearchOpen ? buildAirportSearchHtml(bundle, f, ui.apSearchQuery, C, esc) : "";
          drop.style.display = ui.apSearchOpen ? "flex" : "none";
        });
      }
    }
    wireApSearch("#fd-ap-search", "#fd-ap-results"); wireApSearch("#fd-ap-search-mob", "#fd-ap-results-mob");

    var stSearch = container.querySelector("#fd-st-search"), stGrid = container.querySelector("#fd-st-chip-grid");
    if (stSearch && stGrid) stSearch.addEventListener("input", function () { ui.drawerStateQuery = stSearch.value; stGrid.innerHTML = buildStateDrawerChipsHtml(bundle, f); });

    var lbSearch = container.querySelector("#fd-lb-search"), lbWrap = container.querySelector("#fd-lb-table-wrap"), lbCount = container.querySelector("#fd-lb-count");
    if (lbSearch && lbWrap) {
      lbSearch.addEventListener("input", function () {
        ui.tableSearch = lbSearch.value;
        var nextRows = getFilteredSortedAirports(agg.airports, st.dashSort, ui.tableSearch);
        lbWrap.innerHTML = buildLeaderboardTableHtml(nextRows, st, f, R, C, esc);
        if (lbCount) lbCount.innerHTML = R.num(C.fmtInt(nextRows.length), "table.airports") + " matching";
      });
    }

    var inspEl = container.querySelector("#fd-state-inspector");
    if (inspEl) {
      var tiles = container.querySelectorAll("[data-inspect-state]");
      for (var ti = 0; ti < tiles.length; ti++) {
        (function (el) {
          function inspect() {
            var idx = parseInt(el.getAttribute("data-inspect-state"), 10);
            if (!isNaN(idx) && agg.states[idx]) { ui.inspectedStateIdx = idx; inspEl.innerHTML = buildStateInspectorHtml(agg.states[idx], R, C, esc); }
          }
          el.addEventListener("mouseenter", inspect); el.addEventListener("focus", inspect);
        })(tiles[ti]);
      }
    }

    container.onclick = function (ev) {
      if (ev.target.closest && ev.target.closest(".ev-num")) return;
      if (ui.apSearchOpen && !ev.target.closest(".fd-ap-wrap")) {
        ui.apSearchOpen = false;
        var drops = container.querySelectorAll(".fd-ap-drop");
        for (var d = 0; d < drops.length; d++) drops[d].style.display = "none";
      }
      var el;
      if ((el = ev.target.closest("[data-stage-mode]"))) { ui.stageMode = el.getAttribute("data-stage-mode"); rerender(); return; }
      if ((el = ev.target.closest("[data-sp-view]"))) { ui.speciesView = el.getAttribute("data-sp-view"); rerender(); return; }
      if (ev.target.closest("#fd-plates-more")) { ui.platesShowAll = !ui.platesShowAll; rerender(); return; }
      if ((el = ev.target.closest("[data-scrub-year]"))) { if (ui.flightPlaying) stopFlightQuietly(); var v = el.getAttribute("data-scrub-year"); ui.scrubYear = v === "all" ? null : parseInt(v, 10); updateFlightHudInPlace(container, bundle, ui.scrubYear, null); return; }
      if ((el = ev.target.closest("[data-rm]"))) {
        stopFlightQuietly();
        var rm = el.getAttribute("data-rm"), rv = parseInt(el.getAttribute("data-val"), 10);
        if (rm === "years") { f.yearMin = yb.min; f.yearMax = yb.max; }
        else if (rm === "p26") f.include2026 = false;
        else if (rm === "state") toggleArrayVal(f.states, rv);
        else if (rm === "group") toggleArrayVal(f.groups, rv);
        else if (rm === "damage") toggleArrayVal(f.damages, rv);
        else if (rm === "cmpap") toggleArrayVal(f.compareAirports, rv);
        rerender(); return;
      }
      if ((el = ev.target.closest("[data-st-tab]"))) { ui.drawerStateTab = el.getAttribute("data-st-tab"); rerender(); return; }
      if ((el = ev.target.closest("[data-toggle-state]"))) { var sI = parseInt(el.getAttribute("data-toggle-state"), 10); if (!isNaN(sI) && sI >= 0) { stopFlightQuietly(); toggleArrayVal(f.states, sI); ui.inspectedStateIdx = sI; rerender(); } return; }
      if ((el = ev.target.closest("[data-toggle-group]"))) { var gI = parseInt(el.getAttribute("data-toggle-group"), 10); if (!isNaN(gI)) { stopFlightQuietly(); toggleArrayVal(f.groups, gI); rerender(); } return; }
      if ((el = ev.target.closest("[data-toggle-dmg]"))) { var dI = parseInt(el.getAttribute("data-toggle-dmg"), 10); if (!isNaN(dI)) { stopFlightQuietly(); toggleArrayVal(f.damages, dI); rerender(); } return; }
      if (ev.target.closest("#fd-clear-states")) { f.states = []; rerender(); return; }
      if (ev.target.closest("#fd-clear-groups")) { f.groups = []; rerender(); return; }
      if (ev.target.closest("#fd-clear-dmgs")) { f.damages = []; rerender(); return; }
      if (ev.target.closest("#fd-clear-cmp")) { f.compareAirports = []; rerender(); return; }
      if (ev.target.closest("#fd-close-detail")) { f.selectedAirport = null; rerender(); return; }
      if ((el = ev.target.closest("[data-toggle-table]"))) { var tk = el.getAttribute("data-toggle-table"); st.tableViews[tk] = !st.tableViews[tk]; rerender(); return; }
      if ((el = ev.target.closest("[data-how-id]"))) { var hid = el.getAttribute("data-how-id"); ui.openHowId = ui.openHowId === hid ? null : hid; rerender(); return; }
      if ((el = ev.target.closest("[data-pick-ap]"))) { var pid = parseInt(el.getAttribute("data-pick-ap"), 10); if (!isNaN(pid)) { f.selectedAirport = pid; ui.apSearchOpen = false; ui.apSearchQuery = ""; rerender(); } return; }
      if ((el = ev.target.closest("[data-toggle-cmp]"))) { var cid = parseInt(el.getAttribute("data-toggle-cmp"), 10); if (!isNaN(cid)) { var ex = f.compareAirports.indexOf(cid); if (ex >= 0) f.compareAirports.splice(ex, 1); else if (f.compareAirports.length < 3) f.compareAirports.push(cid); rerender(); } return; }
      if (ev.target.closest("#fd-cmp-top3")) { f.compareAirports = getFilteredSortedAirports(agg.airports, st.dashSort, ui.tableSearch).slice(0, 3).map(function (r) { return r.a; }); rerender(); return; }
      if ((el = ev.target.closest("[data-deep-nav]"))) { stopFlightQuietly(); root.StrikeRouter.navigate(el.getAttribute("data-deep-nav")); return; }
      if ((el = ev.target.closest("[data-open-ap]"))) { var oid = parseInt(el.getAttribute("data-open-ap"), 10); if (!isNaN(oid)) { f.selectedAirport = oid; rerender(); } return; }
      if ((el = ev.target.closest("[data-min-n]"))) { st.dashSort.minN = parseInt(el.getAttribute("data-min-n"), 10) || DEFAULT_MIN_KNOWN; ui.tableShowAll = false; rerender(); return; }
      if (ev.target.closest("#fd-lb-toggle-all")) { ui.tableShowAll = !ui.tableShowAll; rerender(); return; }
      if ((el = ev.target.closest("[data-sort-col]"))) { var nc = el.getAttribute("data-sort-col"); if (st.dashSort.col === nc) st.dashSort.dir = st.dashSort.dir === "desc" ? "asc" : "desc"; else { st.dashSort.col = nc; st.dashSort.dir = nc === "name" ? "asc" : "desc"; } rerender(); return; }
      if ((el = ev.target.closest("tr[data-row-ap]")) && !ev.target.closest("button, a, .ev-num")) { var rap = parseInt(el.getAttribute("data-row-ap"), 10); if (!isNaN(rap)) { f.selectedAirport = rap; rerender(); } return; }
    };
    container.onkeydown = function (ev) {
      if ((ev.key === "Enter" || ev.key === " ") && ev.target && ev.target.hasAttribute("data-sort-col")) { ev.preventDefault(); ev.target.click(); }
    };
  }

  root.StrikeDashboardScreen = { renderDashboard: renderDashboard };
})(window);
