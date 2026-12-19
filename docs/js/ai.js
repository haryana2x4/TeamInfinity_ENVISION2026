/* ==========================================================================
   StrikeSense PS08 — Pure-JS Neural Network Inference Engine (docs/js/ai.js)
   Mirrors ai/train_radar.py & ai/train_impact.py byte-for-byte.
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

  var _xCache = null;
  var _rowIndexMap = null;

  function getRadarX(bundle) {
    if (!_xCache || _xCache._src !== bundle.radar.rows.x_b64) {
      _xCache = decodeFloat32Base64(bundle.radar.rows.x_b64);
      _xCache._src = bundle.radar.rows.x_b64;
    }
    return _xCache;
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

  function predictRadarAirportYear(bundle, airportIdx, year) {
    var rowIdx = getRadarRowIndex(bundle, airportIdx, year);
    if (rowIdx < 0) return null;
    var res = predictRadarRow(bundle, rowIdx);
    var r = bundle.radar.rows;
    res.airportIdx = airportIdx;
    res.year = year;
    res.split = r.split[rowIdx];
    res.label = r.label[rowIdx];
    res.n_rep = r.n_rep[rowIdx];
    res.n_dmg = r.n_dmg[rowIdx];
    return res;
  }

  // Occlusion by disjoint feature families (set family scaled inputs to 0 = TRAIN mean)
  function radarOcclusion(bundle, xScaled, baseProb) {
    var fams = bundle.radar.occlusion_families;
    var keys = Object.keys(fams);
    var out = [];
    for (var i = 0; i < keys.length; i++) {
      var fam = keys[i];
      var idxs = fams[fam];
      var xMod = new Float64Array(xScaled);
      for (var j = 0; j < idxs.length; j++) xMod[idxs[j]] = 0.0;
      var modRes = predictRadarScaled(xMod, bundle);
      out.push({
        family: fam,
        indices: idxs,
        delta: baseProb - modRes.pCal,
        pWithout: modRes.pCal,
      });
    }
    out.sort(function (a, b) { return Math.abs(b.delta) - Math.abs(a.delta); });
    return out;
  }

  // Approximate What-If: adjust n_l1 (idx 0), d_l1 (idx 3), recompute dshare_l1 (idx 9)
  function predictRadarWhatIf(bundle, xLogBase, nL1, dL1) {
    var nClean = Math.max(0, Number(nL1) || 0);
    var dClean = Math.min(nClean, Math.max(0, Number(dL1) || 0));
    var xMod = new Float64Array(xLogBase);
    xMod[0] = Math.log1p(nClean);
    xMod[3] = Math.log1p(dClean);
    xMod[9] = nClean > 0 ? dClean / nClean : 0.0;
    var xSc = scaleRadarVector(xMod, bundle.radar.scaler);
    return predictRadarScaled(xSc, bundle);
  }

  // ImpactNet forward pass given (keptIdx, airportTe, apLogn)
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

  // Gate G6 Parity verification across all 400 Python vectors
  function runParityCheck(bundle) {
    var par = bundle.parity;
    var tol = par.tolerance || 1e-4;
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
    return {
      pass: (rMaxDiff <= tol) && (iMaxDiff <= tol),
      tolerance: tol,
      radarCount: par.radar.length,
      radarMaxDiff: rMaxDiff,
      radarMaxSpreadDiff: rMaxSpreadDiff,
      impactCount: par.impact.length,
      impactMaxDiff: iMaxDiff,
      impactMaxSpreadDiff: iMaxSpreadDiff,
    };
  }

  var api = {
    sigmoid: sigmoid,
    logit: logit,
    applyPlatt: applyPlatt,
    decodeFloat32Base64: decodeFloat32Base64,
    mlpForward: mlpForward,
    getRadarX: getRadarX,
    getRadarRowIndex: getRadarRowIndex,
    extractRadarRowRaw: extractRadarRowRaw,
    scaleRadarVector: scaleRadarVector,
    assignBand: assignBand,
    conformalCall: conformalCall,
    predictRadarScaled: predictRadarScaled,
    predictRadarRow: predictRadarRow,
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
