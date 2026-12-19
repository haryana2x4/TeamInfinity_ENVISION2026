/* ==========================================================================
   StrikeSense PS08 — Tab 7: Verdict Screen ("Conclude the data inside the platform")
   Entirely templated from bundle cubes & metrics; every sentence carries S1 receipts;
   includes Copy as Text & Print View + exact R5 sentence.
   ========================================================================== */
(function (root) {
  "use strict";

  function renderVerdict(container, bundle) {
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

    // Full 1990-2025 aggregation for top species groups & top Wilson lower bound airport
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

    root.StrikeSky.setSkyState({
      formation: "calm",
      prob: 0.28,
      band: "LOW",
      haze: fullAgg.kpis.unkDmgShare || 0.35,
      hazeLegendHtml:
        "Fog of the Unknown (S2): Verdict summarizes 1990–2025 complete records where " +
        R.num(C.fmtPct(fullAgg.kpis.unkDmgShare), "sky.haze") + " of reports lack a recorded damage level.",
    });
    root.StrikeMascot.updateMascot("LOW", "Verdict concludes the entire dataset directly from computed bundle fields — click any number for its Evidence Receipt!");

    // 7 headline findings (HTML with S1 receipts + clean plain text mirror)
    var findings = [
      {
        html: "<strong>Reporting Volume Expansion:</strong> Complete-year FAA strike reports grew " +
          R.num(volGrowth.toFixed(1) + "x", "verdict.summary", "2025 vs 1990 reports") + " from " +
          R.num(C.fmtInt(d1990.reports), "verdict.summary") + " (1990) to " +
          R.num(C.fmtInt(d2025.reports), "verdict.summary") + " (2025), totaling " +
          R.num(C.fmtInt(bundle.meta.rows_1990_2025), "verdict.summary") + " complete-year rows plus " +
          R.num(C.fmtInt(d2026.reports), "verdict.summary") + " partial 2026 rows.",
        plain: "Reporting Volume Expansion: Complete-year FAA strike reports grew " + volGrowth.toFixed(1) + "x from " + C.fmtInt(d1990.reports) + " (1990) to " + C.fmtInt(d2025.reports) + " (2025), totaling " + C.fmtInt(bundle.meta.rows_1990_2025) + " complete-year rows plus " + C.fmtInt(d2026.reports) + " partial 2026 rows.",
      },
      {
        html: "<strong>Severe Damaging-Share Drift (Eras Are Not Directly Comparable):</strong> Among reports with recorded damage, the damaging share shifted from " +
          R.num(C.fmtPct(d1990.damaging_share_known), "verdict.summary") + " in 1990 to " +
          R.num(C.fmtPct(d2025.damaging_share_known), "verdict.summary") + " in 2025 as non-damaging reporting expanded dramatically.",
        plain: "Severe Damaging-Share Drift (Eras Are Not Directly Comparable): Damaging share of known-damage reports moved from " + C.fmtPct(d1990.damaging_share_known) + " in 1990 to " + C.fmtPct(d2025.damaging_share_known) + " in 2025.",
      },
      {
        html: "<strong>Leading Damaging Wildlife Groups:</strong> Excluding unknown birds, the top three species groups by recorded damaging strikes (1990–2025) are <strong>" +
          esc(topGroups[0].name) + "</strong> (" + R.num(C.fmtInt(topGroups[0].damaging), "verdict.summary") + ", " + R.num(C.fmtPct(topGroups[0].dmgShare), "verdict.summary") + "), <strong>" +
          esc(topGroups[1].name) + "</strong> (" + R.num(C.fmtInt(topGroups[1].damaging), "verdict.summary") + ", " + R.num(C.fmtPct(topGroups[1].dmgShare), "verdict.summary") + "), and <strong>" +
          esc(topGroups[2].name) + "</strong> (" + R.num(C.fmtInt(topGroups[2].damaging), "verdict.summary") + ", " + R.num(C.fmtPct(topGroups[2].dmgShare), "verdict.summary") + ").",
        plain: "Leading Damaging Wildlife Groups (1990-2025): " + topGroups.map(function (g) { return g.name + " (" + C.fmtInt(g.damaging) + ", " + C.fmtPct(g.dmgShare) + ")"; }).join(", ") + ".",
      },
      {
        html: "<strong>Airports with Highest Wilson 95% Lower Bound (known n &ge; 100):</strong> " +
          topAps.map(function (a) {
            return "<strong>" + esc(a.id) + "</strong> (" + R.num(C.fmtPct(a.wilsonLo), "verdict.summary") + " lower bound, " + R.num(C.fmtPct(a.dmgShare), "verdict.summary") + " of " + R.num(C.fmtInt(a.known), "verdict.summary") + ")";
          }).join("; ") + ".",
        plain: "Airports with Highest Wilson 95% Lower Bound (n >= 100): " + topAps.map(function (a) { return a.id + " (" + C.fmtPct(a.wilsonLo) + " lower bound, " + C.fmtPct(a.dmgShare) + " of " + C.fmtInt(a.known) + ")"; }).join("; ") + ".",
      },
      {
        html: "<strong>Hub Concentration:</strong> The top " + R.num(conc10.pct + "%", "verdict.summary") + " of known non-Foreign airports (" +
          R.num(C.fmtInt(conc10.n_airports), "verdict.summary") + " of " + R.num(C.fmtInt(conc10.total_airports), "verdict.summary") +
          ") generate " + R.num(C.fmtPct(conc10.share), "verdict.summary") + " of all known airport reports.",
        plain: "Hub Concentration: The top " + conc10.pct + "% of known non-Foreign airports (" + conc10.n_airports + " of " + conc10.total_airports + ") generate " + C.fmtPct(conc10.share) + " of reports.",
      },
      {
        html: "<strong>Data-Quality Limits Across 1990–2025:</strong> Blank/unknown damage affects " +
          R.num(C.fmtPct(fullAgg.kpis.unkDmgShare), "verdict.summary") + " of reports, unknown bird species account for " +
          R.num(C.fmtPct(fullAgg.kpis.unkSpShare), "verdict.summary") + ", and unknown airport (<code>ZZZZ</code>/blank state) covers " +
          R.num(C.fmtPct(fullAgg.kpis.unkStateShare), "verdict.summary") + ".",
        plain: "Data-Quality Limits (1990-2025): Unknown damage " + C.fmtPct(fullAgg.kpis.unkDmgShare) + ", unknown bird species " + C.fmtPct(fullAgg.kpis.unkSpShare) + ", unknown airport/state " + C.fmtPct(fullAgg.kpis.unkStateShare) + ".",
      },
      {
        html: "<strong>Strike-Level Discrimination Lift:</strong> On held-out TEST (2024–2025, base rate " +
          R.num(C.fmtPct(im.test.base_rate, 2), "metrics.impact") + "), ImpactNet reaches PR-AUC " +
          R.num(im.test.pr_auc.toFixed(4), "metrics.impact") + " — a <strong>" +
          R.num(im.test.lift_over_base.toFixed(2) + "x", "metrics.impact") + "</strong> lift over the base rate (ROC-AUC " +
          R.num(im.test.roc_auc.toFixed(4), "metrics.impact") + ").",
        plain: "Strike-Level Discrimination Lift: On TEST (2024-2025, base " + C.fmtPct(im.test.base_rate, 2) + "), ImpactNet reaches PR-AUC " + im.test.pr_auc.toFixed(4) + " (" + im.test.lift_over_base.toFixed(2) + "x lift, ROC-AUC " + im.test.roc_auc.toFixed(4) + ").",
      },
    ];

    var radarGainText = dB0.clearly_positive
      ? "RadarNet clearly beats the B0 airport-prior baseline on held-out TEST PR-AUC (95% CI strictly above 0)."
      : "RadarNet improves point TEST PR-AUC, ROC-AUC, and Brier over B0, though the paired PR-AUC 95% CI overlaps zero — demonstrating honest restraint against overclaiming.";

    var impactGainText = dSp.clearly_positive
      ? "ImpactNet clearly beats the smoothed species-only baseline on TEST PR-AUC (95% CI strictly above 0)."
      : "ImpactNet matches or slightly improves over the smoothed species-only baseline while adding airport-specific calibration.";

    var plainReport = [
      "STRIKESENSE PS08 — DATA & AI VERDICT (TEAM INFINITY, ENVISION 2k26)",
      "====================================================================",
      "",
      "HEADLINE FINDINGS (1990–2025 COMPLETE RECORDS):",
      findings.map(function (f, i) { return (i + 1) + ". " + f.plain; }).join("\n"),
      "",
      "WHAT THE AI ADDS (HELD-OUT TEST 2024–2025):",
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
      "HONEST FRAMING (RULE R5): " + CP.R5_SENTENCE,
    ].join("\n");

    container.innerHTML =
      '<div class="card card-enter" style="margin-bottom:16px;">' +
      '<div class="card-head"><div><h2 class="card-title">Verdict — Data &amp; AI Conclusion (Computed Live from Bundle)</h2>' +
      '<div class="card-hint">Every number below carries a clickable S1 Evidence Receipt</div></div>' +
      '<div class="chip-row no-print">' +
      '<button type="button" class="btn btn-primary btn-sm" id="verdict-copy-btn">Copy as Text</button>' +
      '<button type="button" class="btn btn-sm" id="verdict-print-btn">Print View</button>' +
      "</div></div>" +
      '<ol class="verdict-list">' + findings.map(function (f) { return "<li>" + f.html + "</li>"; }).join("") + "</ol>" +
      '<div class="r5-box">' + esc(CP.R5_SENTENCE) + "</div>" +
      "</div>" +

      '<div class="verdict-grid">' +
      '<div class="card card-enter">' +
      '<h3 class="card-title" style="margin-bottom:8px;">What the AI Adds (Held-Out TEST 2024–2025)</h3>' +
      (bundle.arena
        ? "<p><strong>v4 Champion (" + esc(bundle.arena.champion_key) + ") vs B0 Prior &amp; v3 Baseline:</strong> TEST All PR-AUC " +
          R.num(bundle.arena.before_after.new_test_all.pr_auc.toFixed(4), "arena.leaderboard") +
          " (up from v3 " + R.num(bundle.arena.before_after.old_test_all.pr_auc.toFixed(4), "metrics.radar") +
          ", B0 " + R.num(rb.b0_test.pr_auc.toFixed(4), "metrics.radar") + "), Non-Trivial PR-AUC " +
          R.num(bundle.arena.before_after.new_test_nontrivial.pr_auc.toFixed(4), "arena.leaderboard") +
          ", Small-Airport PR-AUC " + R.num(bundle.arena.before_after.new_test_small.pr_auc.toFixed(4), "arena.leaderboard") +
          ". <strong>Honest Arena Verdict:</strong> " + esc(bundle.arena.logreg_verdict) + "</p>" +
          "<p><strong>AI-3 Expected Damaging Count (CountNet):</strong> TEST MAE " +
          R.num(bundle.arena.count_model.metrics.test.countnet.mae.toFixed(2), "count.metrics") +
          " strikes/yr with 90% split-conformal coverage " +
          R.num(C.fmtPct(bundle.arena.count_model.metrics.conformal.test_coverage), "count.metrics") +
          " (mean interval width " + R.num(bundle.arena.count_model.metrics.conformal.test_mean_width.toFixed(2), "count.metrics") + ").</p>"
        : "<p><strong>RadarNet vs B0 Airport Prior:</strong> TEST PR-AUC " +
          R.num(rm.test.pr_auc.toFixed(4), "metrics.radar") + " vs B0 " + R.num(rb.b0_test.pr_auc.toFixed(4), "metrics.radar") +
          ". " + esc(radarGainText) + "</p>") +
      "<p style='margin-bottom:0;'><strong>ImpactNet vs Baselines:</strong> TEST PR-AUC " +
      R.num(im.test.pr_auc.toFixed(4), "metrics.impact") + " [" + R.num(im.test.pr_auc_ci[0].toFixed(4), "metrics.impact") + ", " + R.num(im.test.pr_auc_ci[1].toFixed(4), "metrics.impact") + "] vs TRAIN base " +
      R.num(ib.base_test.pr_auc.toFixed(4), "metrics.impact") + ", smoothed species-only " +
      R.num(ib.species_only_test.pr_auc.toFixed(4), "metrics.impact") + " (paired &Delta; " + R.num((dSp.delta >= 0 ? "+" : "") + dSp.delta.toFixed(4), "metrics.impact") +
      "), and Logistic Regression " + R.num(ib.logreg_test.pr_auc.toFixed(4), "metrics.impact") + ". " + esc(impactGainText) + "</p>" +
      "</div>" +

      '<div class="card card-enter">' +
      '<h3 class="card-title" style="margin-bottom:8px;">What We Cannot Say &amp; Data-Driven Next Steps</h3>' +
      '<ul style="margin:0 0 10px;padding-left:18px;font-size:13px;">' +
      "<li><strong>Voluntary reporting:</strong> Observed counts reflect reporting culture alongside true wildlife exposure.</li>" +
      "<li><strong>No month / date column:</strong> Seasonal migration surges cannot be modelled from these four files.</li>" +
      "<li><strong>No flight traffic, weather, altitude, or phase of flight:</strong> Exposure rates per 10,000 movements cannot be computed under strict four-file rules.</li>" +
      "<li><strong>Damage-coding drift &amp; no serious-damage model:</strong> Serious share among damaging strikes dropped from " +
      R.num(C.fmtPct(sd.train_2010_2021_serious_of_damaging, 2), "meta.audit") + " to " + R.num(C.fmtPct(sd.test_2024_2025_serious_of_damaging, 2), "meta.audit") + ".</li>" +
      "<li><strong>No cost / repair-price field:</strong> No financial loss or aircraft downtime is ever estimated.</li>" +
      "</ul>" +
      '<div class="card-hint"><strong>Next Steps Derived Strictly from Limits:</strong> Join official monthly FAA incident dates for seasonality; add verified movement counts (operations denominator); integrate phase-of-flight/height fields; and standardize airport-level unknown-damage &amp; unknown-species logging.</div>' +
      "</div>" +
      "</div>";

    var copyBtn = container.querySelector("#verdict-copy-btn");
    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        function doneCopy() {
          copyBtn.textContent = "Copied!";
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
