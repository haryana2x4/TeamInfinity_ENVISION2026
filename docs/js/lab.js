/* ==========================================================================
   StrikeSense PS08 (v4 CRUSH Edition) — MODEL ARENA & LIVE NEURAL LAB
   Addresses:
   - AI-1: 7-contender Model Arena (CV-OOF, VALID, single-shot TEST), Pre-registered
     Champion Rule printed BEFORE results, honest verdict badge (G16/G17)
   - AI-2: 3-slice switcher (All / Non-Trivial [0.15, 0.85] / Small < median) +
     Calibration Curves SVG + Top-k Airport Inspection Lift Curve SVG
   - AI-3: Expected Damaging Strike Count (CountNet Poisson) leaderboard & 90% coverage
   - UI-3: Full-screen Live Training Lab with REAL drawn neural network (layers,
     weight thickness & sign color, live activations for selected airport-year),
     live TRAIN + VALID dual loss curve, live VALID calibration mini-plot,
     and one-click "Train 3 & Average"!
   ========================================================================== */
(function (root) {
  "use strict";

  var running = false;
  var cancelFlag = false;
  var lastRun = null;
  var activeSlice = "all"; // all | nontrivial | small
  var probeRowIdx = -1;

  /* UI-RANDOM-ONLY seeded PRNG (Mulberry32) */
  function makeRng(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function prepareDataset(bundle) {
    var AI = root.StrikeAI;
    var r = bundle.radar.rows;
    var nf = r.n_feats;
    var sc = bundle.radar.scaler;
    var trX = [], trY = [], vaX = [], vaY = [], teX = [], teY = [];
    for (var i = 0; i < r.n_rows; i++) {
      var sp = r.split[i];
      if (sp === 3) continue;
      var xLog = AI.extractRadarRowRaw(bundle, i);
      var xSc = AI.scaleRadarVector(xLog, sc);
      if (sp === 0) { trX.push(xSc); trY.push(r.label[i]); }
      else if (sp === 1) { vaX.push(xSc); vaY.push(r.label[i]); }
      else if (sp === 2) { teX.push(xSc); teY.push(r.label[i]); }
    }
    return { trX: trX, trY: trY, vaX: vaX, vaY: vaY, teX: teX, teY: teY, nf: nf };
  }

  function createNet(seed) {
    var rng = makeRng(seed);
    function initMat(rows, cols) {
      var scale = Math.sqrt(2.0 / rows);
      var arr = new Float64Array(rows * cols);
      for (var i = 0; i < arr.length; i++) arr[i] = (rng() * 2 - 1) * scale;
      return arr;
    }
    return {
      W1: initMat(20, 32), b1: new Float64Array(32),
      W2: initMat(32, 16), b2: new Float64Array(16),
      W3: initMat(16, 1),  b3: new Float64Array(1),
      m: { W1: new Float64Array(640), b1: new Float64Array(32), W2: new Float64Array(512), b2: new Float64Array(16), W3: new Float64Array(16), b3: new Float64Array(1) },
      v: { W1: new Float64Array(640), b1: new Float64Array(32), W2: new Float64Array(512), b2: new Float64Array(16), W3: new Float64Array(16), b3: new Float64Array(1) },
      t: 0,
    };
  }

  function forwardSingleWithActs(net, x) {
    var h1 = new Float64Array(32);
    var h2 = new Float64Array(16);
    for (var j = 0; j < 32; j++) {
      var s = net.b1[j];
      for (var i = 0; i < 20; i++) s += x[i] * net.W1[i * 32 + j];
      h1[j] = s > 0 ? s : 0;
    }
    for (var k = 0; k < 16; k++) {
      var s2 = net.b2[k];
      for (var j2 = 0; j2 < 32; j2++) s2 += h1[j2] * net.W2[j2 * 16 + k];
      h2[k] = s2 > 0 ? s2 : 0;
    }
    var z = net.b3[0];
    for (var k2 = 0; k2 < 16; k2++) z += h2[k2] * net.W3[k2];
    var p = 1.0 / (1.0 + Math.exp(-Math.max(-35, Math.min(35, z))));
    return { x: x, h1: h1, h2: h2, p: p };
  }

  function forwardBatchPredictAndLoss(net, XList, YList) {
    var n = XList.length;
    var probs = new Float64Array(n);
    var h1 = new Float64Array(32);
    var h2 = new Float64Array(16);
    var lossSum = 0;
    for (var idx = 0; idx < n; idx++) {
      var x = XList[idx];
      for (var j = 0; j < 32; j++) {
        var s = net.b1[j];
        for (var i = 0; i < 20; i++) s += x[i] * net.W1[i * 32 + j];
        h1[j] = s > 0 ? s : 0;
      }
      for (var k = 0; k < 16; k++) {
        var s2 = net.b2[k];
        for (var j2 = 0; j2 < 32; j2++) s2 += h1[j2] * net.W2[j2 * 16 + k];
        h2[k] = s2 > 0 ? s2 : 0;
      }
      var z = net.b3[0];
      for (var k2 = 0; k2 < 16; k2++) z += h2[k2] * net.W3[k2];
      var p = 1.0 / (1.0 + Math.exp(-Math.max(-35, Math.min(35, z))));
      probs[idx] = p;
      if (YList) {
        var pc = Math.max(1e-7, Math.min(1 - 1e-7, p));
        var y = YList[idx];
        lossSum -= (y * Math.log(pc) + (1 - y) * Math.log(1 - pc));
      }
    }
    return { probs: probs, loss: YList && n ? lossSum / n : 0 };
  }

  function adamStep(param, grad, m, v, t, lr, l2, isWeight) {
    var b1 = 0.9, b2 = 0.999, eps = 1e-8;
    var bc1 = 1 - Math.pow(b1, t);
    var bc2 = 1 - Math.pow(b2, t);
    for (var i = 0; i < param.length; i++) {
      var g = grad[i] + (isWeight ? l2 * param[i] : 0);
      m[i] = b1 * m[i] + (1 - b1) * g;
      v[i] = b2 * v[i] + (1 - b2) * g * g;
      param[i] -= lr * (m[i] / bc1) / (Math.sqrt(v[i] / bc2) + eps);
    }
  }

  function trainOneEpoch(net, trX, trY, order, rng, lr, l2, batchSize) {
    for (var s = order.length - 1; s > 0; s--) {
      var r = Math.floor(rng() * (s + 1));
      var tmp = order[s]; order[s] = order[r]; order[r] = tmp;
    }
    var gW1 = new Float64Array(640), gb1 = new Float64Array(32);
    var gW2 = new Float64Array(512), gb2 = new Float64Array(16);
    var gW3 = new Float64Array(16),  gb3 = new Float64Array(1);
    var h1 = new Float64Array(32), h2 = new Float64Array(16);
    var dh1 = new Float64Array(32), dh2 = new Float64Array(16);
    var totalLoss = 0;

    for (var start = 0; start < order.length; start += batchSize) {
      var end = Math.min(order.length, start + batchSize);
      var bs = end - start;
      gW1.fill(0); gb1.fill(0); gW2.fill(0); gb2.fill(0); gW3.fill(0); gb3.fill(0);

      for (var bi = start; bi < end; bi++) {
        var idx = order[bi];
        var x = trX[idx], y = trY[idx];
        for (var j = 0; j < 32; j++) {
          var s1 = net.b1[j];
          for (var i = 0; i < 20; i++) s1 += x[i] * net.W1[i * 32 + j];
          h1[j] = s1 > 0 ? s1 : 0;
        }
        for (var k = 0; k < 16; k++) {
          var s2 = net.b2[k];
          for (var j2 = 0; j2 < 32; j2++) s2 += h1[j2] * net.W2[j2 * 16 + k];
          h2[k] = s2 > 0 ? s2 : 0;
        }
        var z = net.b3[0];
        for (var k2 = 0; k2 < 16; k2++) z += h2[k2] * net.W3[k2];
        var p = 1.0 / (1.0 + Math.exp(-Math.max(-35, Math.min(35, z))));
        var pc = Math.max(1e-7, Math.min(1 - 1e-7, p));
        totalLoss -= (y * Math.log(pc) + (1 - y) * Math.log(1 - pc));

        var dz = (p - y) / bs;
        gb3[0] += dz;
        for (var k3 = 0; k3 < 16; k3++) {
          gW3[k3] += dz * h2[k3];
          dh2[k3] = h2[k3] > 0 ? dz * net.W3[k3] : 0;
        }
        for (var k4 = 0; k4 < 16; k4++) {
          if (dh2[k4] === 0) continue;
          gb2[k4] += dh2[k4];
          for (var j3 = 0; j3 < 32; j3++) gW2[j3 * 16 + k4] += h1[j3] * dh2[k4];
        }
        for (var j4 = 0; j4 < 32; j4++) {
          if (h1[j4] <= 0) { dh1[j4] = 0; continue; }
          var acc = 0;
          for (var k5 = 0; k5 < 16; k5++) acc += dh2[k5] * net.W2[j4 * 16 + k5];
          dh1[j4] = acc;
          gb1[j4] += acc;
          for (var i2 = 0; i2 < 20; i2++) gW1[i2 * 32 + j4] += x[i2] * acc;
        }
      }
      net.t += 1;
      adamStep(net.W1, gW1, net.m.W1, net.v.W1, net.t, lr, l2, true);
      adamStep(net.b1, gb1, net.m.b1, net.v.b1, net.t, lr, l2, false);
      adamStep(net.W2, gW2, net.m.W2, net.v.W2, net.t, lr, l2, true);
      adamStep(net.b2, gb2, net.m.b2, net.v.b2, net.t, lr, l2, false);
      adamStep(net.W3, gW3, net.m.W3, net.v.W3, net.t, lr, l2, true);
      adamStep(net.b3, gb3, net.m.b3, net.v.b3, net.t, lr, l2, false);
    }
    return totalLoss / order.length;
  }

  // ---- UI-3: Real Drawn Neural Network Visualizer (Live Weights & Activations) ----
  function renderNetworkDiagramSVG(net, xVec, featureNames, probeLabel) {
    /* LAYOUT CONSTANT, NOT DATA — 4-plane neural architecture layout */
    var W = 680, H = 310;
    var inIdx = [0, 3, 6, 9, 10, 12, 14, 15, 16, 18]; // 10 key inputs across all 5 families
    var h1Idx = [0, 3, 6, 9, 12, 15, 18, 21, 25, 29]; // 10 sampled hidden-1 units
    var h2Idx = [0, 2, 4, 6, 8, 10, 12, 14];          // 8 sampled hidden-2 units
    var xCols = [108, 282, 456, 610];

    var acts = net && xVec ? forwardSingleWithActs(net, xVec) : null;

    function yPos(k, n) {
      var top = 34, bot = H - 30;
      return n === 1 ? (top + bot) / 2 : top + (k / (n - 1)) * (bot - top);
    }

    var edgesSvg = "";
    if (net) {
      // Input -> H1 edges (top strongest weights to stay ultra-clean and crisp)
      for (var i = 0; i < inIdx.length; i++) {
        var fi = inIdx[i], y1 = yPos(i, inIdx.length);
        for (var j = 0; j < h1Idx.length; j++) {
          var hj = h1Idx[j], y2 = yPos(j, h1Idx.length);
          var w = net.W1[fi * 32 + hj];
          var mag = Math.abs(w);
          if (mag < 0.08) continue;
          var col = w >= 0 ? "var(--chart-bar)" : "var(--chart-danger)";
          var sw = Math.min(2.6, 0.4 + mag * 2.2);
          var op = Math.min(0.75, 0.16 + mag * 0.65);
          edgesSvg += '<line x1="' + xCols[0] + '" y1="' + y1.toFixed(1) + '" x2="' + xCols[1] + '" y2="' + y2.toFixed(1) + '" stroke="' + col + '" stroke-width="' + sw.toFixed(2) + '" stroke-opacity="' + op.toFixed(2) + '"/>';
        }
      }
      // H1 -> H2 edges
      for (var j2 = 0; j2 < h1Idx.length; j2++) {
        var hj2 = h1Idx[j2], y1b = yPos(j2, h1Idx.length);
        for (var k = 0; k < h2Idx.length; k++) {
          var hk = h2Idx[k], y2b = yPos(k, h2Idx.length);
          var w2 = net.W2[hj2 * 16 + hk];
          var mag2 = Math.abs(w2);
          if (mag2 < 0.09) continue;
          var col2 = w2 >= 0 ? "var(--chart-bar)" : "var(--chart-danger)";
          edgesSvg += '<line x1="' + xCols[1] + '" y1="' + y1b.toFixed(1) + '" x2="' + xCols[2] + '" y2="' + y2b.toFixed(1) + '" stroke="' + col2 + '" stroke-width="' + Math.min(2.8, 0.4 + mag2 * 2.4).toFixed(2) + '" stroke-opacity="' + Math.min(0.78, 0.16 + mag2 * 0.65).toFixed(2) + '"/>';
        }
      }
      // H2 -> Output edges
      var yOut = yPos(0, 1);
      for (var k2 = 0; k2 < h2Idx.length; k2++) {
        var hk2 = h2Idx[k2], y1c = yPos(k2, h2Idx.length);
        var w3 = net.W3[hk2];
        var col3 = w3 >= 0 ? "var(--chart-bar)" : "var(--chart-danger)";
        edgesSvg += '<line x1="' + xCols[2] + '" y1="' + y1c.toFixed(1) + '" x2="' + xCols[3] + '" y2="' + yOut.toFixed(1) + '" stroke="' + col3 + '" stroke-width="' + Math.min(3.6, 0.6 + Math.abs(w3) * 2.5).toFixed(2) + '" stroke-opacity="' + Math.min(0.92, 0.25 + Math.abs(w3) * 0.6).toFixed(2) + '"/>';
      }
    }

    var nodesSvg = "";
    for (var ni = 0; ni < inIdx.length; ni++) {
      var fIdx = inIdx[ni], ny = yPos(ni, inIdx.length);
      var val = acts ? acts.x[fIdx] : 0;
      var fill = val > 0.2 ? "var(--chart-bar)" : (val < -0.2 ? "var(--chart-danger)" : "var(--band-unk)");
      var glowOp = Math.min(0.95, 0.35 + Math.min(1, Math.abs(val) / 2.5) * 0.6);
      nodesSvg += '<text x="' + (xCols[0] - 12) + '" y="' + (ny + 3.5).toFixed(1) + '" text-anchor="end" fill="var(--chart-axis)" font-size="10" font-family="ui-monospace,monospace">' + featureNames[fIdx] + "</text>";
      nodesSvg += '<circle cx="' + xCols[0] + '" cy="' + ny.toFixed(1) + '" r="6" fill="' + fill + '" fill-opacity="' + glowOp.toFixed(2) + '" stroke="var(--chart-label)" stroke-width="1"/>';
    }
    for (var n1 = 0; n1 < h1Idx.length; n1++) {
      var a1 = acts ? Math.min(1, acts.h1[h1Idx[n1]] / 2.0) : 0.2;
      var ny1 = yPos(n1, h1Idx.length);
      nodesSvg += '<circle cx="' + xCols[1] + '" cy="' + ny1.toFixed(1) + '" r="' + (5.5 + a1 * 3).toFixed(1) + '" fill="' + (a1 > 0.05 ? "var(--chart-bar)" : "var(--bg-panel-soft)") + '" fill-opacity="' + (0.32 + a1 * 0.68).toFixed(2) + '" stroke="var(--chart-bar)" stroke-width="1.2"/>';
    }
    for (var n2 = 0; n2 < h2Idx.length; n2++) {
      var a2 = acts ? Math.min(1, acts.h2[h2Idx[n2]] / 2.0) : 0.2;
      var ny2 = yPos(n2, h2Idx.length);
      nodesSvg += '<circle cx="' + xCols[2] + '" cy="' + ny2.toFixed(1) + '" r="' + (6 + a2 * 3.5).toFixed(1) + '" fill="' + (a2 > 0.05 ? "var(--chart-line)" : "var(--bg-panel-soft)") + '" fill-opacity="' + (0.32 + a2 * 0.68).toFixed(2) + '" stroke="var(--chart-line)" stroke-width="1.2"/>';
    }
    var pOut = acts ? acts.p : 0.5;
    var outY = yPos(0, 1);
    var outCol = pOut >= 0.67 ? "var(--band-high)" : (pOut >= 0.33 ? "var(--band-mod)" : "var(--band-low)");
    nodesSvg += '<circle cx="' + xCols[3] + '" cy="' + outY.toFixed(1) + '" r="22" fill="' + outCol + '" fill-opacity="0.20" stroke="' + outCol + '" stroke-width="2.2"/>';
    nodesSvg += '<text x="' + xCols[3] + '" y="' + (outY + 4).toFixed(1) + '" text-anchor="middle" fill="var(--chart-label)" font-size="12" font-weight="700">' + (pOut * 100).toFixed(0) + "%</text>";

    var hdrs =
      '<text x="' + xCols[0] + '" y="16" text-anchor="middle" fill="var(--chart-axis)" font-size="10.5" font-weight="700">INPUT (20)</text>' +
      '<text x="' + xCols[1] + '" y="16" text-anchor="middle" fill="var(--chart-axis)" font-size="10.5" font-weight="700">HIDDEN 1 (32 ReLU)</text>' +
      '<text x="' + xCols[2] + '" y="16" text-anchor="middle" fill="var(--chart-axis)" font-size="10.5" font-weight="700">HIDDEN 2 (16 ReLU)</text>' +
      '<text x="' + xCols[3] + '" y="16" text-anchor="middle" fill="var(--chart-axis)" font-size="10.5" font-weight="700">OUTPUT (p)</text>' +
      '<text x="14" y="' + (H - 8) + '" fill="var(--chart-axis)" font-size="10">Showing 10 of 20 inputs · Accent = +weight · Rust = -weight · Probe: ' + probeLabel + "</text>";

    return '<svg class="chart-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Live neural network weight and activation diagram">' +
      '<rect x="0" y="0" width="' + W + '" height="' + H + '" rx="8" fill="var(--chart-well)"/>' +
      edgesSvg + nodesSvg + hdrs + "</svg>";
  }

  // ---- Dual TRAIN + VALID Loss Curve SVG ----
  function renderDualLossSVG(trLoss, vaLoss) {
    var W = 520, H = 180, padL = 44, padR = 16, padT = 18, padB = 28;
    var all = (trLoss || []).concat(vaLoss || []);
    if (!all.length) return '<div class="empty-state">Loss curves draw live as Adam updates weights.</div>';
    var minV = Math.min.apply(null, all) * 0.96;
    var maxV = Math.max.apply(null, all) * 1.04;
    if (maxV <= minV) maxV = minV + 0.1;
    var nEp = Math.max(2, (trLoss || []).length);

    function pathOf(arr) {
      return arr.map(function (v, idx) {
        var x = padL + (idx / Math.max(1, nEp - 1)) * (W - padL - padR);
        var y = padT + (1 - (v - minV) / (maxV - minV)) * (H - padT - padB);
        return (idx === 0 ? "M" : "L") + x.toFixed(1) + "," + y.toFixed(1);
      }).join(" ");
    }

    return '<svg class="chart-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="TRAIN and VALID binary cross-entropy loss">' +
      '<rect x="0" y="0" width="' + W + '" height="' + H + '" rx="8" fill="var(--chart-well)"/>' +
      '<line x1="' + padL + '" y1="' + (H - padB) + '" x2="' + (W - padR) + '" y2="' + (H - padB) + '" stroke="var(--chart-grid)"/>' +
      '<path d="' + pathOf(trLoss) + '" fill="none" stroke="var(--chart-bar)" stroke-width="2.2"/>' +
      (vaLoss && vaLoss.length ? '<path d="' + pathOf(vaLoss) + '" fill="none" stroke="var(--chart-line)" stroke-width="2.2" stroke-dasharray="5 3"/>' : "") +
      '<text x="' + (padL + 6) + '" y="14" fill="var(--chart-bar)" font-size="10.5" font-weight="700">\u2014 TRAIN BCE (' + trLoss[trLoss.length - 1].toFixed(3) + ")</text>" +
      (vaLoss && vaLoss.length ? '<text x="' + (padL + 150) + '" y="14" fill="var(--chart-line)" font-size="10.5" font-weight="700">-- VALID BCE (' + vaLoss[vaLoss.length - 1].toFixed(3) + ")</text>" : "") +
      '<text x="' + (W - padR) + '" y="' + (H - 8) + '" text-anchor="end" fill="var(--chart-axis)" font-size="10">Epoch ' + trLoss.length + "</text>" +
      '<text x="' + (padL - 5) + '" y="' + (padT + 8) + '" text-anchor="end" fill="var(--chart-axis)" font-size="9.5">' + maxV.toFixed(2) + "</text>" +
      '<text x="' + (padL - 5) + '" y="' + (H - padB) + '" text-anchor="end" fill="var(--chart-axis)" font-size="9.5">' + minV.toFixed(2) + "</text>" +
      "</svg>";
  }

  // ---- Calibration Mini-Plot SVG ----
  function renderCalibrationSVG(seriesList, title) {
    var W = 420, H = 200, padL = 42, padR = 16, padT = 18, padB = 30;
    var pw = W - padL - padR, ph = H - padT - padB;
    var out = '<svg class="chart-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + title + '">' +
      '<rect x="0" y="0" width="' + W + '" height="' + H + '" rx="8" fill="var(--chart-well)"/>' +
      '<line x1="' + padL + '" y1="' + (H - padB) + '" x2="' + (W - padR) + '" y2="' + padT + '" stroke="var(--chart-grid)" stroke-dasharray="4 4"/>';

    for (var s = 0; s < seriesList.length; s++) {
      var ser = seriesList[s];
      var pts = ser.points || [];
      if (!pts.length) continue;
      var d = pts.map(function (pt, idx) {
        var x = padL + pt.mean_p * pw;
        var y = padT + (1 - pt.obs_rate) * ph;
        return (idx === 0 ? "M" : "L") + x.toFixed(1) + "," + y.toFixed(1);
      }).join(" ");
      out += '<path d="' + d + '" fill="none" stroke="' + ser.color + '" stroke-width="2.1"/>';
      for (var p = 0; p < pts.length; p++) {
        var cx = padL + pts[p].mean_p * pw;
        var cy = padT + (1 - pts[p].obs_rate) * ph;
        out += '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="3.2" fill="' + ser.color + '"/>';
      }
      out += '<text x="' + (padL + 6 + s * 112) + '" y="13" fill="' + ser.color + '" font-size="10" font-weight="700">\u25CF ' + ser.label + "</text>";
    }

    out += '<text x="' + (padL + pw / 2) + '" y="' + (H - 6) + '" text-anchor="middle" fill="var(--chart-axis)" font-size="10">Mean Predicted Probability</text>';
    out += '<text x="10" y="' + (padT + ph / 2) + '" transform="rotate(-90 10 ' + (padT + ph / 2) + ')" text-anchor="middle" fill="var(--chart-axis)" font-size="10">Observed</text>';
    out += "</svg>";
    return out;
  }

  function computeReliabilityJS(yArr, pArr) {
    var pts = [];
    for (var b = 0; b < 8; b++) {
      var lo = b / 8, hi = (b + 1) / 8;
      var n = 0, sp = 0, sy = 0;
      for (var i = 0; i < yArr.length; i++) {
        var pv = pArr[i];
        if (pv >= lo && (b < 7 ? pv < hi : pv <= hi)) { n++; sp += pv; sy += yArr[i]; }
      }
      if (n >= 4) pts.push({ mean_p: sp / n, obs_rate: sy / n, n: n });
    }
    return pts;
  }

  // ---- AI-2 Top-k Inspection Lift Curve SVG ----
  function renderLiftCurveSVG(liftRows) {
    var W = 420, H = 200, padL = 46, padR = 16, padT = 22, padB = 30;
    var pw = W - padL - padR, ph = H - padT - padB;
    if (!liftRows || !liftRows.length) return "";
    var maxK = liftRows[liftRows.length - 1].k_per_year;
    var maxY = liftRows[0].total_damaging_ap_yrs || 300;

    function lineOf(getter) {
      return liftRows.map(function (r, idx) {
        var x = padL + (r.k_per_year / maxK) * pw;
        var y = padT + (1 - getter(r) / maxY) * ph;
        return (idx === 0 ? "M" : "L") + x.toFixed(1) + "," + y.toFixed(1);
      }).join(" ");
    }

    var pts = "";
    for (var i = 0; i < liftRows.length; i++) {
      var r = liftRows[i];
      var x = padL + (r.k_per_year / maxK) * pw;
      var y = padT + (1 - r.champ_caught / maxY) * ph;
      pts += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="3.4" fill="var(--chart-bar)"><title>Top ' + r.k_per_year + "/yr: Champion " + r.champ_caught + " vs B0 " + r.b0_caught + "</title></circle>";
    }

    return '<svg class="chart-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Top-k Airport Inspection Capture Curve">' +
      '<rect x="0" y="0" width="' + W + '" height="' + H + '" rx="8" fill="var(--chart-well)"/>' +
      '<path d="' + lineOf(function (r) { return r.random_expected; }) + '" fill="none" stroke="var(--chart-grid)" stroke-dasharray="4 4"/>' +
      '<path d="' + lineOf(function (r) { return r.b0_caught; }) + '" fill="none" stroke="var(--chart-line)" stroke-width="2" stroke-dasharray="5 3"/>' +
      '<path d="' + lineOf(function (r) { return r.champ_caught; }) + '" fill="none" stroke="var(--chart-bar)" stroke-width="2.5"/>' +
      pts +
      '<text x="' + (padL + 4) + '" y="14" fill="var(--chart-bar)" font-size="10" font-weight="700">\u2014 Champion</text>' +
      '<text x="' + (padL + 90) + '" y="14" fill="var(--chart-line)" font-size="10" font-weight="700">-- B0 Prior</text>' +
      '<text x="' + (padL + 170) + '" y="14" fill="var(--chart-axis)" font-size="10">-- Random</text>' +
      '<text x="' + (padL + pw / 2) + '" y="' + (H - 6) + '" text-anchor="middle" fill="var(--chart-axis)" font-size="10">Top k Airfields Inspected per Year (TEST 2024\u20132025)</text>' +
      '<text x="11" y="' + (padT + ph / 2) + '" transform="rotate(-90 11 ' + (padT + ph / 2) + ')" text-anchor="middle" fill="var(--chart-axis)" font-size="10">Caught</text>' +
      "</svg>";
  }

  function startLiveTraining(container, bundle, nNets, baseSeed, probeX, probeLabel) {
    if (running) return;
    running = true;
    cancelFlag = false;

    var ds = prepareDataset(bundle);
    var epochs = 40;
    var lr = 0.003, l2 = 1e-3, batchSize = 64;
    var order = new Int32Array(ds.trX.length);
    for (var i = 0; i < order.length; i++) order[i] = i;

    var trainedNets = [];
    var netIdx = 0, ep = 0;
    var curNet = createNet(baseSeed);
    var curRng = makeRng(baseSeed + 777);
    var trHist = [], vaHist = [];
    var tStart = performance.now();

    function stepFrame() {
      if (cancelFlag) { running = false; return; }
      var frameStart = performance.now();
      while (performance.now() - frameStart < 14 && netIdx < nNets) {
        var trLoss = trainOneEpoch(curNet, ds.trX, ds.trY, order, curRng, lr, l2, batchSize);
        var vaEval = forwardBatchPredictAndLoss(curNet, ds.vaX, ds.vaY);
        trHist.push(trLoss);
        vaHist.push(vaEval.loss);
        ep++;
        if (ep >= epochs) {
          trainedNets.push(curNet);
          netIdx++;
          if (netIdx < nNets) {
            curNet = createNet(baseSeed + netIdx * 13);
            curRng = makeRng(baseSeed + netIdx * 13 + 777);
            trHist = [];
            vaHist = [];
            ep = 0;
          }
        }
      }

      var elapsedSec = (performance.now() - tStart) / 1000;
      if (root.StrikeMurmuration) {
        root.StrikeMurmuration.setLabState({ training: netIdx < nNets, epoch: ep, loss: trHist.length ? trHist[trHist.length - 1] : 0.5 });
      }

      if (netIdx < nNets) {
        var vaLive = forwardBatchPredictAndLoss(curNet, ds.vaX, ds.vaY);
        updateLabLiveUI(container, bundle, {
          status: "Training network " + (netIdx + 1) + "/" + nNets + " · Epoch " + ep + "/" + epochs + " (" + elapsedSec.toFixed(1) + "s)",
          trLoss: trHist,
          vaLoss: vaHist,
          liveNet: curNet,
          vaCalPts: computeReliabilityJS(ds.vaY, vaLive.probs),
          done: false,
          nNets: nNets,
        }, probeX, probeLabel);
        requestAnimationFrame(stepFrame);
      } else {
        var vaAvg = new Float64Array(ds.vaX.length);
        var teAvg = new Float64Array(ds.teX.length);
        for (var k = 0; k < trainedNets.length; k++) {
          var pv = forwardBatchPredictAndLoss(trainedNets[k], ds.vaX, null).probs;
          var pt = forwardBatchPredictAndLoss(trainedNets[k], ds.teX, null).probs;
          for (var a = 0; a < vaAvg.length; a++) vaAvg[a] += pv[a] / trainedNets.length;
          for (var b = 0; b < teAvg.length; b++) teAvg[b] += pt[b] / trainedNets.length;
        }
        var vaM = root.StrikeStats.computeMetricsJS(ds.vaY, vaAvg);
        var teM = root.StrikeStats.computeMetricsJS(ds.teY, teAvg);
        lastRun = {
          status: "Trained " + nNets + " live browser MLP" + (nNets > 1 ? "s (averaged)" : "") + " in " + elapsedSec.toFixed(2) + "s (40 epochs, Adam lr=0.003)",
          trLoss: trHist,
          vaLoss: vaHist,
          liveNet: trainedNets[trainedNets.length - 1],
          vaCalPts: computeReliabilityJS(ds.vaY, vaAvg),
          done: true,
          nNets: nNets,
          seed: baseSeed,
          elapsedSec: elapsedSec,
          valid: vaM,
          test: teM,
        };
        running = false;
        updateLabLiveUI(container, bundle, lastRun, probeX, probeLabel);
      }
    }
    requestAnimationFrame(stepFrame);
  }

  function updateLabLiveUI(container, bundle, runState, probeX, probeLabel) {
    var R = root.StrikeReceipts;
    var statusEl = container.querySelector("#lab-status");
    var netEl = container.querySelector("#lab-net-viz");
    var curveEl = container.querySelector("#lab-curve-box");
    var calEl = container.querySelector("#lab-cal-box");
    var resEl = container.querySelector("#lab-results-box");

    if (statusEl) statusEl.textContent = runState.status;
    if (netEl && runState.liveNet) {
      netEl.innerHTML = renderNetworkDiagramSVG(runState.liveNet, probeX, bundle.radar.features, probeLabel);
    }
    if (curveEl) curveEl.innerHTML = renderDualLossSVG(runState.trLoss, runState.vaLoss);
    if (calEl && runState.vaCalPts) {
      calEl.innerHTML = renderCalibrationSVG([{ label: "Live MLP (VALID)", color: "var(--chart-bar)", points: runState.vaCalPts }], "Live VALID calibration mini-plot");
    }
    if (resEl && runState.done) {
      var ar = bundle.arena;
      var shipTe = ar ? ar.before_after.new_test_all : bundle.metrics.radar.test;
      var shipVa = ar ? ar.before_after.new_valid : bundle.metrics.radar.valid;
      var shipName = ar ? ("Shipped v4 Champion (" + ar.champion_key + ")") : "Shipped RadarNet";
      resEl.innerHTML =
        '<div class="table-wrap"><table class="data-table">' +
        '<thead><tr><th>Model</th><th class="num">VALID PR</th><th class="num">VALID ROC</th><th class="num">TEST PR</th><th class="num">TEST ROC</th></tr></thead>' +
        "<tbody>" +
        '<tr class="selected-row"><td><strong>Live Browser MLP (' + runState.nNets + " net" + (runState.nNets > 1 ? "s" : "") + ", seed " + runState.seed + ')</strong></td>' +
        '<td class="num">' + R.num(runState.valid.prAuc.toFixed(4), "lab.live", "496 VALID rows") + "</td>" +
        '<td class="num">' + R.num(runState.valid.rocAuc.toFixed(4), "lab.live", "496 VALID rows") + "</td>" +
        '<td class="num">' + R.num(runState.test.prAuc.toFixed(4), "lab.live", "496 TEST rows") + "</td>" +
        '<td class="num">' + R.num(runState.test.rocAuc.toFixed(4), "lab.live", "496 TEST rows") + "</td></tr>" +
        "<tr><td>" + R.escHtml(shipName) + "</td>" +
        '<td class="num">' + R.num(shipVa.pr_auc.toFixed(4), "arena.leaderboard") + "</td>" +
        '<td class="num">' + R.num(shipVa.roc_auc.toFixed(4), "arena.leaderboard") + "</td>" +
        '<td class="num">' + R.num(shipTe.pr_auc.toFixed(4), "arena.leaderboard") + "</td>" +
        '<td class="num">' + R.num(shipTe.roc_auc.toFixed(4), "arena.leaderboard") + "</td></tr>" +
        "</tbody></table></div>";
    }
  }

  function renderLab(container, bundle, st, rerender) {
    var R = root.StrikeReceipts;
    var C = root.StrikeCharts;
    var AI = root.StrikeAI;
    var esc = R.escHtml;
    var ar = bundle.arena;
    var seedCounter = lastRun ? (lastRun.seed + 7) : 42;

    // Pick default 2025 TEST probe row (KDEN 2025 or first eligible)
    var probeRows = [];
    var rRows = bundle.radar.rows;
    for (var ri = 0; ri < rRows.n_rows; ri++) {
      if (rRows.year[ri] === 2025) {
        var apInfo = bundle.dict.airports[rRows.a[ri]];
        probeRows.push({ rowIdx: ri, label: apInfo.id + " 2025 (" + apInfo.state + ")", id: apInfo.id });
      }
    }
    if (probeRowIdx < 0 && probeRows.length) {
      var kden = probeRows.filter(function (p) { return p.id === "KDEN"; })[0];
      probeRowIdx = kden ? kden.rowIdx : probeRows[0].rowIdx;
    }
    var curProbe = probeRows.filter(function (p) { return p.rowIdx === probeRowIdx; })[0] || probeRows[0];
    var probeX = AI.scaleRadarVector(AI.extractRadarRowRaw(bundle, curProbe.rowIdx), bundle.radar.scaler);

    // Seed initial static net preview so Lab is NEVER a black box even before clicking Train!
    if (!lastRun) {
      var initNet = createNet(42);
      // Copy shipped v3 net[0] weights into preview? Wait: v3 net[0] is (64,32), lab is (32,16) — show untrained initial net + prompt to Train!
      lastRun = {
        status: "Initialized 20-32-16-1 weights. Select Train to watch backpropagation learn live.",
        trLoss: [],
        vaLoss: [],
        liveNet: initNet,
        vaCalPts: [],
        done: false,
        nNets: 1,
        seed: 42,
      };
    }

    root.StrikeSky.setSkyState({
      formation: "lab",
      prob: 0.40,
      band: "MODERATE",
      haze: 0.22,
      training: running,
      epoch: lastRun.trLoss.length,
      loss: lastRun.trLoss.length ? lastRun.trLoss[lastRun.trLoss.length - 1] : 0.65,
      hazeLegendHtml:
        "Fog of the Unknown (S2): Model Arena scores 7 contenders strictly on CV-OOF &amp; VALID before freezing TEST once; Lab trains live on " +
        R.num(C.fmtInt(bundle.meta.splits.radar.train[2]), "lab.live") + " real TRAIN rows.",
    });
    root.StrikeMascot.updateMascot(
      "MODERATE",
      "Inspect the 7-model Arena above, then select Train 3 &amp; Average to watch live weights update."
    );

    // ---- Build Model Arena HTML (AI-1, AI-2, AI-3, G16, G17) ----
    var arenaHtml = "";
    if (ar) {
      var ba = ar.before_after;
      var cm = ar.count_model.metrics;
      var champRow = ar.leaderboard.filter(function (r) { return r.is_champion; })[0] || ar.leaderboard[0];
      var b0Row = ar.leaderboard.filter(function (r) { return r.key === "B0_prior"; })[0] || ar.leaderboard[0];
      var hgbRow = ar.leaderboard.filter(function (r) { return r.key === "HGB_v4"; })[0] || ar.leaderboard[0];
      var sliceTitles = {
        all: "All Eligible (" + ar.leaderboard[0].test.all.n + " held-out)",
        nontrivial: "Non-Trivial (" + ar.leaderboard[0].test.nontrivial.n + " held-out)",
        small: "Small Airfields (<" + Math.round(ar.slice_meta.small_cutoff_reports) + " reports, " + ar.leaderboard[0].test.small.n + ")",
      };

      var checkSvg = ' <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--band-low-fg)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';
      var boardRows = ar.leaderboard.map(function (row) {
        var cvM = row.cv_oof[activeSlice];
        var vaM = row.valid[activeSlice];
        var teM = row.test[activeSlice];
        var dB0 = row.vs_b0_test[activeSlice];
        var dB2 = row.vs_b2_20_test[activeSlice];
        var b0Tag = row.key === "B0_prior" ? "\u2014" : (R.num((dB0.delta_pr >= 0 ? "+" : "") + dB0.delta_pr.toFixed(4), "arena.leaderboard") + (dB0.clear_pr_gain ? checkSvg : ""));
        var b2Tag = row.key === "B2_logreg_20" ? "\u2014" : (R.num((dB2.delta_pr >= 0 ? "+" : "") + dB2.delta_pr.toFixed(4), "arena.leaderboard") + (dB2.clear_pr_gain ? checkSvg : ""));
        var niceRowLbl = root.StrikeCopy ? root.StrikeCopy.humanModelName(row.key) : row.label;
        return '<tr' + (row.is_champion ? ' class="selected-row"' : "") + ">" +
          "<td><strong>" + esc(niceRowLbl) + "</strong>" + (row.is_champion ? ' <span class="band-badge band-LOW" style="padding:1px 7px;font-size:10px;">CHAMPION</span>' : "") + "</td>" +
          '<td class="num">' + R.num(cvM.pr_auc.toFixed(4), "arena.leaderboard", "Rolling CV 2016\u20132021") + "</td>" +
          '<td class="num">' + R.num(vaM.pr_auc.toFixed(4), "arena.leaderboard", "Validation 2022\u20132023") + "</td>" +
          '<td class="num"><strong>' + R.num(teM.pr_auc.toFixed(4), "arena.leaderboard", "Held-out 2024\u20132025") + "</strong> <span style='color:var(--text-muted);'>[" + R.num(teM.pr_auc_ci[0].toFixed(3), "arena.leaderboard") + ", " + R.num(teM.pr_auc_ci[1].toFixed(3), "arena.leaderboard") + "]</span></td>" +
          '<td class="num">' + R.num(teM.roc_auc.toFixed(4), "arena.leaderboard") + "</td>" +
          '<td class="num">' + R.num(teM.brier.toFixed(4), "arena.leaderboard") + "</td>" +
          '<td class="num">' + b0Tag + "</td>" +
          '<td class="num">' + b2Tag + "</td>" +
          "</tr>";
      }).join("");

      var champNice = root.StrikeCopy ? root.StrikeCopy.humanModelName(ar.champion_key) : ar.champion_key;
      var calSeries = [
        { label: champNice, color: "var(--chart-bar)", points: champRow.test[activeSlice].reliability },
        { label: "Boosted Trees v4", color: "var(--chart-ok)", points: hgbRow.test[activeSlice].reliability },
        { label: "Airport Prior", color: "var(--chart-line)", points: b0Row.test[activeSlice].reliability },
      ];

      arenaHtml =
        '<header class="screen-header"><div><div class="screen-eyebrow">Flight Deck \u00B7 Model Arena &amp; Live Lab</div>' +
        '<h1 class="screen-headline">' + esc(champNice) + " ties neural and tree models at " + R.num(ba.new_test_all.pr_auc.toFixed(4), "arena.leaderboard") + " held-out PR-AUC across 7 contenders.</h1></div>" +
        '<button type="button" class="btn btn-primary" id="lab-jump-train">Jump to Live Training</button></header>' +
        '<div class="card card-enter" style="margin-bottom:16px;">' +
        '<div class="card-head"><div><h2 class="card-title">Model Arena \u2014 7 Contenders &amp; Honest Verdict</h2>' +
        '<div class="card-hint">Selected strictly on rolling CV (2016\u20132021) and validation (2022\u20132023) before evaluating held-out 2024\u20132025 once</div></div>' +
        '<span class="chip chip-info">Verdict: <strong>' + esc(ar.logreg_verdict_short) + "</strong></span></div>" +

        '<div class="lab-kpi-strip">' +
        '<div class="lab-kpi-cell"><div class="kpi-label">Held-Out PR-AUC</div><div class="lab-kpi-val">' + R.num(ba.old_test_all.pr_auc.toFixed(4), "metrics.radar") + " &rarr; " + R.num(ba.new_test_all.pr_auc.toFixed(4), "arena.leaderboard") + '</div><div class="kpi-sub">v3 &rarr; v4 · Brier ' + R.num(ba.old_test_all.brier.toFixed(4), "metrics.radar") + " &rarr; " + R.num(ba.new_test_all.brier.toFixed(4), "arena.leaderboard") + "</div></div>" +
        '<div class="lab-kpi-cell"><div class="kpi-label">Non-Trivial PR-AUC</div><div class="lab-kpi-val">' + R.num(ba.old_test_nontrivial.pr_auc.toFixed(4), "metrics.radar") + " &rarr; " + R.num(ba.new_test_nontrivial.pr_auc.toFixed(4), "arena.leaderboard") + '</div><div class="kpi-sub">vs Airport Prior ' + R.num(b0Row.test.nontrivial.pr_auc.toFixed(4), "arena.leaderboard") + "</div></div>" +
        '<div class="lab-kpi-cell"><div class="kpi-label">Small Airfields</div><div class="lab-kpi-val">' + R.num(ba.old_test_small.pr_auc.toFixed(4), "metrics.radar") + " &rarr; " + R.num(ba.new_test_small.pr_auc.toFixed(4), "arena.leaderboard") + '</div><div class="kpi-sub">PR-AUC · vs Prior ' + R.num(b0Row.test.small.pr_auc.toFixed(4), "arena.leaderboard") + "</div></div>" +
        '<div class="lab-kpi-cell"><div class="kpi-label">CountNet 90% Range</div><div class="lab-kpi-val">' + R.num(C.fmtPct(cm.conformal.test_coverage), "count.metrics") + '</div><div class="kpi-sub">MAE ' + R.num(cm.test.countnet.mae.toFixed(2), "count.metrics") + " \u00B7 width " + R.num(cm.conformal.test_mean_width.toFixed(2), "count.metrics") + "</div></div>" +
        "</div>" +

        '<div class="chip-row" style="margin-bottom:10px;"><span class="filter-label">Slice:</span>' +
        ["all", "nontrivial", "small"].map(function (sk) {
          return '<button type="button" class="tm-pill' + (activeSlice === sk ? " active" : "") + '" data-arena-slice="' + sk + '">' + esc(sliceTitles[sk]) + "</button>";
        }).join("") + "</div>" +

        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Contender</th><th class="num">Rolling CV</th><th class="num">Valid PR</th><th class="num">Held-Out PR [95% CI]</th><th class="num">ROC-AUC</th><th class="num">Brier</th><th class="num">&Delta; vs Prior</th><th class="num">&Delta; vs 20-feat</th></tr></thead><tbody>' + boardRows + "</tbody></table></div>" +
        '<div class="card-foot"><span>' + checkSvg + ' = 95% bootstrap CI beats Airport Prior above zero · Higher PR-AUC / ROC-AUC and lower Brier are better.</span><span><strong>Honest Verdict:</strong> ' + esc(ar.logreg_verdict) + "</span></div>" +

        '<details class="fg-disclosure"><summary><span>Pre-Registered Champion Rule (Locked Before Held-Out Evaluation)</span><span>Read Protocol</span></summary><div class="fg-disclosure-body">' +
        '<ul style="margin:6px 0 0;padding-left:18px;font-size:var(--t-sm);line-height:1.55;max-width:70ch;">' +
        "<li><strong>Validation protocol:</strong> All 7 contenders are scored on 6-fold expanding rolling CV (2016\u20132021) and validation (2022\u20132023) with 1,000 airport-clustered bootstrap repeats.</li>" +
        "<li><strong>Complexity guardrail:</strong> A neural network, boosted-tree model, or ensemble wins over logistic regression only when its paired 95% CI beats the linear baseline cleanly; otherwise we ship the strongest browser-runnable model and report a tie plainly.</li>" +
        "<li><strong>Single-shot test lock:</strong> Held-out 2024\u20132025 is evaluated once after the champion is frozen.</li>" +
        "</ul></div></details>" +

        '<details class="fg-disclosure"><summary><span>Calibration &amp; Top-k Inspection Lift Curves (' + esc(activeSlice.toUpperCase()) + ')</span><span>Expand Charts</span></summary><div class="fg-disclosure-body">' +
        '<div class="lab-grid" style="margin-top:8px;margin-bottom:0;">' +
        '<div><h3 class="card-title" style="margin-bottom:6px;">Held-Out Calibration Curves</h3>' + renderCalibrationSVG(calSeries, "Arena calibration curves") + "</div>" +
        '<div><h3 class="card-title" style="margin-bottom:6px;">Top-k Airfield Inspection Lift</h3>' + renderLiftCurveSVG(ar.lift.test) + "</div>" +
        "</div></div></details></div>";
    }

    // ---- Build Live Interactive Neural Lab HTML (UI-3 — Full Width, No Black Box!) ----
    var probeOpts = probeRows.slice(0, 60).map(function (pr) {
      return '<option value="' + pr.rowIdx + '"' + (pr.rowIdx === curProbe.rowIdx ? " selected" : "") + ">" + esc(pr.label) + "</option>";
    }).join("");

    container.innerHTML =
      arenaHtml +
      '<div class="card card-enter">' +
      '<div class="card-head"><div><h2 class="card-title">Live Neural Lab — Watch Backpropagation &amp; Weights Update in Real Time</h2>' +
      '<div class="card-hint">20 &rarr; 32 (ReLU) &rarr; 16 (ReLU) &rarr; 1 (Sigmoid) · Adam lr=0.003, batch 64, L2 1e-3, 40 epochs · Runs in-browser from file://</div></div>' +
      '<div class="chip-row">' +
      '<select id="lab-probe-sel" class="select" style="width:auto;min-width:170px;" aria-label="Select airport-year to visualize activations">' + probeOpts + "</select>" +
      '<button type="button" class="btn btn-primary" id="lab-train-1">Train 1 Net</button>' +
      '<button type="button" class="btn" id="lab-train-3">Train 3 &amp; Average</button>' +
      "</div></div>" +
      '<div id="lab-status" class="chip chip-info" aria-live="polite" style="margin-bottom:12px;">' + esc(lastRun.status) + "</div>" +

      '<div class="lab-full-grid">' +
      '<div class="lab-pane">' +
      '<h3 class="card-title" style="margin-bottom:6px;">Live Network Architecture, Weights &amp; Activations</h3>' +
      '<div id="lab-net-viz">' + renderNetworkDiagramSVG(lastRun.liveNet, probeX, bundle.radar.features, curProbe.label) + "</div>" +
      '<div id="lab-results-box" style="margin-top:12px;">' +
      (lastRun.done ? "" : '<div class="card-hint">Press <strong>Train 1 Net</strong> or <strong>Train 3 &amp; Average</strong> to compare live JS PR-AUC &amp; ROC-AUC against the shipped Champion.</div>') +
      "</div>" +
      "</div>" +

      '<div class="lab-pane" style="display:flex;flex-direction:column;gap:12px;">' +
      '<div><h3 class="card-title" style="margin-bottom:6px;">Live TRAIN vs VALID Loss</h3><div id="lab-curve-box">' + renderDualLossSVG(lastRun.trLoss, lastRun.vaLoss) + "</div></div>" +
      '<div><h3 class="card-title" style="margin-bottom:6px;">Live VALID Calibration Mini-Plot</h3><div id="lab-cal-box">' +
      (lastRun.vaCalPts && lastRun.vaCalPts.length
        ? renderCalibrationSVG([{ label: "Live MLP (VALID)", color: "var(--chart-bar)", points: lastRun.vaCalPts }], "Live VALID calibration")
        : '<div class="empty-state">Calibration deciles plot here as soon as epoch 1 finishes.</div>') +
      "</div></div>" +
      "</div>" +
      "</div>" +
      "</div>";

    if (lastRun.done) updateLabLiveUI(container, bundle, lastRun, probeX, curProbe.label);

    // Wire Arena slice switcher
    var sBtns = container.querySelectorAll("[data-arena-slice]");
    for (var s = 0; s < sBtns.length; s++) {
      sBtns[s].addEventListener("click", function (ev) {
        activeSlice = ev.currentTarget.getAttribute("data-arena-slice");
        rerender();
      });
    }

    // Wire probe selector
    var pSel = container.querySelector("#lab-probe-sel");
    if (pSel) {
      pSel.addEventListener("change", function () {
        probeRowIdx = parseInt(pSel.value, 10);
        rerender();
      });
    }

    var jumpBtn = container.querySelector("#lab-jump-train");
    if (jumpBtn) jumpBtn.addEventListener("click", function () {
      var target = container.querySelector("#lab-train-1");
      if (target && target.scrollIntoView) target.scrollIntoView({ behavior: "smooth", block: "center" });
    });

    // Wire Train 1 / Train 3
    var b1 = container.querySelector("#lab-train-1");
    var b3 = container.querySelector("#lab-train-3");
    if (b1) b1.addEventListener("click", function () {
      seedCounter += 11;
      startLiveTraining(container, bundle, 1, seedCounter, probeX, curProbe.label);
    });
    if (b3) b3.addEventListener("click", function () {
      seedCounter += 17;
      startLiveTraining(container, bundle, 3, seedCounter, probeX, curProbe.label);
    });
  }

  root.StrikeLabScreen = {
    renderLab: renderLab,
    stopLab: function () { cancelFlag = true; },
  };
})(window);
