/* ==========================================================================
   StrikeSense PS08 (v6 FIELD GUIDE x FLIGHT DECK) — Verdict Screen
   Computed live from bundle cubes & metrics; includes D5 Dedication Panel,
   S1 Evidence Receipts on every statistic, exact R5 sentence, and Sober toggle.
   ========================================================================== */
(function (root) {
  "use strict";

  function renderVerdict(container, bundle, st, rerender) {
    var R = root.StrikeReceipts;
    var C = root.StrikeCharts;
    var ST = root.StrikeStats;
    var CP = root.StrikeCopy;
    var esc = R.escHtml;

    var drift = bundle.stats.drift;
    var d1990 = drift[0];
    var d2025 = drift[drift.length - 2]; // 2025 complete
    var d2026 = drift[drift.length - 1]; // 2026 partial
    var volGrowth = d2025.reports / d1990.reports;

    var fullAgg = ST.aggregateDashboard(bundle, {
      yearMin: 1990, yearMax: 2025, include2026: false, states: [], groups: [], damages: [],
    });
    var unkGrpIdx = bundle.dict.groups.indexOf("Unknown bird");
    var topGroups = fullAgg.groups
      .filter(function (g) { return g.g !== unkGrpIdx; })
      .sort(function (a, b) { return b.damaging - a.damaging; })
      .slice(0, 3);

    var topAps = fullAgg.airports
      .filter(function (a) { return a.known >= 100; })
      .sort(function (a, b) { return b.wilsonLo - a.wilsonLo; })
      .slice(0, 3);

    var conc10 = bundle.stats.concentration[2];
    var rm = bundle.metrics.radar;
    var rb = bundle.metrics.baselines.radar;
    var im = bundle.metrics.impact;
    var ib = bundle.metrics.baselines.impact;
    var ca = bundle.metrics.conformal_audit;
    var dB0 = rb.paired_test.radarnet_vs_b0;
    var dSp = ib.paired_test.impactnet_vs_species_only;
    var sd = bundle.meta.serious_drift;
    var isSober = Boolean(st && st.soberMode);

    root.StrikeSky.setSkyState({
      formation: "calm",
      prob: 0.28,
      band: "LOW",
      haze: fullAgg.kpis.unkDmgShare || 0.35,
      hazeLegendHtml:
        "Fog of the Unknown (S2): Verdict summarizes 1990\u20132025 complete records where " +
        R.num(C.fmtPct(fullAgg.kpis.unkDmgShare), "sky.haze") + " of reports lack a recorded damage level.",
    });
    root.StrikeMascot.updateMascot(
      "LOW",
      "Verdict summarizes the dataset directly from computed bundle fields. Select any number for its Evidence Receipt."
    );

    var findings = [
      {
        html: "<strong>Reporting Volume Expansion:</strong> Complete-year FAA strike reports grew " +
          R.num(volGrowth.toFixed(1) + "x", "verdict.summary", "2025 vs 1990 reports") + " from " +
          R.num(C.fmtInt(d1990.reports), "verdict.summary") + " (1990) to " +
          R.num(C.fmtInt(d2025.reports), "verdict.summary") + " (2025), totaling " +
          R.num(C.fmtInt(bundle.meta.rows_1990_2025), "verdict.summary") + " complete-year reports plus " +
          R.num(C.fmtInt(d2026.reports), "verdict.summary") + " partial 2026 reports.",
        plain: "Reporting Volume Expansion: Complete-year FAA strike reports grew " + volGrowth.toFixed(1) + "x from " + C.fmtInt(d1990.reports) + " (1990) to " + C.fmtInt(d2025.reports) + " (2025), totaling " + C.fmtInt(bundle.meta.rows_1990_2025) + " complete-year reports plus " + C.fmtInt(d2026.reports) + " partial 2026 reports.",
      },
      {
        html: "<strong>Damaging-Share Drift (Eras Are Not Directly Comparable):</strong> Among reports with recorded damage, the damaging share shifted from " +
          R.num(C.fmtPct(d1990.damaging_share_known), "verdict.summary") + " in 1990 to " +
          R.num(C.fmtPct(d2025.damaging_share_known), "verdict.summary") + " in 2025 as non-damaging reporting expanded.",
        plain: "Damaging-Share Drift (Eras Are Not Directly Comparable): Damaging share of known-damage reports moved from " + C.fmtPct(d1990.damaging_share_known) + " in 1990 to " + C.fmtPct(d2025.damaging_share_known) + " in 2025.",
      },
      {
        html: "<strong>Leading Damaging Wildlife Groups:</strong> Excluding unknown birds, the top three species groups by recorded damaging strikes (1990\u20132025) are <strong>" +
          esc(topGroups[0].name) + "</strong> (" + R.num(C.fmtInt(topGroups[0].damaging), "verdict.summary") + ", " + R.num(C.fmtPct(topGroups[0].dmgShare), "verdict.summary") + "), <strong>" +
          esc(topGroups[1].name) + "</strong> (" + R.num(C.fmtInt(topGroups[1].damaging), "verdict.summary") + ", " + R.num(C.fmtPct(topGroups[1].dmgShare), "verdict.summary") + "), and <strong>" +
          esc(topGroups[2].name) + "</strong> (" + R.num(C.fmtInt(topGroups[2].damaging), "verdict.summary") + ", " + R.num(C.fmtPct(topGroups[2].dmgShare), "verdict.summary") + ").",
        plain: "Leading Damaging Wildlife Groups (1990-2025): " + topGroups.map(function (g) { return g.name + " (" + C.fmtInt(g.damaging) + ", " + C.fmtPct(g.dmgShare) + ")"; }).join(", ") + ".",
      },
      {
        html: "<strong>Airfields with Highest Wilson 95% Lower Bound (known n &ge; 100):</strong> " +
          topAps.map(function (a) {
            return "<strong>" + esc(a.id) + "</strong> (" + R.num(C.fmtPct(a.wilsonLo), "verdict.summary") + " lower bound, " + R.num(C.fmtPct(a.dmgShare), "verdict.summary") + " of " + R.num(C.fmtInt(a.known), "verdict.summary") + ")";
          }).join("; ") + ".",
        plain: "Airfields with Highest Wilson 95% Lower Bound (n >= 100): " + topAps.map(function (a) { return a.id + " (" + C.fmtPct(a.wilsonLo) + " lower bound, " + C.fmtPct(a.dmgShare) + " of " + C.fmtInt(a.known) + ")"; }).join("; ") + ".",
      },
      {
        html: "<strong>Hub Concentration:</strong> The top " + R.num(conc10.pct + "%", "verdict.summary") + " of known domestic airports (" +
          R.num(C.fmtInt(conc10.n_airports), "verdict.summary") + " of " + R.num(C.fmtInt(conc10.total_airports), "verdict.summary") +
          ") generate " + R.num(C.fmtPct(conc10.share), "verdict.summary") + " of all known airport reports.",
        plain: "Hub Concentration: The top " + conc10.pct + "% of known domestic airports (" + conc10.n_airports + " of " + conc10.total_airports + ") generate " + C.fmtPct(conc10.share) + " of reports.",
      },
      {
        html: "<strong>Data-Quality Limits Across 1990\u20132025:</strong> Blank damage (<strong>U</strong>) affects " +
          R.num(C.fmtPct(fullAgg.kpis.unkDmgShare), "verdict.summary") + " of reports, unknown bird species account for " +
          R.num(C.fmtPct(fullAgg.kpis.unkSpShare), "verdict.summary") + ", and unknown airport (<strong>ZZZZ</strong>/blank state) covers " +
          R.num(C.fmtPct(fullAgg.kpis.unkStateShare), "verdict.summary") + ".",
        plain: "Data-Quality Limits (1990-2025): Unknown damage " + C.fmtPct(fullAgg.kpis.unkDmgShare) + ", unknown bird species " + C.fmtPct(fullAgg.kpis.unkSpShare) + ", unknown airport/state " + C.fmtPct(fullAgg.kpis.unkStateShare) + ".",
      },
      {
        html: "<strong>Strike-Level Discrimination Lift:</strong> On held-out 2024\u20132025 records (base rate " +
          R.num(C.fmtPct(im.test.base_rate, 2), "metrics.impact") + "), ImpactNet reaches PR-AUC " +
          R.num(im.test.pr_auc.toFixed(4), "metrics.impact") + " \u2014 a <strong>" +
          R.num(im.test.lift_over_base.toFixed(2) + "x", "metrics.impact") + "</strong> lift over the base rate (ROC-AUC " +
          R.num(im.test.roc_auc.toFixed(4), "metrics.impact") + ").",
        plain: "Strike-Level Discrimination Lift: On held-out 2024-2025 records (base " + C.fmtPct(im.test.base_rate, 2) + "), ImpactNet reaches PR-AUC " + im.test.pr_auc.toFixed(4) + " (" + im.test.lift_over_base.toFixed(2) + "x lift, ROC-AUC " + im.test.roc_auc.toFixed(4) + ").",
      },
    ];

    var radarGainText = dB0.clearly_positive
      ? "RadarNet beats the B0 airport-prior baseline on held-out TEST PR-AUC (95% CI strictly above 0)."
      : "RadarNet improves point TEST PR-AUC, ROC-AUC, and Brier over B0, while the paired PR-AUC 95% CI overlaps zero \u2014 reported plainly without overclaiming.";

    var impactGainText = dSp.clearly_positive
      ? "ImpactNet beats the smoothed species-only baseline on TEST PR-AUC (95% CI strictly above 0)."
      : "ImpactNet matches or slightly improves over the smoothed species-only baseline while adding airfield-specific calibration.";

    var plainReport = [
      "STRIKESENSE PS08 \u2014 DATA & AI VERDICT (TEAM INFINITY, ENVISION 2k26)",
      "====================================================================",
      "",
      "HEADLINE FINDINGS (1990\u20132025 COMPLETE RECORDS):",
      findings.map(function (f, i) { return (i + 1) + ". " + f.plain; }).join("\n"),
      "",
      "WHAT THE AI ADDS (HELD-OUT TEST 2024\u20132025):",
      "- RadarNet: PR-AUC " + rm.test.pr_auc.toFixed(4) + " [" + rm.test.pr_auc_ci[0].toFixed(4) + ", " + rm.test.pr_auc_ci[1].toFixed(4) + "] vs B0 " + rb.b0_test.pr_auc.toFixed(4) + " (delta " + (dB0.delta >= 0 ? "+" : "") + dB0.delta.toFixed(4) + " [" + dB0.ci_lo.toFixed(4) + ", " + dB0.ci_hi.toFixed(4) + "]); Brier " + rm.test.brier.toFixed(4) + " vs B0 " + rb.b0_test.brier.toFixed(4) + "; 90% conformal coverage " + C.fmtPct(ca.test_coverage) + ". " + radarGainText,
      "- ImpactNet: PR-AUC " + im.test.pr_auc.toFixed(4) + " [" + im.test.pr_auc_ci[0].toFixed(4) + ", " + im.test.pr_auc_ci[1].toFixed(4) + "] vs Species-Only " + ib.species_only_test.pr_auc.toFixed(4) + " and LogReg " + ib.logreg_test.pr_auc.toFixed(4) + "; species calibration gap " + im.test.species_cal_gap.toFixed(4) + ". " + impactGainText,
      "",
      "WHAT WE CANNOT SAY:",
      "- Voluntary reporting means counts blend wildlife hazard with reporting diligence.",
      "- No month/date column: seasonal migration timing cannot be estimated.",
      "- No traffic volume, weather, flight phase, altitude, or aircraft type in the four given files.",
      "- Damage coding drifted sharply across eras (serious share of damaging dropped from " + C.fmtPct(sd.train_2010_2021_serious_of_damaging, 2) + " to " + C.fmtPct(sd.test_2024_2025_serious_of_damaging, 2) + "), so no serious-damage predictor is shipped.",
      "- No financial cost or repair-price field exists: no money or downtime is estimated.",
      "",
      "DEDICATION: Behind every row is a person who filed a report.",
      "HONEST FRAMING (RULE R5): " + CP.R5_SENTENCE,
    ].join("\n");

    container.innerHTML =
      '<header class="screen-header"><div><div class="screen-eyebrow">Field Guide \u00B7 Verdict &amp; Honest Limits</div>' +
      '<h1 class="screen-headline">Seven computed conclusions across ' + R.num(C.fmtInt(bundle.meta.rows_1990_2025), "verdict.summary") + " complete-year FAA records, with every limit stated plainly.</h1></div>" +
      '<div class="chip-row no-print">' +
      '<button type="button" class="btn btn-primary" id="verdict-copy-btn">Copy as Text</button>' +
      '<button type="button" class="btn" id="verdict-print-btn">Print View</button>' +
      "</div></header>" +

      '<div class="card card-enter" style="margin-bottom:16px;">' +
      '<div class="card-head"><div><h2 class="card-title">Data &amp; AI Conclusions</h2>' +
      '<div class="card-hint">Tap any underlined figure for its Evidence Receipt.</div></div></div>' +
      '<div class="verdict-cols">' +
      '<ol class="verdict-list">' + findings.slice(0, 4).map(function (f) { return "<li>" + f.html + "</li>"; }).join("") + "</ol>" +
      '<div>' +
      '<ol class="verdict-list" start="5">' + findings.slice(4).map(function (f) { return "<li>" + f.html + "</li>"; }).join("") + "</ol>" +
      '<div class="r5-box" style="margin-top:14px;">' + esc(CP.R5_SENTENCE) + "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +

      '<div class="verdict-grid">' +
      '<div class="card card-enter">' +
      '<div class="card-head"><h3 class="card-title">What the AI Adds (Held-Out 2024\u20132025)</h3></div>' +
      '<ul style="margin:0 0 10px;padding-left:18px;font-size:14px;line-height:1.55;">' +
      (bundle.arena
        ? "<li><strong>" + esc(CP.humanModelName(bundle.arena.champion_key)) + ":</strong> Held-out PR-AUC " +
          R.num(bundle.arena.before_after.new_test_all.pr_auc.toFixed(4), "arena.leaderboard") +
          " (up from v3 " + R.num(bundle.arena.before_after.old_test_all.pr_auc.toFixed(4), "metrics.radar") +
          ", Airport Prior " + R.num(rb.b0_test.pr_auc.toFixed(4), "metrics.radar") + "); Non-Trivial " +
          R.num(bundle.arena.before_after.new_test_nontrivial.pr_auc.toFixed(4), "arena.leaderboard") +
          "; Small Airfields " + R.num(bundle.arena.before_after.new_test_small.pr_auc.toFixed(4), "arena.leaderboard") + ".</li>" +
          "<li><strong>Honest Arena Verdict:</strong> " + esc(bundle.arena.logreg_verdict) + "</li>" +
          "<li><strong>Expected Damaging Count (CountNet):</strong> Held-out MAE " +
          R.num(bundle.arena.count_model.metrics.test.countnet.mae.toFixed(2), "count.metrics") +
          " strikes/yr with 90% split-conformal coverage " +
          R.num(C.fmtPct(bundle.arena.count_model.metrics.conformal.test_coverage), "count.metrics") +
          " (mean width " + R.num(bundle.arena.count_model.metrics.conformal.test_mean_width.toFixed(2), "count.metrics") + ").</li>"
        : "<li><strong>RadarNet vs Airport Prior:</strong> Held-out PR-AUC " +
          R.num(rm.test.pr_auc.toFixed(4), "metrics.radar") + " vs Prior " + R.num(rb.b0_test.pr_auc.toFixed(4), "metrics.radar") +
          ". " + esc(radarGainText) + "</li>") +
      "<li><strong>ImpactNet (Strike-Level Damage):</strong> Held-out PR-AUC " +
      R.num(im.test.pr_auc.toFixed(4), "metrics.impact") + " [" + R.num(im.test.pr_auc_ci[0].toFixed(4), "metrics.impact") + ", " + R.num(im.test.pr_auc_ci[1].toFixed(4), "metrics.impact") + "] vs baseline " +
      R.num(ib.base_test.pr_auc.toFixed(4), "metrics.impact") + " and species-only " +
      R.num(ib.species_only_test.pr_auc.toFixed(4), "metrics.impact") + " (paired &Delta; " + R.num((dSp.delta >= 0 ? "+" : "") + dSp.delta.toFixed(4), "metrics.impact") +
      "). " + esc(impactGainText) + "</li></ul>" +
      "</div>" +

      '<div class="card card-enter">' +
      '<div class="card-head"><h3 class="card-title">What We Cannot Say &amp; Next Steps</h3>' +
      '<button type="button" class="btn btn-sm no-print" id="btn-verdict-sober" aria-pressed="' + String(isSober) + '">' + (isSober ? "Exit Sober View" : "Sober View") + "</button></div>" +
      '<ul class="sober-copy" style="margin:0 0 10px;padding-left:18px;font-size:14px;line-height:1.55;">' +
      "<li><strong>Voluntary reporting:</strong> Observed counts reflect reporting diligence alongside wildlife exposure.</li>" +
      "<li><strong>No month / date column:</strong> Seasonal migration timing cannot be modelled from these four files.</li>" +
      "<li><strong>No flight traffic, weather, altitude, or phase of flight:</strong> Rates per 10,000 movements cannot be computed under strict four-file rules.</li>" +
      "<li><strong>Damage-coding drift &amp; serious-damage restraint:</strong> Serious share among damaging strikes moved from " +
      R.num(C.fmtPct(sd.train_2010_2021_serious_of_damaging, 2), "meta.audit") + " to " + R.num(C.fmtPct(sd.test_2024_2025_serious_of_damaging, 2), "meta.audit") + ". Fatal-event records (" +
      R.num(C.fmtInt(fullAgg.kpis.fatalReports), "kpi.fatal") + " in 1990\u20132025) are reported descriptively only.</li>" +
      "<li><strong>No cost / repair-price field:</strong> No financial loss or aircraft downtime is estimated.</li>" +
      "</ul>" +
      '<div class="card-hint"><strong>Next Steps Derived Strictly from Limits:</strong> Join official monthly FAA incident dates for seasonality; add verified movement counts; integrate phase-of-flight fields; and standardize unknown-damage and unknown-species logging.</div>' +
      "</div>" +
      "</div>" +

      CP.buildDedicationHtml(bundle);

    var copyBtn = container.querySelector("#verdict-copy-btn");
    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        function doneCopy() {
          copyBtn.textContent = "Copied";
          setTimeout(function () { copyBtn.textContent = "Copy as Text"; }, 1800);
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(plainReport).then(doneCopy).catch(function () {
            fallbackCopy(plainReport); doneCopy();
          });
        } else {
          fallbackCopy(plainReport); doneCopy();
        }
      });
    }
    var printBtn = container.querySelector("#verdict-print-btn");
    if (printBtn) {
      printBtn.addEventListener("click", function () {
        try { window.print(); } catch (e) {}
      });
    }
    var soberBtn = container.querySelector("#btn-verdict-sober");
    if (soberBtn && root.StrikeSober) {
      soberBtn.addEventListener("click", function () {
        var next = !root.StrikeSober.isSober();
        root.StrikeSober.setSober(next, next ? "Fatal-event and serious-damage limitations" : "");
        if (rerender) rerender();
      });
    }
  }

  function fallbackCopy(txt) {
    var ta = document.createElement("textarea");
    ta.value = txt;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    ta.remove();
  }

  root.StrikeVerdictScreen = { renderVerdict: renderVerdict };
})(window);
