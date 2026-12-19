/* ==========================================================================
   StrikeSense PS08 — Hand-Drawn Responsive SVG Charts (docs/js/charts.js)
   Zero CDN / zero external charting libraries; accessible titles & summaries.
   ========================================================================== */
(function (root) {
  "use strict";

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function fmtInt(n) {
    return Math.round(Number(n) || 0).toLocaleString("en-US");
  }

  function fmtPct(v, d) {
    return (v === null || v === undefined || isNaN(v)) ? "\u2014" : (v * 100).toFixed(d === undefined ? 1 : d) + "%";
  }

  /* 1. Dashboard Trend Chart: Annual Reports (Bars) + Damaging Share of Known (Line) */
  function renderTrendSVG(trend) {
    if (!trend || trend.length === 0) return "";
    var W = 620, H = 250, ml = 48, mr = 46, mt = 20, mb = 34;
    var pw = W - ml - mr, ph = H - mt - mb;
    var maxRep = 1, maxShare = 0.05;
    for (var i = 0; i < trend.length; i++) {
      if (trend[i].reports > maxRep) maxRep = trend[i].reports;
      if (trend[i].dmgShare !== null && trend[i].dmgShare > maxShare) maxShare = trend[i].dmgShare;
    }
    maxShare = Math.min(1.0, Math.max(0.25, maxShare * 1.15));

    var n = trend.length;
    var slot = pw / Math.max(1, n);
    var barW = Math.max(3, Math.min(18, slot * 0.72));

    var svg = ['<svg class="chart-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Annual strike reports and damaging share trend">'];

    // Horizontal gridlines
    for (var g = 0; g <= 4; g++) {
      var gy = mt + ph * (1 - g / 4);
      svg.push('<line x1="' + ml + '" y1="' + gy.toFixed(1) + '" x2="' + (W - mr) + '" y2="' + gy.toFixed(1) + '" stroke="rgba(255,255,255,0.12)" stroke-dasharray="3,3"/>');
      svg.push('<text x="' + (ml - 6) + '" y="' + (gy + 4).toFixed(1) + '" text-anchor="end" fill="#A7C0E0" font-size="10">' + fmtInt((maxRep * g) / 4) + '</text>');
      svg.push('<text x="' + (W - mr + 6) + '" y="' + (gy + 4).toFixed(1) + '" text-anchor="start" fill="#FFB86B" font-size="10">' + ((maxShare * g * 100) / 4).toFixed(0) + '%</text>');
    }

    var linePts = [];
    var x2020 = null, x2026 = null;
    for (var j = 0; j < n; j++) {
      var d = trend[j];
      var cx = ml + (j + 0.5) * slot;
      var bh = (d.reports / maxRep) * ph;
      var by = mt + ph - bh;
      var fill = d.isPartial ? "#E69F00" : "#56B4E9";
      svg.push(
        '<rect x="' + (cx - barW / 2).toFixed(1) + '" y="' + by.toFixed(1) + '" width="' + barW.toFixed(1) +
        '" height="' + Math.max(0.5, bh).toFixed(1) + '" rx="2" fill="' + fill + '" opacity="' + (d.isPartial ? "0.85" : "0.72") + '">' +
        '<title>' + d.year + (d.isPartial ? " (partial)" : "") + ": " + fmtInt(d.reports) + " reports, damaging share " + fmtPct(d.dmgShare) + "</title></rect>"
      );
      if (d.dmgShare !== null && !d.isPartial) {
        var ly = mt + ph - (d.dmgShare / maxShare) * ph;
        linePts.push(cx.toFixed(1) + "," + ly.toFixed(1));
      }
      if (d.year === 2020) x2020 = cx;
      if (d.year === 2026) x2026 = cx;

      // X-axis tick labels every ~5 years
      if (j === 0 || j === n - 1 || d.year % 5 === 0) {
        svg.push('<text x="' + cx.toFixed(1) + '" y="' + (H - 12) + '" text-anchor="middle" fill="#CFE0F7" font-size="10">' + d.year + '</text>');
      }
    }

    if (linePts.length > 1) {
      svg.push('<polyline fill="none" stroke="#E69F00" stroke-width="2.4" points="' + linePts.join(" ") + '"/>');
    }

    if (x2020 !== null) {
      svg.push('<line x1="' + x2020.toFixed(1) + '" y1="' + mt + '" x2="' + x2020.toFixed(1) + '" y2="' + (mt + ph) + '" stroke="#D55E00" stroke-width="1.2" stroke-dasharray="4,3"/>');
      svg.push('<text x="' + (x2020 - 4).toFixed(1) + '" y="' + (mt + 11) + '" text-anchor="end" fill="#FFC6A5" font-size="10" font-weight="700">2020 dip</text>');
    }
    if (x2026 !== null) {
      svg.push('<text x="' + x2026.toFixed(1) + '" y="' + (mt + 11) + '" text-anchor="end" fill="#FFE4A3" font-size="10" font-weight="700">2026 partial</text>');
    }

    svg.push('<text x="' + ml + '" y="12" fill="#56B4E9" font-size="10" font-weight="700">\u25A0 Reports (left)</text>');
    svg.push('<text x="' + (W - mr) + '" y="12" text-anchor="end" fill="#E69F00" font-size="10" font-weight="700">\u2014 Damaging % of known (right)</text>');
    svg.push("</svg>");
    return svg.join("");
  }

  /* 2. Species Groups: Damaging Share Horizontal Bars with Wilson 95% CIs (n_known >= 20) */
  function renderSpeciesBarsSVG(groups) {
    var vis = (groups || []).filter(function (g) { return g.known >= 20; });
    vis.sort(function (a, b) { return b.reports - a.reports; });
    if (vis.length === 0) return "";
    var rowH = 24, mt = 14, mb = 26, ml = 118, mr = 64;
    var W = 580, H = mt + mb + vis.length * rowH;
    var pw = W - ml - mr;
    var maxX = 0.1;
    for (var i = 0; i < vis.length; i++) {
      if (vis[i].ciHi > maxX) maxX = vis[i].ciHi;
    }
    maxX = Math.min(1.0, maxX * 1.15);

    var svg = ['<svg class="chart-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Damaging share by species group with 95 percent Wilson intervals">'];
    for (var g = 0; g <= 4; g++) {
      var gx = ml + (pw * g) / 4;
      svg.push('<line x1="' + gx.toFixed(1) + '" y1="' + mt + '" x2="' + gx.toFixed(1) + '" y2="' + (H - mb) + '" stroke="rgba(255,255,255,0.11)" stroke-dasharray="2,3"/>');
      svg.push('<text x="' + gx.toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" fill="#A7C0E0" font-size="10">' + ((maxX * g * 100) / 4).toFixed(0) + '%</text>');
    }
    for (var j = 0; j < vis.length; j++) {
      var r = vis[j];
      var y = mt + j * rowH + 4;
      var bw = (r.dmgShare / maxX) * pw;
      var xLo = ml + (r.ciLo / maxX) * pw;
      var xHi = ml + (r.ciHi / maxX) * pw;
      var cy = y + 8;
      var col = r.dmgShare >= 0.35 ? "#D55E00" : (r.dmgShare >= 0.15 ? "#E69F00" : "#56B4E9");
      svg.push('<text x="' + (ml - 8) + '" y="' + (cy + 4) + '" text-anchor="end" fill="#F4F8FF" font-size="11">' + esc(r.name) + '</text>');
      svg.push(
        '<rect x="' + ml + '" y="' + y + '" width="' + Math.max(1.5, bw).toFixed(1) + '" height="16" rx="3" fill="' + col + '" opacity="0.82">' +
        '<title>' + esc(r.name) + ": " + fmtPct(r.dmgShare) + " (95% CI " + fmtPct(r.ciLo) + "–" + fmtPct(r.ciHi) + "), known n=" + fmtInt(r.known) + ", unknown dmg=" + fmtPct(r.unkShare) + "</title></rect>"
      );
      // Wilson 95% whisker
      svg.push('<line x1="' + xLo.toFixed(1) + '" y1="' + cy + '" x2="' + xHi.toFixed(1) + '" y2="' + cy + '" stroke="#FFFFFF" stroke-width="1.6"/>');
      svg.push('<line x1="' + xLo.toFixed(1) + '" y1="' + (cy - 4) + '" x2="' + xLo.toFixed(1) + '" y2="' + (cy + 4) + '" stroke="#FFFFFF" stroke-width="1.4"/>');
      svg.push('<line x1="' + xHi.toFixed(1) + '" y1="' + (cy - 4) + '" x2="' + xHi.toFixed(1) + '" y2="' + (cy + 4) + '" stroke="#FFFFFF" stroke-width="1.4"/>');
      svg.push('<text x="' + (xHi + 6).toFixed(1) + '" y="' + (cy + 4) + '" fill="#CFE0F7" font-size="10">' + fmtPct(r.dmgShare) + '</text>');
    }
    svg.push("</svg>");
    return svg.join("");
  }

  /* 3. Severity Mix Stacked Horizontal Bars per Era */
  function renderSeverityMixSVG(severityByEra) {
    if (!severityByEra || severityByEra.length === 0) return "";
    /* LAYOUT CONSTANT, NOT DATA */
    var COLORS = { N: "#009E73", M: "#F0E442", "M?": "#E69F00", S: "#D55E00", D: "#CC79A7", U: "#7C92B0" };
    var W = 560, rowH = 44, mt = 30, mb = 14, ml = 104, mr = 16;
    var H = mt + mb + severityByEra.length * rowH;
    var pw = W - ml - mr;
    var svg = ['<svg class="chart-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Severity mix stacked share per era">'];

    // Legend row
    var codes = ["N", "M", "M?", "S", "D", "U"];
    for (var lc = 0; lc < codes.length; lc++) {
      var lx = ml + lc * 72;
      svg.push('<rect x="' + lx + '" y="6" width="11" height="11" rx="2" fill="' + COLORS[codes[lc]] + '"/>');
      svg.push('<text x="' + (lx + 15) + '" y="15" fill="#CFE0F7" font-size="10" font-weight="700">' + codes[lc] + '</text>');
    }

    for (var i = 0; i < severityByEra.length; i++) {
      var era = severityByEra[i];
      var y = mt + i * rowH + 6;
      svg.push('<text x="' + (ml - 8) + '" y="' + (y + 18) + '" text-anchor="end" fill="#F4F8FF" font-size="11" font-weight="700">' + esc(era.era) + '</text>');
      var curX = ml;
      for (var j = 0; j < era.breakdown.length; j++) {
        var b = era.breakdown[j];
        var sw = b.share * pw;
        if (sw <= 0.2) continue;
        svg.push(
          '<rect x="' + curX.toFixed(1) + '" y="' + y + '" width="' + sw.toFixed(1) + '" height="26" fill="' + COLORS[b.code] + '">' +
          '<title>' + esc(era.era) + " · " + b.code + ": " + fmtPct(b.share) + " (" + fmtInt(b.count) + ")</title></rect>"
        );
        if (sw >= 34) {
          var txtCol = (b.code === "M" || b.code === "M?") ? "#0B1B33" : "#FFFFFF";
          svg.push('<text x="' + (curX + sw / 2).toFixed(1) + '" y="' + (y + 17) + '" text-anchor="middle" fill="' + txtCol + '" font-size="10" font-weight="700">' + (b.share * 100).toFixed(0) + '%</text>');
        }
        curX += sw;
      }
    }
    svg.push("</svg>");
    return svg.join("");
  }

  /* 4. Semicircle Animated Gauge (Radar & Simulator) */
  function renderGaugeSVG(prob, band, labelText) {
    var p = Math.max(0, Math.min(1, prob || 0));
    var col = band === "HIGH" ? "#D55E00" : (band === "MODERATE" ? "#E69F00" : "#009E73");
    var cx = 120, cy = 112, r = 86;
    var angle = Math.PI * (1 - p); // PI (left) -> 0 (right)
    var nx = cx + Math.cos(angle) * (r - 12);
    var ny = cy - Math.sin(angle) * (r - 12);
    var circ = Math.PI * r;
    var dash = (p * circ).toFixed(1);

    return (
      '<svg width="240" height="132" viewBox="0 0 240 132" role="img" aria-label="Probability gauge ' + fmtPct(p) + '">' +
      '<path d="M 34 112 A 86 86 0 0 1 206 112" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="16" stroke-linecap="round"/>' +
      '<path d="M 34 112 A 86 86 0 0 1 206 112" fill="none" stroke="' + col + '" stroke-width="16" stroke-linecap="round" stroke-dasharray="' + dash + ' ' + circ.toFixed(1) + '"/>' +
      '<line x1="' + cx + '" y1="' + cy + '" x2="' + nx.toFixed(1) + '" y2="' + ny.toFixed(1) + '" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="6" fill="#FFFFFF"/>' +
      '<text x="30" y="128" fill="#A7C0E0" font-size="10">0%</text>' +
      '<text x="120" y="18" text-anchor="middle" fill="#A7C0E0" font-size="10">' + esc(labelText || "Calibrated Probability") + '</text>' +
      '<text x="208" y="128" text-anchor="end" fill="#A7C0E0" font-size="10">100%</text>' +
      "</svg>"
    );
  }

  /* 5. Diverging Occlusion Bars (Radar "Why" section) */
  function renderOcclusionSVG(items) {
    if (!items || items.length === 0) return "";
    var W = 520, rowH = 30, mt = 14, mb = 22, ml = 128, mr = 64;
    var H = mt + mb + items.length * rowH;
    var pw = W - ml - mr;
    var mid = ml + pw / 2;
    var maxAbs = 0.04;
    for (var i = 0; i < items.length; i++) {
      if (Math.abs(items[i].delta) > maxAbs) maxAbs = Math.abs(items[i].delta);
    }
    var svg = ['<svg class="chart-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Feature family occlusion contributions">'];
    svg.push('<line x1="' + mid.toFixed(1) + '" y1="' + mt + '" x2="' + mid.toFixed(1) + '" y2="' + (H - mb) + '" stroke="rgba(255,255,255,0.45)" stroke-width="1.2"/>');
    for (var j = 0; j < items.length; j++) {
      var it = items[j];
      var y = mt + j * rowH + 6;
      var bw = (Math.abs(it.delta) / maxAbs) * (pw / 2 - 4);
      var bx = it.delta >= 0 ? mid : (mid - bw);
      var col = it.delta >= 0 ? "#D55E00" : "#009E73";
      var cleanD = Math.abs(it.delta) < 0.0005 ? 0 : it.delta;
      var sign = cleanD > 0 ? "+" : "";
      svg.push('<text x="' + (ml - 8) + '" y="' + (y + 13) + '" text-anchor="end" fill="#F4F8FF" font-size="11">' + esc(it.family) + '</text>');
      svg.push('<rect x="' + bx.toFixed(1) + '" y="' + y + '" width="' + Math.max(2, bw).toFixed(1) + '" height="18" rx="3" fill="' + col + '"/>');
      var tx = it.delta >= 0 ? (bx + bw + 5) : (bx - 5);
      var ta = it.delta >= 0 ? "start" : "end";
      svg.push('<text x="' + tx.toFixed(1) + '" y="' + (y + 13) + '" text-anchor="' + ta + '" fill="#CFE0F7" font-size="10" font-weight="700">' + sign + (cleanD * 100).toFixed(1) + ' pp</text>');
    }
    svg.push('<text x="' + (mid - 8) + '" y="' + (H - 4) + '" text-anchor="end" fill="#7CFFD4" font-size="10">\u2190 Lower risk</text>');
    svg.push('<text x="' + (mid + 8) + '" y="' + (H - 4) + '" text-anchor="start" fill="#FFC6A5" font-size="10">Higher risk \u2192</text>');
    svg.push("</svg>");
    return svg.join("");
  }

  /* 6. Airport Yearly History Mini Chart (Reports + Damaging + Highlighted Year) */
  function renderAirportHistorySVG(yearly, highlightYear) {
    if (!yearly || yearly.length === 0) return "";
    var W = 540, H = 175, ml = 40, mr = 14, mt = 14, mb = 28;
    var pw = W - ml - mr, ph = H - mt - mb;
    var maxR = 1;
    for (var i = 0; i < yearly.length; i++) {
      if (yearly[i].reports > maxR) maxR = yearly[i].reports;
    }
    var n = yearly.length;
    var slot = pw / Math.max(1, n);
    var bw = Math.max(3, Math.min(14, slot * 0.72));
    var svg = ['<svg class="chart-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Airport annual reports and damaging strikes">'];
    svg.push('<text x="' + (ml - 6) + '" y="' + (mt + 6) + '" text-anchor="end" fill="#A7C0E0" font-size="9">' + fmtInt(maxR) + '</text>');
    svg.push('<text x="' + (ml - 6) + '" y="' + (mt + ph) + '" text-anchor="end" fill="#A7C0E0" font-size="9">0</text>');
    for (var j = 0; j < n; j++) {
      var d = yearly[j];
      var cx = ml + (j + 0.5) * slot;
      var rh = (d.reports / maxR) * ph;
      var dh = (d.damaging / maxR) * ph;
      svg.push('<rect x="' + (cx - bw / 2).toFixed(1) + '" y="' + (mt + ph - rh).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(0.5, rh).toFixed(1) + '" fill="#56B4E9" opacity="0.45"><title>' + d.year + ": " + fmtInt(d.reports) + " reports, " + fmtInt(d.damaging) + " damaging</title></rect>");
      if (d.damaging > 0) {
        svg.push('<rect x="' + (cx - bw / 2).toFixed(1) + '" y="' + (mt + ph - dh).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(1.5, dh).toFixed(1) + '" fill="#D55E00"/>');
      }
      if (highlightYear && d.year === highlightYear) {
        svg.push('<line x1="' + cx.toFixed(1) + '" y1="' + mt + '" x2="' + cx.toFixed(1) + '" y2="' + (mt + ph) + '" stroke="#F0E442" stroke-width="2" stroke-dasharray="3,2"/>');
      }
      if (j === 0 || j === n - 1 || d.year % 5 === 0) {
        svg.push('<text x="' + cx.toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" fill="#CFE0F7" font-size="9">' + d.year + '</text>');
      }
    }
    svg.push("</svg>");
    return svg.join("");
  }

  /* 7. Multi-Curve Loss Chart (About & Training Lab) */
  function renderLossCurvesSVG(curves, title) {
    if (!curves || curves.length === 0) return "";
    var W = 500, H = 190, ml = 46, mr = 16, mt = 18, mb = 28;
    var pw = W - ml - mr, ph = H - mt - mb;
    var maxE = 1, maxL = 0.01, minL = 10;
    for (var c = 0; c < curves.length; c++) {
      var arr = curves[c].loss || [];
      if (arr.length > maxE) maxE = arr.length;
      for (var k = 0; k < arr.length; k++) {
        if (arr[k] > maxL) maxL = arr[k];
        if (arr[k] < minL) minL = arr[k];
      }
    }
    if (minL >= maxL) minL = 0;
    var pad = (maxL - minL) * 0.1 || 0.05;
    maxL += pad;
    minL = Math.max(0, minL - pad);
    var colors = ["#56B4E9", "#009E73", "#E69F00", "#D55E00", "#CC79A7"];
    var svg = ['<svg class="chart-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(title || "Training loss curve") + '">'];
    svg.push('<text x="' + (ml - 6) + '" y="' + (mt + 6) + '" text-anchor="end" fill="#A7C0E0" font-size="9">' + maxL.toFixed(2) + '</text>');
    svg.push('<text x="' + (ml - 6) + '" y="' + (mt + ph) + '" text-anchor="end" fill="#A7C0E0" font-size="9">' + minL.toFixed(2) + '</text>');
    for (var ci = 0; ci < curves.length; ci++) {
      var loss = curves[ci].loss || [];
      if (loss.length < 2) continue;
      var pts = [];
      for (var e = 0; e < loss.length; e++) {
        var x = ml + (e / Math.max(1, maxE - 1)) * pw;
        var y = mt + ph - ((loss[e] - minL) / (maxL - minL)) * ph;
        pts.push(x.toFixed(1) + "," + y.toFixed(1));
      }
      svg.push('<polyline fill="none" stroke="' + colors[ci % colors.length] + '" stroke-width="2" points="' + pts.join(" ") + '"/>');
    }
    svg.push('<text x="' + (ml + pw / 2) + '" y="' + (H - 6) + '" text-anchor="middle" fill="#CFE0F7" font-size="10">Epoch (1 to ' + maxE + ')</text>');
    svg.push("</svg>");
    return svg.join("");
  }

  root.StrikeCharts = {
    fmtInt: fmtInt,
    fmtPct: fmtPct,
    renderTrendSVG: renderTrendSVG,
    renderSpeciesBarsSVG: renderSpeciesBarsSVG,
    renderSeverityMixSVG: renderSeverityMixSVG,
    renderGaugeSVG: renderGaugeSVG,
    renderOcclusionSVG: renderOcclusionSVG,
    renderAirportHistorySVG: renderAirportHistorySVG,
    renderLossCurvesSVG: renderLossCurvesSVG,
  };
})(window);
