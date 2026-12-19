/* ==========================================================================
   StrikeSense PS08 — Pure-JS Inference Engine (v4 CRUSH Edition: docs/js/ai.js)
   Runs:
   - RadarNet v3 (20-feature 5-MLP + Platt)
   - v4 Arena Models (45-feature LogReg v4, 5-MLP v4, Monotone HGB Trees v4, OOF Blend v4)
   - AI-3 CountNet (Poisson HGB / Poisson GLM + VALID 90% split-conformal interval)
   - AI-2 Context (Year rank among 248 airports, surprise vs own history, lift vs prior)
   - ImpactNet (157 species + OTHER 5-MLP + Platt)
   Works identically in browsers (file:// or http://) and Node.js (parity tests).
   ========================================================================== */
(function (root) {
  "use strict";

  function clampProb(p) {
    return p < 1e-6 ? 1e-6 : (p > 1 - 1e-6 ? 1 - 1e-6 : p);
  }

  function sigmoid(z) {
    var zc = z < -40 ? -40 : (z > 40 ? 40 : z);
    return 1.0 / (1.0 + Math.exp(-zc));
  }

  function logit(p) {
    var pc = clampProb(p);
    return Math.log(pc / (1.0 - pc));
  }

  function applyPlatt(p, platt) {
    return sigmoid(platt.a * logit(p) + platt.b);
  }

  function decodeFloat32Base64(b64) {
    var bytes;
    if (typeof atob === "function") {
      var bin = atob(b64);
      bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    } else if (typeof Buffer !== "undefined") {
      var buf = Buffer.from(b64, "base64");
      bytes = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
    } else {
      throw new Error("No base64 decoder available");
    }
    return new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4);
  }

  // Forward pass for one sklearn ReLU-hidden + sigmoid-output MLP
  function mlpForward(x, net) {
    var W = net.W;
    var b = net.b;
    var h = x;
    var nLayers = W.length;
    for (var l = 0; l < nLayers; l++) {
      var wl = W[l];
      var bl = b[l];
      var inDim = wl.length;
      var outDim = bl.length;
      var next = new Float64Array(outDim);
      for (var j = 0; j < outDim; j++) next[j] = bl[j];
      for (var i = 0; i < inDim; i++) {
        var xi = h[i];
        if (xi === 0) continue;
        var row = wl[i];
        for (var j2 = 0; j2 < outDim; j2++) {
          next[j2] += xi * row[j2];
        }
      }
      if (l < nLayers - 1) {
        for (var k = 0; k < outDim; k++) {
          if (next[k] < 0) next[k] = 0;
        }
      }
      h = next;
    }
    return sigmoid(h[0]);
  }

  // Exact pure-JS sklearn HistGradientBoosting tree evaluator (num_threshold <= replay)
  function evalHgbRaw(exported, xVec) {
    var raw = exported.baseline;
    var trees = exported.trees;
    for (var t = 0; t < trees.length; t++) {
      var tr = trees[t];
      var f = tr.f, th = tr.t, l = tr.l, r = tr.r, v = tr.v;
      var idx = 0;
      while (f[idx] !== -1) {
        idx = (xVec[f[idx]] <= th[idx]) ? l[idx] : r[idx];
      }
      raw += v[idx];
    }
    return raw;
  }

  function evalLinearRaw(linObj, xScaled) {
    var w = linObj.w;
    var z = linObj.b;
    for (var i = 0; i < w.length; i++) z += w[i] * xScaled[i];
    return z;
  }

  var _xCache = null;
  var _xV4Cache = null;
  var _rowIndexMap = null;
  var _yearRanksCache = null;

  function getRadarX(bundle) {
    if (!_xCache || _xCache._src !== bundle.radar.rows.x_b64) {
      _xCache = decodeFloat32Base64(bundle.radar.rows.x_b64);
      _xCache._src = bundle.radar.rows.x_b64;
    }
    return _xCache;
  }

  function getRadarXV4(bundle) {
    var b64 = bundle.radar.rows.x_v4_b64;
    if (!b64) return null;
    if (!_xV4Cache || _xV4Cache._src !== b64) {
      _xV4Cache = decodeFloat32Base64(b64);
      _xV4Cache._src = b64;
    }
    return _xV4Cache;
  }

  function getRadarRowIndex(bundle, airportIdx, year) {
    if (!_rowIndexMap || _rowIndexMap._src !== bundle.radar.rows.x_b64) {
      var m = new Map();
      var r = bundle.radar.rows;
      for (var i = 0; i < r.n_rows; i++) {
        m.set(r.a[i] + ":" + r.year[i], i);
      }
      m._src = bundle.radar.rows.x_b64;
      _rowIndexMap = m;
    }
    var idx = _rowIndexMap.get(airportIdx + ":" + year);
    return idx === undefined ? -1 : idx;
  }

  function extractRadarRowRaw(bundle, rowIdx) {
    var X = getRadarX(bundle);
    var nf = bundle.radar.rows.n_feats;
    var off = rowIdx * nf;
    var out = new Float64Array(nf);
    for (var j = 0; j < nf; j++) out[j] = X[off + j];
    return out;
  }

  function extractRadarRowV4(bundle, rowIdx) {
    var X = getRadarXV4(bundle);
    if (!X) return null;
    var nf = bundle.radar.rows.n_feats_v4;
    var off = rowIdx * nf;
    var out = new Float64Array(nf);
    for (var j = 0; j < nf; j++) out[j] = X[off + j];
    return out;
  }

  function scaleRadarVector(xLog, scaler) {
    var n = xLog.length;
    var sc = new Float64Array(n);
    var mean = scaler.mean;
    var std = scaler.std;
    for (var i = 0; i < n; i++) {
      sc[i] = (xLog[i] - mean[i]) / std[i];
    }
    return sc;
  }

  function assignBand(p, bands) {
    if (p < bands[0]) return "LOW";
    if (p < bands[1]) return "MODERATE";
    return "HIGH";
  }

  function conformalCall(p, q) {
    var inYes = (1.0 - p) <= q;
    var inNo = p <= q;
    var set = [];
    if (inNo) set.push("No");
    if (inYes) set.push("Yes");
    var label = set.length === 1 ? "Confident" : "Toss-up";
    return { inYes: inYes, inNo: inNo, set: set, label: label };
  }

  // ---- RadarNet v3 (20 features) ----
  function predictRadarScaled(xScaled, bundle) {
    var nets = bundle.radar.nets;
    var platt = bundle.radar.platt;
    var sumRaw = 0;
    var pMin = 1.0;
    var pMax = 0.0;
    var perCal = [];
    for (var k = 0; k < nets.length; k++) {
      var pr = mlpForward(xScaled, nets[k]);
      var pc = applyPlatt(pr, platt);
      sumRaw += pr;
      perCal.push(pc);
      if (pc < pMin) pMin = pc;
      if (pc > pMax) pMax = pc;
    }
    var pRaw = sumRaw / nets.length;
    var pCal = applyPlatt(pRaw, platt);
    return {
      pCal: pCal,
      pRaw: pRaw,
      pMin: pMin,
      pMax: pMax,
      perCal: perCal,
      band: assignBand(pCal, bundle.radar.bands),
      conformal: conformalCall(pCal, bundle.radar.conformal.q),
    };
  }

  function predictRadarRow(bundle, rowIdx) {
    var xLog = extractRadarRowRaw(bundle, rowIdx);
    var xSc = scaleRadarVector(xLog, bundle.radar.scaler);
    var res = predictRadarScaled(xSc, bundle);
    res.rowIdx = rowIdx;
    res.xLog = xLog;
    res.xScaled = xSc;
    return res;
  }

  // ---- v4 Arena Models & Champion (45 features) ----
  function predictHgbV4(xV4, bundle) {
    var h = bundle.arena.champion_model.hgb_v4;
    var rawP = sigmoid(evalHgbRaw(h.exported, xV4));
    return { pRaw: rawP, pCal: applyPlatt(rawP, h.platt) };
  }

  function predictMlpV4(xV4Scaled, bundle) {
    var m = bundle.arena.champion_model.mlp_v4;
    var sumRaw = 0;
    var pMin = 1.0, pMax = 0.0;
    var perCal = [];
    for (var k = 0; k < m.nets.length; k++) {
      var pr = mlpForward(xV4Scaled, m.nets[k]);
      var pc = applyPlatt(pr, m.platt);
      sumRaw += pr;
      perCal.push(pc);
      if (pc < pMin) pMin = pc;
      if (pc > pMax) pMax = pc;
    }
    var pRaw = sumRaw / m.nets.length;
    return { pRaw: pRaw, pCal: applyPlatt(pRaw, m.platt), pMin: pMin, pMax: pMax, perCal: perCal };
  }

  function predictLogRegV4(xV4Scaled, bundle) {
    var lr = bundle.arena.champion_model.logreg_v4;
    var rawP = sigmoid(evalLinearRaw(lr, xV4Scaled));
    return { pRaw: rawP, pCal: applyPlatt(rawP, lr.platt) };
  }

  function predictChampionFromV4(xV4, bundle) {
    var ar = bundle.arena;
    var cm = ar.champion_model;
    var xSc = scaleRadarVector(xV4, ar.scaler_v4);
    var key = cm.key;

    // Also evaluate sibling v4 models for transparent cross-family agreement range!
    var lrRes = predictLogRegV4(xSc, bundle);
    var mlpRes = predictMlpV4(xSc, bundle);
    var hgbRes = predictHgbV4(xV4, bundle);

    var pCal, pRaw;
    if (key === "B2_logreg_v4") {
      pCal = lrRes.pCal;
      pRaw = lrRes.pRaw;
    } else if (key === "MLP_v4_rich") {
      pCal = mlpRes.pCal;
      pRaw = mlpRes.pRaw;
    } else if (key === "HGB_v4") {
      pCal = hgbRes.pCal;
      pRaw = hgbRes.pRaw;
    } else if (key === "Blend_v4") {
      var w = cm.blend_v4.weights;
      pRaw = sigmoid(w[0] * logit(mlpRes.pRaw) + w[1] * logit(hgbRes.pRaw) + w[2] * logit(lrRes.pRaw));
      pCal = applyPlatt(pRaw, cm.blend_v4.platt);
    } else {
      // Fallback to v3 MLP
      var v3 = predictRadarScaled(scaleRadarVector(xV4.subarray(0, 20), bundle.radar.scaler), bundle);
      return v3;
    }

    // Cross-family agreement span (LogReg, MLP-5, HGB) + 5-MLP internal span
    var famProbs = [lrRes.pCal, mlpRes.pCal, hgbRes.pCal];
    var pMin = Math.min(mlpRes.pMin, lrRes.pCal, hgbRes.pCal);
    var pMax = Math.max(mlpRes.pMax, lrRes.pCal, hgbRes.pCal);

    return {
      championKey: key,
      pCal: pCal,
      pRaw: pRaw,
      pMin: pMin,
      pMax: pMax,
      perModel: { logreg_v4: lrRes.pCal, mlp_v4: mlpRes.pCal, hgb_v4: hgbRes.pCal },
      perCal: famProbs,
      band: assignBand(pCal, cm.bands),
      conformal: conformalCall(pCal, cm.conformal.q),
      xV4: xV4,
      xV4Scaled: xSc,
    };
  }

  // ---- AI-3 Expected Damaging Strike Count + VALID 90% Split-Conformal Interval ----
  function predictCountFromV4(xV4, bundle) {
    var cnt = bundle.arena.count_model;
    var ck = cnt.champion_key;
    var yhat;
    if (ck === "poisson_glm") {
      var xSc = scaleRadarVector(xV4, bundle.arena.scaler_v4);
      yhat = Math.exp(evalLinearRaw(cnt.poisson_glm, xSc));
    } else {
      yhat = Math.exp(evalHgbRaw(cnt.poisson_hgb, xV4));
    }
    var conf = cnt.metrics.conformal;
    var scale = Math.sqrt(Math.max(0.0, yhat) + (conf.scale_offset || 0.5));
    var lo = Math.max(0.0, yhat - conf.q * scale);
    var hi = yhat + conf.q * scale;
    return {
      championKey: ck,
      expectedCount: yhat,
      ciLo: lo,
      ciHi: hi,
      alpha: conf.alpha,
      q: conf.q,
    };
  }

  function predictChampionRow(bundle, rowIdx) {
    if (!bundle.arena || !bundle.radar.rows.x_v4_b64) {
      return predictRadarRow(bundle, rowIdx);
    }
    var xV4 = extractRadarRowV4(bundle, rowIdx);
    var res = predictChampionFromV4(xV4, bundle);
    res.rowIdx = rowIdx;
    res.count = predictCountFromV4(xV4, bundle);
    return res;
  }

  // AI-2 Year-level rank cache across all 248 eligible airports
  function getYearRanks(bundle, year) {
    var key = year + ":" + (bundle.arena ? bundle.arena.champion_key : "v3");
    if (!_yearRanksCache) _yearRanksCache = {};
    if (_yearRanksCache[key]) return _yearRanksCache[key];

    var r = bundle.radar.rows;
    var items = [];
    for (var i = 0; i < r.n_rows; i++) {
      if (r.year[i] !== year) continue;
      var p = bundle.arena ? predictChampionRow(bundle, i).pCal : predictRadarRow(bundle, i).pCal;
      items.push({ rowIdx: i, a: r.a[i], p: p });
    }
    items.sort(function (a, b) { return b.p - a.p; });
    var rankByAirport = {};
    for (var k = 0; k < items.length; k++) {
      rankByAirport[items[k].a] = { rank: k + 1, total: items.length, percentile: 1.0 - k / Math.max(1, items.length - 1) };
    }
    _yearRanksCache[key] = rankByAirport;
    return rankByAirport;
  }

  // Primary Radar inference API (automatically uses frozen v4 Champion + CountNet + AI-2 Rank/Surprise/Lift!)
  function predictRadarAirportYear(bundle, airportIdx, year) {
    var rowIdx = getRadarRowIndex(bundle, airportIdx, year);
    if (rowIdx < 0) return null;
    var r = bundle.radar.rows;
    var res = predictChampionRow(bundle, rowIdx);
    res.airportIdx = airportIdx;
    res.year = year;
    res.split = r.split[rowIdx];
    res.label = r.label[rowIdx];
    res.n_rep = r.n_rep[rowIdx];
    res.n_dmg = r.n_dmg[rowIdx];
    res.xLog = extractRadarRowRaw(bundle, rowIdx);
    res.xScaled = scaleRadarVector(res.xLog, bundle.radar.scaler);

    // AI-2 Saturation context: Rank among 248, Surprise vs own TRAIN prior, Lift vs prior
    var b0 = r.b0 ? r.b0[rowIdx] : 0.5;
    var ranks = getYearRanks(bundle, year);
    var rk = ranks[airportIdx] || { rank: 1, total: 248, percentile: 0.5 };
    res.b0Prior = b0;
    res.rankInYear = rk.rank;
    res.totalInYear = rk.total;
    res.surpriseVsHistory = res.pCal - b0;
    res.liftVsPrior = b0 > 0.01 ? (res.pCal / b0) : null;
    res.isNearCertain = (b0 > 0.85 || res.pCal >= 0.95);
    return res;
  }

  // Occlusion by disjoint feature families (supports both v4 45-feature 6-family and v3 20-feature 5-family)
  function radarOcclusion(bundle, xScaledOrV4, baseProb, isV4) {
    if (isV4 && bundle.arena) {
      var fams4 = bundle.arena.occlusion_families_v4;
      var keys4 = Object.keys(fams4);
      var mean4 = bundle.arena.scaler_v4.mean;
      var out4 = [];
      for (var i = 0; i < keys4.length; i++) {
        var fam = keys4[i];
        var idxs = fams4[fam];
        var xMod = new Float64Array(xScaledOrV4);
        for (var j = 0; j < idxs.length; j++) xMod[idxs[j]] = mean4[idxs[j]];
        var modP = predictChampionFromV4(xMod, bundle).pCal;
        out4.push({ family: fam, indices: idxs, delta: baseProb - modP, pWithout: modP });
      }
      out4.sort(function (a, b) { return Math.abs(b.delta) - Math.abs(a.delta); });
      return out4;
    }

    var fams = bundle.radar.occlusion_families;
    var keys = Object.keys(fams);
    var out = [];
    for (var i2 = 0; i2 < keys.length; i2++) {
      var fam2 = keys[i2];
      var idxs2 = fams[fam2];
      var xMod2 = new Float64Array(xScaledOrV4);
      for (var j2 = 0; j2 < idxs2.length; j2++) xMod2[idxs2[j2]] = 0.0;
      var modRes = predictRadarScaled(xMod2, bundle);
      out.push({ family: fam2, indices: idxs2, delta: baseProb - modRes.pCal, pWithout: modRes.pCal });
    }
    out.sort(function (a, b) { return Math.abs(b.delta) - Math.abs(a.delta); });
    return out;
  }

  // Approximate What-If: adjust n_l1 (idx 0), d_l1 (idx 3), recompute dshare_l1 (idx 9) on Champion & CountNet
  function predictRadarWhatIf(bundle, xBase, nL1, dL1) {
    var nClean = Math.max(0, Number(nL1) || 0);
    var dClean = Math.min(nClean, Math.max(0, Number(dL1) || 0));
    var xMod = new Float64Array(xBase);
    xMod[0] = Math.log1p(nClean);
    xMod[3] = Math.log1p(dClean);
    xMod[9] = nClean > 0 ? dClean / nClean : 0.0;
    if (bundle.arena && xMod.length === bundle.radar.rows.n_feats_v4) {
      // Also update known_dshare_l1 (idx 29) proportionally when n_l1/d_l1 change
      xMod[29] = nClean > 0 ? Math.min(1.0, dClean / Math.max(1, nClean * (1.0 - (xMod[16] || 0)))) : 0.0;
      var ch = predictChampionFromV4(xMod, bundle);
      ch.count = predictCountFromV4(xMod, bundle);
      return ch;
    }
    var xSc = scaleRadarVector(xMod, bundle.radar.scaler);
    return predictRadarScaled(xSc, bundle);
  }

  // ---- ImpactNet forward pass given (keptIdx, airportTe, apLogn) ----
  function predictImpactRaw(bundle, keptIdx, airportTe, apLogn) {
    var imp = bundle.impact;
    var dim = imp.input_dim;
    var x = new Float64Array(dim);
    var idx = (keptIdx >= 0 && keptIdx <= imp.other_index) ? keptIdx : imp.other_index;
    x[idx] = 1.0;
    x[imp.other_index + 1] = airportTe;
    x[imp.other_index + 2] = apLogn;

    var nets = imp.nets;
    var platt = imp.platt;
    var sumRaw = 0;
    var pMin = 1.0;
    var pMax = 0.0;
    for (var k = 0; k < nets.length; k++) {
      var pr = mlpForward(x, nets[k]);
      var pc = applyPlatt(pr, platt);
      sumRaw += pr;
      if (pc < pMin) pMin = pc;
      if (pc > pMax) pMax = pc;
    }
    var pRaw = sumRaw / nets.length;
    var pCal = applyPlatt(pRaw, platt);
    return { pCal: pCal, pRaw: pRaw, pMin: pMin, pMax: pMax };
  }

  function predictImpact(bundle, speciesIdx, airportIdxOrOther) {
    var sp = bundle.dict.species[speciesIdx];
    var imp = bundle.impact;
    var te = imp.m0;
    var logn = 0.0;
    var nTrainAp = 0;
    if (airportIdxOrOther !== null && airportIdxOrOther !== undefined && airportIdxOrOther !== "OTHER") {
      var rec = imp.airport_te[String(airportIdxOrOther)];
      if (rec) {
        te = rec[0];
        logn = rec[1];
        nTrainAp = rec[2];
      }
    }
    var full = predictImpactRaw(bundle, sp.kept_idx, te, logn);
    var speciesOnly = predictImpactRaw(bundle, sp.kept_idx, imp.mean_airport_te, imp.mean_ap_logn);
    full.speciesEffectP = speciesOnly.pCal;
    full.airportDelta = full.pCal - speciesOnly.pCal;
    full.airportTe = te;
    full.airportTrainN = nTrainAp;
    full.species = sp;
    return full;
  }

  // Gate G6 (<=1e-4) + Gate G18 (<=1e-5) Parity verification across ALL vectors!
  function runParityCheck(bundle) {
    var par = bundle.parity;
    var tol = par.tolerance || 1e-4;
    var champTol = par.champion_tolerance || 1e-5;

    var rMaxDiff = 0;
    var rMaxSpreadDiff = 0;
    for (var i = 0; i < par.radar.length; i++) {
      var v = par.radar[i];
      var pred = predictRadarRow(bundle, v.row_idx);
      var d = Math.abs(pred.pCal - v.p_cal);
      var ds = Math.max(Math.abs(pred.pMin - v.p_min), Math.abs(pred.pMax - v.p_max));
      if (d > rMaxDiff) rMaxDiff = d;
      if (ds > rMaxSpreadDiff) rMaxSpreadDiff = ds;
    }

    var iMaxDiff = 0;
    var iMaxSpreadDiff = 0;
    for (var j = 0; j < par.impact.length; j++) {
      var iv = par.impact[j];
      var ip = predictImpactRaw(bundle, iv.kept_idx, iv.te, iv.ap_logn);
      var id = Math.abs(ip.pCal - iv.p_cal);
      var ids = Math.max(Math.abs(ip.pMin - iv.p_min), Math.abs(ip.pMax - iv.p_max));
      if (id > iMaxDiff) iMaxDiff = id;
      if (ids > iMaxSpreadDiff) iMaxSpreadDiff = ids;
    }

    var cMaxDiff = 0;
    var cntMaxDiff = 0;
    var champCount = par.champion ? par.champion.length : 0;
    if (par.champion && bundle.arena) {
      for (var c = 0; c < par.champion.length; c++) {
        var cv = par.champion[c];
        var cp = predictChampionRow(bundle, cv.row_idx);
        var cd = Math.abs(cp.pCal - cv.p_cal);
        var cntd = Math.abs(cp.count.expectedCount - cv.exp_count);
        if (cd > cMaxDiff) cMaxDiff = cd;
        if (cntd > cntMaxDiff) cntMaxDiff = cntd;
      }
    }

    var hgbMaxDiff = 0;
    var hgbCount = par.hgb_trees ? par.hgb_trees.length : 0;
    if (par.hgb_trees && bundle.arena) {
      for (var h = 0; h < par.hgb_trees.length; h++) {
        var hv = par.hgb_trees[h];
        var hp = predictHgbV4(extractRadarRowV4(bundle, hv.row_idx), bundle);
        var hd = Math.abs(hp.pCal - hv.p_cal);
        if (hd > hgbMaxDiff) hgbMaxDiff = hd;
      }
    }

    var g6Pass = (rMaxDiff <= tol) && (iMaxDiff <= tol);
    var g18Pass = (!champCount || (cMaxDiff <= champTol && cntMaxDiff <= champTol)) && (!hgbCount || hgbMaxDiff <= champTol);

    return {
      pass: g6Pass && g18Pass,
      g6Pass: g6Pass,
      g18Pass: g18Pass,
      tolerance: tol,
      championTolerance: champTol,
      radarCount: par.radar.length,
      radarMaxDiff: rMaxDiff,
      radarMaxSpreadDiff: rMaxSpreadDiff,
      impactCount: par.impact.length,
      impactMaxDiff: iMaxDiff,
      impactMaxSpreadDiff: iMaxSpreadDiff,
      championCount: champCount,
      championMaxDiff: cMaxDiff,
      countMaxDiff: cntMaxDiff,
      hgbCount: hgbCount,
      hgbMaxDiff: hgbMaxDiff,
      totalVectors: par.radar.length + par.impact.length + champCount + hgbCount,
    };
  }

  var api = {
    sigmoid: sigmoid,
    logit: logit,
    applyPlatt: applyPlatt,
    decodeFloat32Base64: decodeFloat32Base64,
    mlpForward: mlpForward,
    evalHgbRaw: evalHgbRaw,
    evalLinearRaw: evalLinearRaw,
    getRadarX: getRadarX,
    getRadarXV4: getRadarXV4,
    getRadarRowIndex: getRadarRowIndex,
    extractRadarRowRaw: extractRadarRowRaw,
    extractRadarRowV4: extractRadarRowV4,
    scaleRadarVector: scaleRadarVector,
    assignBand: assignBand,
    conformalCall: conformalCall,
    predictRadarScaled: predictRadarScaled,
    predictRadarRow: predictRadarRow,
    predictChampionFromV4: predictChampionFromV4,
    predictCountFromV4: predictCountFromV4,
    predictChampionRow: predictChampionRow,
    predictRadarAirportYear: predictRadarAirportYear,
    radarOcclusion: radarOcclusion,
    predictRadarWhatIf: predictRadarWhatIf,
    predictImpactRaw: predictImpactRaw,
    predictImpact: predictImpact,
    runParityCheck: runParityCheck,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.StrikeAI = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
