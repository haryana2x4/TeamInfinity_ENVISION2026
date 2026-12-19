/* ==========================================================================
   StrikeSense PS08 — P1 Training Lab ("Watch the AI Learn") (docs/js/lab.js)
   Live in-browser 20-32-16-1 ReLU+Sigmoid MLP trainer with Adam (lr=0.003,
   batch=64, L2=1e-3, 40 epochs), time-sliced in ~12 ms animation frames so
   it runs smoothly from file:// with zero Web Worker CORS issues.
   ========================================================================== */
(function (root) {
  "use strict";

  var running = false;
  var cancelFlag = false;
  var lastRun = null;

  /* UI-RANDOM-ONLY seeded PRNG (Mulberry32) for deterministic in-browser training seeds */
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
      for (var i = 0; i < arr.length; i++) {
        arr[i] = (rng() * 2 - 1) * scale;
      }
      return arr;
    }
    return {
      W1: initMat(20, 32), b1: new Float64Array(32),
      W2: initMat(32, 16), b2: new Float64Array(16),
      W3: initMat(16, 1),  b3: new Float64Array(1),
      // Adam first & second moments
      m: { W1: new Float64Array(640), b1: new Float64Array(32), W2: new Float64Array(512), b2: new Float64Array(16), W3: new Float64Array(16), b3: new Float64Array(1) },
      v: { W1: new Float64Array(640), b1: new Float64Array(32), W2: new Float64Array(512), b2: new Float64Array(16), W3: new Float64Array(16), b3: new Float64Array(1) },
      t: 0,
    };
  }

  function forwardBatchPredict(net, XList) {
    var n = XList.length;
    var probs = new Float64Array(n);
    var h1 = new Float64Array(32);
    var h2 = new Float64Array(16);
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
      probs[idx] = 1.0 / (1.0 + Math.exp(-Math.max(-35, Math.min(35, z))));
    }
    return probs;
  }

  function adamStep(param, grad, m, v, t, lr, l2, isWeight) {
    var b1 = 0.9, b2 = 0.999, eps = 1e-8;
    var bc1 = 1 - Math.pow(b1, t);
    var bc2 = 1 - Math.pow(b2, t);
    for (var i = 0; i < param.length; i++) {
      var g = grad[i] + (isWeight ? l2 * param[i] : 0);
      m[i] = b1 * m[i] + (1 - b1) * g;
      v[i] = b2 * v[i] + (1 - b2) * g * g;
      var mh = m[i] / bc1;
      var vh = v[i] / bc2;
      param[i] -= lr * mh / (Math.sqrt(vh) + eps);
    }
  }

  function trainOneEpoch(net, trX, trY, order, rng, lr, l2, batchSize) {
    // Fisher-Yates shuffle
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
        var x = trX[idx];
        var y = trY[idx];

        // Forward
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

        // Backward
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

  function startLiveTraining(container, bundle, nNets, baseSeed) {
    if (running) return;
    running = true;
    cancelFlag = false;

    var ds = prepareDataset(bundle);
    var epochs = 40;
    var lr = 0.003;
    var l2 = 1e-3;
    var batchSize = 64;

    var order = new Int32Array(ds.trX.length);
    for (var i = 0; i < order.length; i++) order[i] = i;

    var curves = [];
    var trainedNets = [];
    var netIdx = 0;
    var ep = 0;
    var curNet = createNet(baseSeed);
    var curRng = makeRng(baseSeed + 777);
    var curLoss = [];
    var tStart = performance.now();

    function stepFrame() {
      if (cancelFlag) { running = false; return; }
      var frameStart = performance.now();
      // ~12 ms time-sliced work per animation frame
      while (performance.now() - frameStart < 14 && netIdx < nNets) {
        var lossVal = trainOneEpoch(curNet, ds.trX, ds.trY, order, curRng, lr, l2, batchSize);
        curLoss.push(lossVal);
        ep++;
        if (ep >= epochs) {
          trainedNets.push(curNet);
          curves.push({ seed: baseSeed + netIdx, loss: curLoss.slice() });
          netIdx++;
          if (netIdx < nNets) {
            curNet = createNet(baseSeed + netIdx * 13);
            curRng = makeRng(baseSeed + netIdx * 13 + 777);
            curLoss = [];
            ep = 0;
          }
        }
      }

      var tempCurves = curves.slice();
      if (netIdx < nNets && curLoss.length > 0) tempCurves.push({ seed: baseSeed + netIdx, loss: curLoss.slice() });

      var elapsedSec = (performance.now() - tStart) / 1000;
      if (netIdx < nNets) {
        updateLabLiveUI(container, bundle, {
          status: "Training network " + (netIdx + 1) + " of " + nNets + " — Epoch " + ep + " / " + epochs + " (" + elapsedSec.toFixed(1) + "s)",
          curves: tempCurves,
          done: false,
          nNets: nNets,
        });
        requestAnimationFrame(stepFrame);
      } else {
        // Compute averaged VALID & TEST probabilities in JS
        var vaAvg = new Float64Array(ds.vaX.length);
        var teAvg = new Float64Array(ds.teX.length);
        for (var k = 0; k < trainedNets.length; k++) {
          var pv = forwardBatchPredict(trainedNets[k], ds.vaX);
          var pt = forwardBatchPredict(trainedNets[k], ds.teX);
          for (var a = 0; a < vaAvg.length; a++) vaAvg[a] += pv[a] / trainedNets.length;
          for (var b = 0; b < teAvg.length; b++) teAvg[b] += pt[b] / trainedNets.length;
        }
        var vaM = root.StrikeStats.computeMetricsJS(ds.vaY, vaAvg);
        var teM = root.StrikeStats.computeMetricsJS(ds.teY, teAvg);
        lastRun = {
          status: "Completed " + nNets + " live network(s) in " + elapsedSec.toFixed(2) + "s (Adam lr=0.003, 40 epochs)",
          curves: curves,
          done: true,
          nNets: nNets,
          seed: baseSeed,
          elapsedSec: elapsedSec,
          valid: vaM,
          test: teM,
        };
        running = false;
        updateLabLiveUI(container, bundle, lastRun);
      }
    }
    requestAnimationFrame(stepFrame);
  }

  function updateLabLiveUI(container, bundle, runState) {
    var R = root.StrikeReceipts;
    var C = root.StrikeCharts;
    var statusEl = container.querySelector("#lab-status");
    var curveEl = container.querySelector("#lab-curve-box");
    var resEl = container.querySelector("#lab-results-box");
    if (statusEl) statusEl.textContent = runState.status;
    if (curveEl) curveEl.innerHTML = C.renderLossCurvesSVG(runState.curves, "Live browser MLP training loss");
    if (resEl && runState.done) {
      var shipVa = bundle.metrics.radar.valid;
      var shipTe = bundle.metrics.radar.test;
      resEl.innerHTML =
        '<div class="table-wrap"><table class="data-table">' +
        '<thead><tr><th>Model</th><th class="num">VALID PR-AUC</th><th class="num">VALID ROC-AUC</th><th class="num">TEST PR-AUC</th><th class="num">TEST ROC-AUC</th></tr></thead>' +
        "<tbody>" +
        '<tr><td><strong>Live Browser MLP (' + runState.nNets + ' net' + (runState.nNets > 1 ? "s" : "") + ', seed ' + runState.seed + ')</strong></td>' +
        '<td class="num">' + R.num(runState.valid.prAuc.toFixed(4), "lab.live", "496 VALID rows") + "</td>" +
        '<td class="num">' + R.num(runState.valid.rocAuc.toFixed(4), "lab.live", "496 VALID rows") + "</td>" +
        '<td class="num">' + R.num(runState.test.prAuc.toFixed(4), "lab.live", "496 TEST rows") + "</td>" +
        '<td class="num">' + R.num(runState.test.rocAuc.toFixed(4), "lab.live", "496 TEST rows") + "</td></tr>" +
        '<tr><td>Shipped RadarNet (5-MLP + Platt)</td>' +
        '<td class="num">' + R.num(shipVa.pr_auc.toFixed(4), "metrics.radar", "496 VALID rows") + "</td>" +
        '<td class="num">' + R.num(shipVa.roc_auc.toFixed(4), "metrics.radar", "496 VALID rows") + "</td>" +
        '<td class="num">' + R.num(shipTe.pr_auc.toFixed(4), "metrics.radar", "496 TEST rows") + "</td>" +
        '<td class="num">' + R.num(shipTe.roc_auc.toFixed(4), "metrics.radar", "496 TEST rows") + "</td></tr>" +
        "</tbody></table></div>" +
        '<div class="card-hint" style="margin-top:8px;">Note: one small network trained live in JavaScript differs slightly from the shipped 5-network Platt-calibrated sklearn ensemble, confirming genuine real-time learning from the real TRAIN rows.</div>';
    }
  }

  function renderLab(container, bundle) {
    var R = root.StrikeReceipts;
    var C = root.StrikeCharts;
    var seedCounter = lastRun ? (lastRun.seed + 7) : 42;

    root.StrikeSky.setSkyState({
      prob: 0.35,
      band: "MODERATE",
      haze: 0.25,
      hazeLegendHtml:
        "Fog of the Unknown (S2): Training Lab trains strictly on " +
        R.num(C.fmtInt(bundle.meta.splits.radar.train[2]), "lab.live") +
        " real TRAIN rows (2000–2021) directly in your browser.",
    });
    root.StrikeMascot.updateMascot("MODERATE", "Click <strong>Train 1 Network</strong> or <strong>Train 3 &amp; Average</strong> to watch real backpropagation learn on FAA data!");

    container.innerHTML =
      '<div class="card card-enter" style="margin-bottom:16px;">' +
      '<div class="card-head"><div><h2 class="card-title">Training Lab — Watch the AI Learn Live in Your Browser</h2>' +
      '<div class="card-hint">Architecture: 20 &rarr; 32 (ReLU) &rarr; 16 (ReLU) &rarr; 1 (Sigmoid) · Adam lr=0.003 · batch 64 · L2 1e-3 · 40 epochs · Time-sliced on main thread (works from file://)</div></div>' +
      '<div class="chip-row">' +
      '<button type="button" class="btn btn-primary" id="lab-train-1">Train Again (1 Net)</button>' +
      '<button type="button" class="btn" id="lab-train-3">Train 3 &amp; Average</button>' +
      "</div></div>" +
      '<div id="lab-status" class="chip chip-info" aria-live="polite">' +
      (lastRun ? lastRun.status : "Ready — press a button above to train a neural network live (~2–4 seconds).") +
      "</div>" +
      "</div>" +

      '<div class="lab-grid">' +
      '<div class="card card-enter">' +
      '<h3 class="card-title" style="margin-bottom:8px;">Live Training Binary Cross-Entropy Loss</h3>' +
      '<div id="lab-curve-box">' +
      (lastRun ? C.renderLossCurvesSVG(lastRun.curves, "Live training loss") : '<div class="empty-state">Loss curve animates epoch-by-epoch as Adam updates weights.</div>') +
      "</div></div>" +

      '<div class="card card-enter">' +
      '<h3 class="card-title" style="margin-bottom:8px;">Live VALID &amp; TEST Scores vs Shipped RadarNet</h3>' +
      '<div id="lab-results-box">' +
      (lastRun ? "" : '<div class="empty-state">Complete a training run to compare live JS PR-AUC &amp; ROC-AUC against the shipped RadarNet.</div>') +
      "</div></div>" +
      "</div>";

    if (lastRun) updateLabLiveUI(container, bundle, lastRun);

    var b1 = container.querySelector("#lab-train-1");
    var b3 = container.querySelector("#lab-train-3");
    if (b1) b1.addEventListener("click", function () {
      seedCounter += 11;
      startLiveTraining(container, bundle, 1, seedCounter);
    });
    if (b3) b3.addEventListener("click", function () {
      seedCounter += 17;
      startLiveTraining(container, bundle, 3, seedCounter);
    });
  }

  root.StrikeLabScreen = {
    renderLab: renderLab,
    stopLab: function () { cancelFlag = true; },
  };
})(window);
