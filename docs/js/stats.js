/* ==========================================================================
   StrikeSense PS08 — Pure-JS Cube Aggregator & Statistical Engine (docs/js/stats.js)
   Instant (<50 ms) client-side filtering over ysgd, ayd, aegd + Wilson 95% CIs.
   ========================================================================== */
(function (root) {
  "use strict";

  // Damage indices: 0=N, 1=M, 2=M?, 3=S, 4=D, 5=U
  function isDamagingIdx(d) { return d >= 1 && d <= 4; }
  function isKnownIdx(d) { return d >= 0 && d <= 4; }
  function isSeriousIdx(d) { return d === 3 || d === 4; }

  function wilsonCI(k, n, z) {
    var zv = z || 1.959963984540054;
    if (!n || n <= 0) return { p: 0, lo: 0, hi: 0 };
    var p = k / n;
    var z2 = zv * zv;
    var denom = 1 + z2 / n;
    var center = (p + z2 / (2 * n)) / denom;
    var half = (zv * Math.sqrt((p * (1 - p) + z2 / (4 * n)) / n)) / denom;
    return {
      p: p,
      lo: Math.max(0, center - half),
      hi: Math.min(1, center + half),
    };
  }

  function makeSet(arr) {
    if (!arr || arr.length === 0) return null;
    var s = new Set();
    for (var i = 0; i < arr.length; i++) s.add(arr[i]);
    return s;
  }

  /*
   * Primary Dashboard Aggregation over ysgd (F1 year, F2 states, F3 groups, F4 damage)
   * and ayd (F1 year, F2 states, F4 damage -> airports leaderboard & reporting count).
   */
  function aggregateDashboard(bundle, filters) {
    var y0 = filters.yearMin;
    var y1 = filters.include2026 ? 2026 : filters.yearMax;
    var stateSet = makeSet(filters.states);
    var groupSet = makeSet(filters.groups);
    var dmgSet = makeSet(filters.damages);

    var ysgd = bundle.cubes.ysgd.data;
    var nStates = bundle.dict.states.length;
    var nGroups = bundle.dict.groups.length;

    var totalReports = 0;
    var knownReports = 0;
    var damagingReports = 0;
    var seriousReports = 0;
    var unknownDmgReports = 0;
    var fatalReports = 0;
    var unknownSpeciesReports = 0;
    var unknownAirportReports = 0;

    var unkSpGrpIdx = bundle.dict.groups.indexOf("Unknown bird");
    var unkStateIdx = bundle.dict.states.indexOf("Unknown");

    // Per-year maps (1990..2026 -> index y - 1990)
    var nYears = 37;
    var yrTotal = new Int32Array(nYears);
    var yrKnown = new Int32Array(nYears);
    var yrDmg = new Int32Array(nYears);
    var yrUnk = new Int32Array(nYears);
    var yrSer = new Int32Array(nYears);

    // Per-group
    var grpTotal = new Int32Array(nGroups);
    var grpKnown = new Int32Array(nGroups);
    var grpDmg = new Int32Array(nGroups);
    var grpUnk = new Int32Array(nGroups);
    var grpSer = new Int32Array(nGroups);

    // Per-state
    var stTotal = new Int32Array(nStates);
    var stKnown = new Int32Array(nStates);
    var stDmg = new Int32Array(nStates);
    var stUnk = new Int32Array(nStates);

    // Per-era x damage (era 0: 1990-2009, era 1: 2010-2025, era 2: 2026)
    var eraDmg = [new Int32Array(6), new Int32Array(6), new Int32Array(6)];
    var eraTotal = new Int32Array(3);

    for (var i = 0; i < ysgd.length; i += 6) {
      var y = ysgd[i];
      if (y < y0 || y > y1) continue;
      if (y === 2026 && !filters.include2026) continue;
      var s = ysgd[i + 1];
      if (stateSet && !stateSet.has(s)) continue;
      var g = ysgd[i + 2];
      if (groupSet && !groupSet.has(g)) continue;
      var d = ysgd[i + 3];
      if (dmgSet && !dmgSet.has(d)) continue;
      var n = ysgd[i + 4];
      var f = ysgd[i + 5];

      totalReports += n;
      fatalReports += f;
      if (g === unkSpGrpIdx) unknownSpeciesReports += n;
      if (s === unkStateIdx) unknownAirportReports += n;

      var yi = y - 1990;
      yrTotal[yi] += n;
      grpTotal[g] += n;
      stTotal[s] += n;

      var ei = y <= 2009 ? 0 : (y <= 2025 ? 1 : 2);
      eraDmg[ei][d] += n;
      eraTotal[ei] += n;

      if (isKnownIdx(d)) {
        knownReports += n;
        yrKnown[yi] += n;
        grpKnown[g] += n;
        stKnown[s] += n;
        if (isDamagingIdx(d)) {
          damagingReports += n;
          yrDmg[yi] += n;
          grpDmg[g] += n;
          stDmg[s] += n;
        }
        if (isSeriousIdx(d)) {
          seriousReports += n;
          yrSer[yi] += n;
          grpSer[g] += n;
        }
      } else {
        unknownDmgReports += n;
        yrUnk[yi] += n;
        grpUnk[g] += n;
        stUnk[s] += n;
      }
    }

    // Build trend series for years in range
    var trend = [];
    for (var yr = y0; yr <= y1; yr++) {
      if (yr === 2026 && !filters.include2026) continue;
      var idx = yr - 1990;
      var tot = yrTotal[idx];
      var kn = yrKnown[idx];
      var dm = yrDmg[idx];
      trend.push({
        year: yr,
        reports: tot,
        known: kn,
        damaging: dm,
        unknown: yrUnk[idx],
        serious: yrSer[idx],
        dmgShare: kn > 0 ? dm / kn : null,
        unkShare: tot > 0 ? yrUnk[idx] / tot : null,
        isPartial: yr === 2026,
      });
    }

    // Species groups with Wilson 95% CI
    var groups = [];
    for (var gi = 0; gi < nGroups; gi++) {
      var gt = grpTotal[gi];
      if (gt === 0) continue;
      var gk = grpKnown[gi];
      var gd = grpDmg[gi];
      var ci = wilsonCI(gd, gk);
      groups.push({
        g: gi,
        name: bundle.dict.groups[gi],
        reports: gt,
        known: gk,
        damaging: gd,
        serious: grpSer[gi],
        unknown: grpUnk[gi],
        unkShare: gt > 0 ? grpUnk[gi] / gt : 0,
        dmgShare: gk > 0 ? ci.p : 0,
        ciLo: ci.lo,
        ciHi: ci.hi,
      });
    }

    // States with Wilson 95% CI
    var states = [];
    for (var si = 0; si < nStates; si++) {
      var stt = stTotal[si];
      var stk = stKnown[si];
      var std = stDmg[si];
      var sci = wilsonCI(std, stk);
      states.push({
        s: si,
        code: bundle.dict.states[si],
        region: bundle.dict.state_regions[si],
        reports: stt,
        known: stk,
        damaging: std,
        unknown: stUnk[si],
        dmgShare: stk > 0 ? sci.p : 0,
        ciLo: sci.lo,
        ciHi: sci.hi,
      });
    }

    // Severity mix per era
    var severityByEra = [];
    var eraNames = ["1990-2009", "2010-2025", "2026 (partial)"];
    for (var e = 0; e < 3; e++) {
      if (e === 2 && !filters.include2026) continue;
      if (eraTotal[e] === 0) continue;
      var shares = [];
      for (var dc = 0; dc < 6; dc++) {
        shares.push({
          code: bundle.dict.damage[dc],
          count: eraDmg[e][dc],
          share: eraDmg[e][dc] / eraTotal[e],
        });
      }
      severityByEra.push({ era: eraNames[e], total: eraTotal[e], breakdown: shares });
    }

    // Airports aggregation over ayd (F1 year, F2 state, F4 damage)
    var apRes = aggregateAirports(bundle, filters);

    return {
      kpis: {
        reports: totalReports,
        known: knownReports,
        damaging: damagingReports,
        serious: seriousReports,
        dmgShare: knownReports > 0 ? damagingReports / knownReports : null,
        unkDmgCount: unknownDmgReports,
        unkDmgShare: totalReports > 0 ? unknownDmgReports / totalReports : null,
        airportsReporting: apRes.reportingCount,
        fatalReports: fatalReports,
        unkSpShare: totalReports > 0 ? unknownSpeciesReports / totalReports : null,
        unkStateShare: totalReports > 0 ? unknownAirportReports / totalReports : null,
      },
      trend: trend,
      groups: groups,
      states: states,
      severityByEra: severityByEra,
      airports: apRes.rows,
    };
  }

  function aggregateAirports(bundle, filters) {
    var y0 = filters.yearMin;
    var y1 = filters.include2026 ? 2026 : filters.yearMax;
    var stateSet = makeSet(filters.states);
    var dmgSet = makeSet(filters.damages);

    var ayd = bundle.cubes.ayd.data;
    var apDict = bundle.dict.airports;
    var nAp = apDict.length;

    var tot = new Int32Array(nAp);
    var kn = new Int32Array(nAp);
    var dmg = new Int32Array(nAp);
    var unk = new Int32Array(nAp);
    var fat = new Int32Array(nAp);
    var firstY = new Int32Array(nAp);
    var lastY = new Int32Array(nAp);

    for (var i = 0; i < ayd.length; i += 5) {
      var a = ayd[i];
      var y = ayd[i + 1];
      if (y < y0 || y > y1) continue;
      if (y === 2026 && !filters.include2026) continue;
      if (stateSet && !stateSet.has(apDict[a].s)) continue;
      var d = ayd[i + 2];
      if (dmgSet && !dmgSet.has(d)) continue;
      var n = ayd[i + 3];
      var f = ayd[i + 4];

      tot[a] += n;
      fat[a] += f;
      if (firstY[a] === 0 || y < firstY[a]) firstY[a] = y;
      if (y > lastY[a]) lastY[a] = y;
      if (isKnownIdx(d)) {
        kn[a] += n;
        if (isDamagingIdx(d)) dmg[a] += n;
      } else {
        unk[a] += n;
      }
    }

    var rows = [];
    for (var ai = 0; ai < nAp; ai++) {
      if (tot[ai] === 0) continue;
      var ci = wilsonCI(dmg[ai], kn[ai]);
      var meta = apDict[ai];
      rows.push({
        a: ai,
        id: meta.id,
        name: meta.name,
        state: meta.state,
        eligible: meta.eligible,
        reports: tot[ai],
        known: kn[ai],
        damaging: dmg[ai],
        unknown: unk[ai],
        fatalReports: fat[ai],
        dmgShare: kn[ai] > 0 ? ci.p : 0,
        wilsonLo: ci.lo,
        wilsonHi: ci.hi,
        unkShare: tot[ai] > 0 ? unk[ai] / tot[ai] : 0,
        firstY: firstY[ai],
        lastY: lastY[ai],
      });
    }

    return { reportingCount: rows.length, rows: rows };
  }

  // Airport-specific yearly history + era species mix (from ayd + aegd)
  function getAirportDetail(bundle, airportIdx, filters) {
    var y0 = filters ? filters.yearMin : 1990;
    var y1 = filters ? (filters.include2026 ? 2026 : filters.yearMax) : 2025;
    var dmgSet = filters ? makeSet(filters.damages) : null;
    var groupSet = filters ? makeSet(filters.groups) : null;

    var ayd = bundle.cubes.ayd.data;
    var yrMap = new Map();
    for (var i = 0; i < ayd.length; i += 5) {
      if (ayd[i] !== airportIdx) continue;
      var y = ayd[i + 1];
      if (y < y0 || y > y1) continue;
      var d = ayd[i + 2];
      if (dmgSet && !dmgSet.has(d)) continue;
      var n = ayd[i + 3];
      var cur = yrMap.get(y) || { year: y, reports: 0, known: 0, damaging: 0, unknown: 0 };
      cur.reports += n;
      if (isKnownIdx(d)) {
        cur.known += n;
        if (isDamagingIdx(d)) cur.damaging += n;
      } else {
        cur.unknown += n;
      }
      yrMap.set(y, cur);
    }
    var yearly = [];
    for (var yr = y0; yr <= y1; yr++) {
      if (yr === 2026 && (!filters || !filters.include2026)) continue;
      var rec = yrMap.get(yr) || { year: yr, reports: 0, known: 0, damaging: 0, unknown: 0 };
      yearly.push(rec);
    }

    // Era x species group from aegd
    var aegd = bundle.cubes.aegd.data;
    var nGroups = bundle.dict.groups.length;
    var eraTotals = [new Int32Array(nGroups), new Int32Array(nGroups)];
    var eraDmg = [new Int32Array(nGroups), new Int32Array(nGroups)];
    var allGrpTot = new Int32Array(nGroups);
    var allGrpKn = new Int32Array(nGroups);
    var allGrpDmg = new Int32Array(nGroups);

    for (var j = 0; j < aegd.length; j += 5) {
      if (aegd[j] !== airportIdx) continue;
      var e = aegd[j + 1];
      if (e > 1) continue; // Complete eras 1990-2009 & 2010-2025
      var g = aegd[j + 2];
      if (groupSet && !groupSet.has(g)) continue;
      var dc = aegd[j + 3];
      if (dmgSet && !dmgSet.has(dc)) continue;
      var cnt = aegd[j + 4];
      eraTotals[e][g] += cnt;
      allGrpTot[g] += cnt;
      if (isKnownIdx(dc)) {
        allGrpKn[g] += cnt;
        if (isDamagingIdx(dc)) {
          eraDmg[e][g] += cnt;
          allGrpDmg[g] += cnt;
        }
      }
    }

    var groupMix = [];
    for (var gi = 0; gi < nGroups; gi++) {
      if (allGrpTot[gi] === 0) continue;
      var ci = wilsonCI(allGrpDmg[gi], allGrpKn[gi]);
      groupMix.push({
        g: gi,
        name: bundle.dict.groups[gi],
        era0: eraTotals[0][gi],
        era1: eraTotals[1][gi],
        reports: allGrpTot[gi],
        known: allGrpKn[gi],
        damaging: allGrpDmg[gi],
        dmgShare: ci.p,
        ciLo: ci.lo,
        ciHi: ci.hi,
      });
    }
    groupMix.sort(function (a, b) { return b.damaging - a.damaging || b.reports - a.reports; });

    return {
      airport: bundle.dict.airports[airportIdx],
      yearly: yearly,
      groupMix: groupMix,
    };
  }

  /*
   * Section 9.6 Data-Derived Priorities Panel (national, state, or single airport scope):
   * - Top 3 species groups by damaging count with n & Wilson 95% CI
   * - Last 5 complete years (2021-2025) vs previous 5 years (2016-2020) damaging change
   * - Unknown-species warning if > 40%
   * - Evidence label High (n >= 500) / Medium (n >= 100) / Low (n < 100)
   */
  function computePriorities(bundle, scope) {
    var topGroups = [];
    var dmgLast5 = 0;
    var dmgPrev5 = 0;
    var totalReports = 0;
    var unkSpReports = 0;
    var scopeLabel = "National (all records)";
    var unkGrpIdx = bundle.dict.groups.indexOf("Unknown bird");

    if (scope && scope.airportIdx !== null && scope.airportIdx !== undefined) {
      var ap = bundle.dict.airports[scope.airportIdx];
      scopeLabel = ap.id + " — " + ap.name;
      var det = getAirportDetail(bundle, scope.airportIdx, { yearMin: 1990, yearMax: 2025, include2026: false });
      for (var i = 0; i < det.yearly.length; i++) {
        var yr = det.yearly[i].year;
        totalReports += det.yearly[i].reports;
        if (yr >= 2021 && yr <= 2025) dmgLast5 += det.yearly[i].damaging;
        else if (yr >= 2016 && yr <= 2020) dmgPrev5 += det.yearly[i].damaging;
      }
      for (var k = 0; k < det.groupMix.length; k++) {
        if (det.groupMix[k].g === unkGrpIdx) unkSpReports += det.groupMix[k].reports;
      }
      topGroups = det.groupMix
        .filter(function (g) { return g.g !== unkGrpIdx && g.damaging > 0; })
        .slice(0, 3);
      if (topGroups.length === 0) topGroups = det.groupMix.slice(0, 3);
    } else {
      var agg = aggregateDashboard(bundle, {
        yearMin: 1990,
        yearMax: 2025,
        include2026: false,
        states: scope && scope.states ? scope.states : [],
        groups: [],
        damages: [],
      });
      if (scope && scope.states && scope.states.length > 0) {
        scopeLabel = "States: " + scope.states.map(function (si) { return bundle.dict.states[si]; }).join(", ");
      }
      totalReports = agg.kpis.reports;
      for (var t = 0; t < agg.trend.length; t++) {
        var y = agg.trend[t].year;
        if (y >= 2021 && y <= 2025) dmgLast5 += agg.trend[t].damaging;
        else if (y >= 2016 && y <= 2020) dmgPrev5 += agg.trend[t].damaging;
      }
      var grpCopy = agg.groups.slice().sort(function (a, b) { return b.damaging - a.damaging; });
      for (var m = 0; m < grpCopy.length; m++) {
        if (grpCopy[m].g === unkGrpIdx) unkSpReports += grpCopy[m].reports;
      }
      topGroups = grpCopy.filter(function (g) { return g.g !== unkGrpIdx && g.damaging > 0; }).slice(0, 3);
    }

    var unkSpShare = totalReports > 0 ? unkSpReports / totalReports : 0;
    var delta5 = dmgLast5 - dmgPrev5;
    var pctChange5 = dmgPrev5 > 0 ? (delta5 / dmgPrev5) : null;
    var evidence = totalReports >= 500 ? "High" : (totalReports >= 100 ? "Medium" : "Low");

    return {
      scopeLabel: scopeLabel,
      totalReports: totalReports,
      topGroups: topGroups,
      dmgLast5: dmgLast5,
      dmgPrev5: dmgPrev5,
      delta5: delta5,
      pctChange5: pctChange5,
      unkSpShare: unkSpShare,
      unkSpWarning: unkSpShare > 0.40,
      evidence: evidence,
    };
  }

  // PR-AUC & ROC-AUC in JS (for live in-browser Training Lab)
  function computeMetricsJS(yTrue, probs) {
    var n = yTrue.length;
    var order = new Array(n);
    var pos = 0;
    for (var i = 0; i < n; i++) {
      order[i] = i;
      if (yTrue[i] === 1) pos++;
    }
    var neg = n - pos;
    if (pos === 0 || neg === 0) return { prAuc: 0, rocAuc: 0.5, brier: 0 };

    order.sort(function (a, b) { return probs[b] - probs[a]; });

    var tp = 0;
    var fp = 0;
    var prevRecall = 0;
    var prevFpr = 0;
    var prevTpr = 0;
    var prAuc = 0;
    var rocAuc = 0;
    var brierSum = 0;

    for (var k = 0; k < n; k++) {
      var idx = order[k];
      var y = yTrue[idx];
      var p = probs[idx];
      brierSum += (p - y) * (p - y);
      if (y === 1) tp++;
      else fp++;

      // Handle ties cleanly by stepping only at group end
      if (k === n - 1 || probs[order[k + 1]] !== p) {
        var recall = tp / pos;
        var prec = tp / (tp + fp);
        var fpr = fp / neg;
        prAuc += (recall - prevRecall) * prec;
        rocAuc += (fpr - prevFpr) * (recall + prevTpr) * 0.5;
        prevRecall = recall;
        prevFpr = fpr;
        prevTpr = recall;
      }
    }
    return { prAuc: prAuc, rocAuc: rocAuc, brier: brierSum / n };
  }

  var api = {
    wilsonCI: wilsonCI,
    aggregateDashboard: aggregateDashboard,
    aggregateAirports: aggregateAirports,
    getAirportDetail: getAirportDetail,
    computePriorities: computePriorities,
    computeMetricsJS: computeMetricsJS,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.StrikeStats = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
