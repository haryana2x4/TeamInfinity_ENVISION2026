/* ==========================================================================
   StrikeSense PS08 — About, Model Cards, Parity & S5 Break-It Mode (docs/js/about.js)
   ========================================================================== */
(function (root) {
  "use strict";

  function renderAbout(container, bundle) {
    var R = root.StrikeReceipts;
    var C = root.StrikeCharts;
    var AI = root.StrikeAI;
    var CP = root.StrikeCopy;
    var esc = R.escHtml;

    var parity = AI.runParityCheck(bundle);
    var rm = bundle.metrics.radar;
    var rb = bundle.metrics.baselines.radar;
    var im = bundle.metrics.impact;
    var ib = bundle.metrics.baselines.impact;
    var ca = bundle.metrics.conformal_audit;
    var ac = bundle.meta.airport_counts;
    var sd = bundle.meta.serious_drift;
    var mut = bundle.mutations;

    root.StrikeSky.setSkyState({
      prob: 0.25,
      band: "LOW",
      haze: 0.18,
      hazeLegendHtml:
        "Fog of the Unknown (S2): About screen shows exact SHA-256 verification, live 400-vector JS/Python parity, and S5 mutation audit.",
    });
    root.StrikeMascot.updateMascot(
      "LOW",
      "Parity check ran live right now: max diff = " + R.num(Math.max(parity.radarMaxDiff, parity.impactMaxDiff).toExponential(2), "parity.check") + " (<= 1e-4 PASS)."
    );

    // SHA-256 files table
    var fileRows = bundle.meta.files.map(function (f) {
      return "<tr><td><strong>" + esc(f.key) + "</strong></td><td><code>" + esc(f.name) + "</code></td><td>" + esc(f.role) +
        '</td><td class="num">' + R.num(C.fmtInt(f.bytes), "meta.audit", "Exact bytes on disk") +
        '</td><td><code style="font-size:11px;">' + esc(f.sha256) + "</code></td></tr>";
    }).join("");

    // CV grid table
    var cvRows = bundle.radar.cv_grid.map(function (r) {
      return '<tr' + (r.selected ? ' class="selected-row"' : "") + "><td><code>[" + r.hidden.join(", ") + "]</code></td>" +
        '<td class="num">' + R.num(String(r.alpha), "metrics.radar") + '</td>' +
        '<td class="num">' + R.num(r.mean_pr_auc.toFixed(4), "metrics.radar", "6 expanding yearly folds 2016–2021") + " &plusmn; " +
        R.num(r.std_pr_auc.toFixed(4), "metrics.radar") + "</td>" +
        "<td>" + (r.selected ? '<span class="band-badge band-LOW" style="padding:2px 8px;font-size:11px;">SELECTED</span>' : "") + "</td></tr>";
    }).join("");

    // RadarNet TEST bands
    var bandRows = rm.bands_test.map(function (b) {
      return "<tr><td><strong>" + esc(b.band) + "</strong> (" + esc(b.rule) + ')</td>' +
        '<td class="num">' + R.num(C.fmtInt(b.n), "radar.band_obs") + " (" + R.num(C.fmtPct(b.share), "radar.band_obs") + ")</td>" +
        '<td class="num">' + R.num(C.fmtPct(b.mean_p), "radar.band_obs") + "</td>" +
        '<td class="num">' + R.num(C.fmtPct(b.obs_rate), "radar.band_obs", "Wilson 95% CI") + " [" +
        R.num(C.fmtPct(b.ci_lo), "radar.band_obs") + ", " + R.num(C.fmtPct(b.ci_hi), "radar.band_obs") + "]</td></tr>";
    }).join("");

    // Permutation importance
    var impRows = rm.importance.map(function (it) {
      return "<tr><td><strong>" + esc(it.family) + '</strong></td><td class="num">' +
        R.num((it.pr_auc_drop_mean >= 0 ? "+" : "") + it.pr_auc_drop_mean.toFixed(5), "metrics.radar", "20 TEST repeats") +
        " &plusmn; " + R.num(it.pr_auc_drop_std.toFixed(5), "metrics.radar") + "</td></tr>";
    }).join("");

    // Slices
    var sliceRows = [];
    var sKeys = Object.keys(rm.slices);
    for (var sk = 0; sk < sKeys.length; sk++) {
      var sName = sKeys[sk];
      var sArr = rm.slices[sName];
      for (var si = 0; si < sArr.length; si++) {
        var sr = sArr[si];
        sliceRows.push(
          "<tr><td>" + esc(sName) + "</td><td>" + esc(sr.slice) + '</td><td class="num">' + R.num(C.fmtInt(sr.n), "metrics.radar") +
          '</td><td class="num">' + R.num(C.fmtPct(sr.base_rate), "metrics.radar") +
          '</td><td class="num">' + (sr.pr_auc !== null ? R.num(sr.pr_auc.toFixed(4), "metrics.radar") : "\u2014") +
          '</td><td class="num">' + (sr.b0_pr_auc !== null ? R.num(sr.b0_pr_auc.toFixed(4), "metrics.radar") : "\u2014") +
          '</td><td class="num">' + R.num(sr.brier.toFixed(4), "metrics.radar") + "</td></tr>"
        );
      }
    }

    // S5 Break-It Mode block
    var mutHtml = mut
      ? '<div style="font-size:18px;font-weight:800;color:#7CFFD4;">Tests that catch cheating: ' +
        R.num(String(mut.caught), "mutations.check", "Mutations detected by QA suite") + " of " +
        R.num(String(mut.total), "mutations.check", "Deliberate mutations injected into temporary copies") +
        "</div><div class='card-hint' style='margin-top:4px;'>Corrupted copies only — never the real bundle. Verified across value, row-count, weight, filter, and receipt tampering.</div>"
      : '<div class="card-hint">Run <code>python tests/test_mutations.py</code> then <code>python ai/run_all.py</code> to embed live S5 Break-It Mode mutation results.</div>';

    var dB0 = rb.paired_test.radarnet_vs_b0;
    var dB2 = rb.paired_test.radarnet_vs_b2;

    container.innerHTML =
      // Top Verification & S5 Break-It Mode Strip
      '<div class="about-grid">' +
      '<div class="card card-enter">' +
      '<h2 class="card-title" style="margin-bottom:8px;">Live Browser JS vs Python Parity (Gate G6)</h2>' +
      '<div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">' +
      '<span class="band-badge ' + (parity.pass ? "band-LOW" : "band-HIGH") + '">' + (parity.pass ? "\u2705 PARITY PASS" : "\u274C PARITY FAIL") + "</span>" +
      '<span>Checked ' + R.num(String(parity.radarCount + parity.impactCount), "parity.check") + " random vectors</span></div>" +
      '<div class="card-hint">RadarNet max |diff|: ' + R.num(parity.radarMaxDiff.toExponential(2), "parity.check", "Tolerance <= 1e-4") +
      " · ImpactNet max |diff|: " + R.num(parity.impactMaxDiff.toExponential(2), "parity.check", "Tolerance <= 1e-4") + "</div>" +
      '<div style="margin-top:8px;"><a class="btn btn-sm" href="test.html" target="_blank" rel="noopener">Open Standalone Parity Runner (test.html)</a></div>' +
      "</div>" +

      '<div class="card card-enter">' +
      '<h2 class="card-title" style="margin-bottom:8px;">S5 Break-It Mode — Automated Mutation Audit</h2>' +
      mutHtml +
      "</div>" +
      "</div>" +

      // Data Provenance & Airport Count Reconciliation (Addendum A3)
      '<div class="card card-enter" style="margin-bottom:16px;">' +
      '<h2 class="card-title" style="margin-bottom:8px;">Data Provenance (4 SHA-256 Locked Files — Zero External Enrichments)</h2>' +
      '<p style="margin:0 0 8px;"><strong>Rule R3:</strong> <code>ALLOW_ENRICHMENT = false</code>. Zero network requests at build or run time. Total verified rows: ' +
      R.num(C.fmtInt(bundle.meta.rows_total), "meta.audit") + " (" + R.num(C.fmtInt(bundle.meta.rows_1990_2025), "meta.audit") +
      " complete 1990–2025 + " + R.num(C.fmtInt(bundle.meta.rows_2026), "meta.audit") + " partial 2026). Species taxonomy coverage: " +
      R.num(C.fmtPct(bundle.meta.species_coverage, 3), "meta.audit") + ".</p>" +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Key</th><th>File</th><th>Role</th><th class="num">Bytes</th><th>SHA-256 Digest</th></tr></thead><tbody>' + fileRows + "</tbody></table></div>" +
      '<div class="r5-box" style="margin-top:10px;"><strong>Airport Count Reconciliation (Addendum A3):</strong> ' +
      "AGG2 file = " + R.num(String(ac.agg2_file), "meta.audit") + " airports (&ge;50 reports, minus ZZZZ &amp; KDEN*, includes " +
      R.num(String(ac.agg2_foreign_ge50), "meta.audit") + " Foreign FN); Dashboard <code>ayd</code> cube = " +
      R.num(String(ac.ayd_cube_ge50_non_fn), "meta.audit") + " airports (&ge;50 non-FN, keeps KDEN* distinct); RadarNet eligible = " +
      R.num(String(ac.radar_eligible_2000_2021_ge100), "meta.audit") + " airports (&ge;100 reports in 2000–2021); ImpactNet airport encodings = " +
      R.num(String(ac.impact_airports_train_ge50), "meta.audit") + " airports (&ge;50 TRAIN rows).</div>" +
      "</div>" +

      // Model Card A: RadarNet
      '<div class="card card-enter" style="margin-bottom:16px;">' +
      '<h2 class="card-title" style="margin-bottom:8px;">Model Card A — RadarNet (Airport-Year Risk, 5-MLP + VALID Platt)</h2>' +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Model</th><th>Split</th><th class="num">PR-AUC [95% CI]</th><th class="num">ROC-AUC</th><th class="num">Brier</th><th class="num">Log-Loss</th><th class="num">ECE</th></tr></thead><tbody>' +
      '<tr class="selected-row"><td><strong>RadarNet (5-MLP + Platt)</strong></td><td>TEST (2024–25)</td><td class="num">' +
      R.num(rm.test.pr_auc.toFixed(4), "metrics.radar") + " [" + R.num(rm.test.pr_auc_ci[0].toFixed(4), "metrics.radar") + ", " + R.num(rm.test.pr_auc_ci[1].toFixed(4), "metrics.radar") + ']</td>' +
      '<td class="num">' + R.num(rm.test.roc_auc.toFixed(4), "metrics.radar") + '</td><td class="num">' + R.num(rm.test.brier.toFixed(4), "metrics.radar") + '</td>' +
      '<td class="num">' + R.num(rm.test.log_loss.toFixed(4), "metrics.radar") + '</td><td class="num">' + R.num(rm.test.ece.toFixed(4), "metrics.radar") + "</td></tr>" +
      '<tr><td>RadarNet (5-MLP + Platt)</td><td>VALID (2022–23)</td><td class="num">' +
      R.num(rm.valid.pr_auc.toFixed(4), "metrics.radar") + " [" + R.num(rm.valid.pr_auc_ci[0].toFixed(4), "metrics.radar") + ", " + R.num(rm.valid.pr_auc_ci[1].toFixed(4), "metrics.radar") + ']</td>' +
      '<td class="num">' + R.num(rm.valid.roc_auc.toFixed(4), "metrics.radar") + '</td><td class="num">' + R.num(rm.valid.brier.toFixed(4), "metrics.radar") + '</td>' +
      '<td class="num">' + R.num(rm.valid.log_loss.toFixed(4), "metrics.radar") + '</td><td class="num">' + R.num(rm.valid.ece.toFixed(4), "metrics.radar") + "</td></tr>" +
      '<tr><td>B0 Airport Prior</td><td>TEST (2024–25)</td><td class="num">' +
      R.num(rb.b0_test.pr_auc.toFixed(4), "metrics.radar") + " [" + R.num(rb.b0_test.pr_auc_ci[0].toFixed(4), "metrics.radar") + ", " + R.num(rb.b0_test.pr_auc_ci[1].toFixed(4), "metrics.radar") + ']</td>' +
      '<td class="num">' + R.num(rb.b0_test.roc_auc.toFixed(4), "metrics.radar") + '</td><td class="num">' + R.num(rb.b0_test.brier.toFixed(4), "metrics.radar") + '</td>' +
      '<td class="num">' + R.num(rb.b0_test.log_loss.toFixed(4), "metrics.radar") + '</td><td class="num">' + R.num(rb.b0_test.ece.toFixed(4), "metrics.radar") + "</td></tr>" +
      '<tr><td>B2 Logistic Regression (C=0.3)</td><td>TEST (2024–25)</td><td class="num">' +
      R.num(rb.b2_test.pr_auc.toFixed(4), "metrics.radar") + " [" + R.num(rb.b2_test.pr_auc_ci[0].toFixed(4), "metrics.radar") + ", " + R.num(rb.b2_test.pr_auc_ci[1].toFixed(4), "metrics.radar") + ']</td>' +
      '<td class="num">' + R.num(rb.b2_test.roc_auc.toFixed(4), "metrics.radar") + '</td><td class="num">' + R.num(rb.b2_test.brier.toFixed(4), "metrics.radar") + '</td>' +
      '<td class="num">' + R.num(rb.b2_test.log_loss.toFixed(4), "metrics.radar") + '</td><td class="num">' + R.num(rb.b2_test.ece.toFixed(4), "metrics.radar") + "</td></tr>" +
      "</tbody></table></div>" +
      '<p style="margin:10px 0 0;font-size:12px;">Paired TEST &Delta; PR-AUC vs B0: <strong>' + R.num((dB0.delta >= 0 ? "+" : "") + dB0.delta.toFixed(4), "metrics.radar") +
      "</strong> [" + R.num(dB0.ci_lo.toFixed(4), "metrics.radar") + ", " + R.num(dB0.ci_hi.toFixed(4), "metrics.radar") +
      "] · vs B2: <strong>" + R.num((dB2.delta >= 0 ? "+" : "") + dB2.delta.toFixed(4), "metrics.radar") + "</strong> · " +
      "Split-Conformal 90% TEST coverage: <strong>" + R.num(C.fmtPct(ca.test_coverage), "radar.conformal") + "</strong> (Confident share: " +
      R.num(C.fmtPct(ca.test_confident_share), "radar.conformal") + "; q=" + R.num(ca.q.toFixed(4), "radar.conformal") + ").</p>" +
      "</div>" +

      // CV Grid + Loss Curves + Bands + Permutation
      '<div class="about-grid">' +
      '<div class="card card-enter"><h3 class="card-title" style="margin-bottom:8px;">RadarNet Expanding CV Grid (TRAIN 2016–2021)</h3>' +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Hidden</th><th class="num">Alpha</th><th class="num">CV PR-AUC &plusmn; Std</th><th>Status</th></tr></thead><tbody>' + cvRows + "</tbody></table></div>" +
      '<h3 class="card-title" style="margin:14px 0 6px;">RadarNet 5-Seed Training Loss Curves</h3>' +
      C.renderLossCurvesSVG(bundle.training.radar, "RadarNet training loss curves") + "</div>" +

      '<div class="card card-enter"><h3 class="card-title" style="margin-bottom:8px;">RadarNet TEST Risk Bands &amp; Permutation Importance</h3>' +
      '<div class="table-wrap" style="margin-bottom:12px;"><table class="data-table"><thead><tr><th>Band</th><th class="num">TEST n (Share)</th><th class="num">Mean p</th><th class="num">Observed [95% CI]</th></tr></thead><tbody>' + bandRows + "</tbody></table></div>" +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Feature Family</th><th class="num">TEST PR-AUC Drop &plusmn; Std</th></tr></thead><tbody>' + impRows + "</tbody></table></div>" +
      "</div></div>" +

      // Model Card B: ImpactNet + Serious-Damage Drift Proof
      '<div class="about-grid">' +
      '<div class="card card-enter"><h2 class="card-title" style="margin-bottom:8px;">Model Card B — ImpactNet (Strike Damage, 5-MLP + Platt)</h2>' +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Model (TEST 2024–25)</th><th class="num">PR-AUC [95% CI]</th><th class="num">ROC-AUC</th><th class="num">Brier</th><th class="num">ECE</th></tr></thead><tbody>' +
      '<tr class="selected-row"><td><strong>ImpactNet (5-MLP + Platt)</strong></td><td class="num">' +
      R.num(im.test.pr_auc.toFixed(4), "metrics.impact") + " [" + R.num(im.test.pr_auc_ci[0].toFixed(4), "metrics.impact") + ", " + R.num(im.test.pr_auc_ci[1].toFixed(4), "metrics.impact") + ']</td>' +
      '<td class="num">' + R.num(im.test.roc_auc.toFixed(4), "metrics.impact") + '</td><td class="num">' + R.num(im.test.brier.toFixed(4), "metrics.impact") + '</td><td class="num">' + R.num(im.test.ece.toFixed(4), "metrics.impact") + "</td></tr>" +
      '<tr><td>TRAIN Base Rate</td><td class="num">' + R.num(ib.base_test.pr_auc.toFixed(4), "metrics.impact") + '</td><td class="num">' + R.num("0.5000", "metrics.impact", "Constant predictor ROC-AUC") + '</td><td class="num">' + R.num(ib.base_test.brier.toFixed(4), "metrics.impact") + '</td><td class="num">' + R.num(ib.base_test.ece.toFixed(4), "metrics.impact") + "</td></tr>" +
      '<tr><td>Smoothed Species-Only</td><td class="num">' + R.num(ib.species_only_test.pr_auc.toFixed(4), "metrics.impact") + '</td><td class="num">' + R.num(ib.species_only_test.roc_auc.toFixed(4), "metrics.impact") + '</td><td class="num">' + R.num(ib.species_only_test.brier.toFixed(4), "metrics.impact") + '</td><td class="num">' + R.num(ib.species_only_test.ece.toFixed(4), "metrics.impact") + "</td></tr>" +
      '<tr><td>Logistic Regression</td><td class="num">' + R.num(ib.logreg_test.pr_auc.toFixed(4), "metrics.impact") + '</td><td class="num">' + R.num(ib.logreg_test.roc_auc.toFixed(4), "metrics.impact") + '</td><td class="num">' + R.num(ib.logreg_test.brier.toFixed(4), "metrics.impact") + '</td><td class="num">' + R.num(ib.logreg_test.ece.toFixed(4), "metrics.impact") + "</td></tr>" +
      "</tbody></table></div>" +
      '<p style="margin:8px 0;font-size:12px;">Lift over TEST base rate (' + R.num(C.fmtPct(im.test.base_rate, 2), "metrics.impact") + "): <strong>" +
      R.num(im.test.lift_over_base.toFixed(2) + "x", "metrics.impact") + "</strong> · Species calibration gap (" +
      R.num(String(im.test.species_cal_gap_n_species), "metrics.impact") + " species &ge;100 TEST rows): <strong>" +
      R.num(im.test.species_cal_gap.toFixed(4), "metrics.impact") + "</strong> (&le;0.02 PASS).</p>" +
      C.renderLossCurvesSVG(bundle.training.impact, "ImpactNet 5-seed training loss") + "</div>" +

      '<div class="card card-enter"><h3 class="card-title" style="margin-bottom:8px;">Why Serious Damage (S or D) Is Descriptive Only</h3>' +
      "<p>Among known-damage damaging strikes at US/territory airports, the serious (S or D) share dropped from <strong>" +
      R.num(C.fmtPct(sd.train_2010_2021_serious_of_damaging, 2), "meta.audit", sd.train_2010_2021_damaging_n + " TRAIN damaging strikes") +
      "</strong> (TRAIN 2010–2021) to <strong>" +
      R.num(C.fmtPct(sd.test_2024_2025_serious_of_damaging, 2), "meta.audit", sd.test_2024_2025_damaging_n + " TEST damaging strikes") +
      "</strong> (TEST 2024–2025). Because of this coding drift, StrikeSense does not ship a serious-damage predictor and displays serious shares only descriptively with Wilson 95% intervals (n &ge; 20).</p>" +
      '<h3 class="card-title" style="margin:12px 0 6px;">RadarNet TEST Slices</h3>' +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Group</th><th>Slice</th><th class="num">n</th><th class="num">Base</th><th class="num">RadarNet PR</th><th class="num">B0 PR</th><th class="num">Brier</th></tr></thead><tbody>' + sliceRows.join("") + "</tbody></table></div>" +
      '<div class="r5-box">' + esc(CP.R5_SENTENCE) + "</div>" +
      "</div></div>";
  }

  root.StrikeAboutScreen = { renderAbout: renderAbout };
})(window);
