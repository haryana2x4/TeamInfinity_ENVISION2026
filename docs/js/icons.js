/* ==========================================================================
   StrikeSense PS08 (v6 FIELD GUIDE x FLIGHT DECK) — Unified SVG Icon & Plate Library
   LAYOUT CONSTANT, NOT DATA — Single 24x24 grid, 1.75px stroke-width icons,
   15 code-drawn wildlife silhouettes, non-color pattern fills, compass rose.
   Zero external images (Rule R3).
   ========================================================================== */
(function (root) {
  "use strict";

  /* LAYOUT CONSTANT, NOT DATA — Unified 24px icon set (1.75px stroke) */
  var UI_ICONS = {
    brand: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 14c3.5-5 7-4 9-1 2-4 5.5-5 9-2"/><circle cx="12" cy="18" r="2"/></svg>',
    year: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="17" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="16" y1="2" x2="16" y2="6"/></svg>',
    state: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    species: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 4c-6 .3-11 4-13.5 9.5L4 20l6.5-2.5C16 15 19.7 10 20 4z"/><line x1="4" y1="20" x2="14" y2="10"/></svg>',
    damage: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6l8-3z"/></svg>',
    play: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="6,4 20,12 6,20"/></svg>',
    stop: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1"/></svg>',
    sliders: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="7" x2="20" y2="7"/><circle cx="9" cy="7" r="2.5"/><line x1="4" y1="17" x2="20" y2="17"/><circle cx="15" cy="17" r="2.5"/></svg>',
    chart: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="20" x2="20" y2="20"/><rect x="5" y="12" width="3" height="8"/><rect x="10.5" y="7" width="3" height="13"/><rect x="16" y="4" width="3" height="16"/></svg>',
    sky: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 13c3-4 6-3 9 0 3-4 6-4 9-1"/><path d="M5 18c2.5-2.5 5-2 7 0 2.5-2.5 5-2.5 7-.5"/></svg>',
    table: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="10" x2="9" y2="20"/></svg>',
    sun: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><line x1="12" y1="2" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="4.9" y1="4.9" x2="7.1" y2="7.1"/><line x1="16.9" y1="16.9" x2="19.1" y2="19.1"/><line x1="2" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="22" y2="12"/><line x1="4.9" y1="19.1" x2="7.1" y2="16.9"/><line x1="16.9" y1="7.1" x2="19.1" y2="4.9"/></svg>',
    moon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/></svg>',
    receipt: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3h14v18l-2.5-1.5L14 21l-2-1.5L10 21l-2.5-1.5L5 21V3z"/><line x1="8" y1="8" x2="16" y2="8"/><line x1="8" y1="12" x2="14" y2="12"/></svg>',
    calm: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h18"/><path d="M6 16h12"/><path d="M9 8h6"/></svg>',
    chevron: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>',
    info: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><line x1="12" y1="11" x2="12" y2="16"/><circle cx="12" cy="7.5" r="0.8" fill="currentColor"/></svg>',
    radar: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><line x1="12" y1="12" x2="18" y2="6"/></svg>',
    compare: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="4" rx="1"/><rect x="3" y="11" width="18" height="4" rx="1"/><rect x="3" y="17" width="12" height="3" rx="1"/></svg>',
    compass: '<svg width="56" height="56" viewBox="0 0 64 64" fill="none" aria-hidden="true"><circle cx="32" cy="32" r="24" stroke="currentColor" stroke-width="1.2" stroke-dasharray="2,3" opacity="0.65"/><circle cx="32" cy="32" r="16" stroke="currentColor" stroke-width="1" opacity="0.45"/><polygon points="32,8 36,28 32,24 28,28" fill="currentColor"/><polygon points="32,56 36,36 32,40 28,36" stroke="currentColor" stroke-width="1.2" fill="none"/><polygon points="56,32 36,28 40,32 36,36" stroke="currentColor" stroke-width="1.2" fill="none"/><polygon points="8,32 28,28 24,32 28,36" stroke="currentColor" stroke-width="1.2" fill="none"/><circle cx="32" cy="32" r="2.5" fill="currentColor"/><text x="32" y="6" text-anchor="middle" fill="currentColor" font-size="8" font-weight="700" font-family="ui-monospace,monospace">N</text><text x="61" y="34.5" text-anchor="middle" fill="currentColor" font-size="7" font-family="ui-monospace,monospace">E</text><text x="32" y="63" text-anchor="middle" fill="currentColor" font-size="7" font-family="ui-monospace,monospace">S</text><text x="3" y="34.5" text-anchor="middle" fill="currentColor" font-size="7" font-family="ui-monospace,monospace">W</text></svg>',
  };

  /* LAYOUT CONSTANT, NOT DATA — Plumage tokens & non-color pattern codes for all 15 species groups */
  var SPECIES_PLATES = {
    "Gulls": { token: "var(--pl-gulls)", pat: "diag", label: "Gull", path: "M6 22 Q18 11 30 19 Q41 9 56 15 Q43 18 33 23 Q20 20 6 22 Z M30 22 L27 29 M34 22 L37 29" },
    "Waterfowl": { token: "var(--pl-waterfowl)", pat: "waves", label: "Goose / Duck", path: "M10 26 C18 28 36 28 44 21 C47 16 46 11 52 10 L58 11 L52 13 C50 18 49 23 43 27 C34 31 18 31 10 26 Z M20 20 Q30 12 42 18" },
    "Raptors": { token: "var(--pl-raptors)", pat: "cross", label: "Hawk / Eagle", path: "M4 16 Q18 8 31 17 Q44 8 60 16 Q47 20 35 23 L32 32 L29 23 Q17 20 4 16 Z" },
    "Vultures": { token: "var(--pl-vultures)", pat: "hatch", label: "Vulture", path: "M5 13 Q20 18 32 23 Q44 18 59 13 Q46 24 34 27 L32 33 L30 27 Q18 24 5 13 Z" },
    "Doves/Pigeons": { token: "var(--pl-doves)", pat: "dots", label: "Dove", path: "M14 27 Q22 14 36 16 Q44 12 48 15 L52 17 L47 18 Q44 26 32 28 L12 31 Z" },
    "Swallows/Swifts": { token: "var(--pl-swallows)", pat: "chev", label: "Swallow", path: "M7 18 Q20 12 31 19 Q42 12 56 17 Q43 21 34 23 L26 32 L30 25 L22 31 L27 22 Q17 21 7 18 Z" },
    "Songbirds": { token: "var(--pl-songbirds)", pat: "dots", label: "Songbird", path: "M16 26 Q24 16 37 18 Q43 13 48 16 L53 17 L48 19 Q44 27 31 28 L17 31 Z M32 28 L30 34 M37 28 L39 34" },
    "Shorebirds": { token: "var(--pl-shorebirds)", pat: "horiz", label: "Shorebird", path: "M16 22 Q28 15 41 18 L57 17 L41 21 Q32 25 20 25 Z M28 24 L26 36 M35 24 L38 36" },
    "Herons/Cranes": { token: "var(--pl-herons)", pat: "vert", label: "Heron", path: "M12 24 Q24 18 36 21 Q41 13 46 11 L58 11 L47 14 Q43 21 35 25 L12 26 Z M26 25 L23 37 M32 25 L36 37" },
    "Other birds": { token: "var(--pl-other-birds)", pat: "diag", label: "Avian", path: "M10 23 Q22 13 33 20 Q43 13 54 19 Q42 23 32 25 Q21 25 10 23 Z" },
    "Unknown bird": { token: "var(--pl-unknown-bird)", pat: "fog", label: "Unidentified", path: "M11 22 Q22 14 32 20 Q42 14 53 20 Q42 24 32 24 Q22 24 11 22 Z" },
    "Bats": { token: "var(--pl-bats)", pat: "cross", label: "Bat", path: "M6 16 Q16 12 24 19 Q29 14 32 18 Q35 14 40 19 Q48 12 58 16 Q50 24 44 23 Q38 27 32 24 Q26 27 20 23 Q14 24 6 16 Z" },
    "Mammals": { token: "var(--pl-mammals)", pat: "horiz", label: "Mammal", path: "M14 23 Q26 19 42 20 L48 13 L53 15 L48 19 L45 25 L46 35 L42 35 L41 26 L22 26 L21 35 L17 35 L18 26 L13 24 Z" },
    "Reptiles": { token: "var(--pl-reptiles)", pat: "dots", label: "Reptile", path: "M12 26 Q24 15 40 18 Q48 20 54 24 L46 27 Q30 29 12 26 Z M20 27 L18 33 M38 27 L40 33" },
    "Other": { token: "var(--pl-other)", pat: "hatch", label: "Wildlife", path: "M16 24 A16 10 0 1 0 48 24 A16 10 0 1 0 16 24 Z" },
  };

  function patternDef(id, pat, color) {
    if (pat === "diag") {
      return '<pattern id="' + id + '" width="6" height="6" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse"><line x1="0" y1="0" x2="0" y2="6" stroke="' + color + '" stroke-width="1.4" opacity="0.24"/></pattern>';
    }
    if (pat === "waves") {
      return '<pattern id="' + id + '" width="10" height="6" patternUnits="userSpaceOnUse"><path d="M0 3 Q2.5 1 5 3 T10 3" fill="none" stroke="' + color + '" stroke-width="1.1" opacity="0.28"/></pattern>';
    }
    if (pat === "cross") {
      return '<pattern id="' + id + '" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M0 0 L7 7 M7 0 L0 7" stroke="' + color + '" stroke-width="0.9" opacity="0.22"/></pattern>';
    }
    if (pat === "dots") {
      return '<pattern id="' + id + '" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.1" fill="' + color + '" opacity="0.28"/></pattern>';
    }
    if (pat === "horiz") {
      return '<pattern id="' + id + '" width="6" height="5" patternUnits="userSpaceOnUse"><line x1="0" y1="2.5" x2="6" y2="2.5" stroke="' + color + '" stroke-width="1.1" opacity="0.25"/></pattern>';
    }
    if (pat === "vert") {
      return '<pattern id="' + id + '" width="5" height="6" patternUnits="userSpaceOnUse"><line x1="2.5" y1="0" x2="2.5" y2="6" stroke="' + color + '" stroke-width="1.1" opacity="0.25"/></pattern>';
    }
    if (pat === "chev") {
      return '<pattern id="' + id + '" width="8" height="6" patternUnits="userSpaceOnUse"><path d="M0 5 L4 1 L8 5" fill="none" stroke="' + color + '" stroke-width="1" opacity="0.25"/></pattern>';
    }
    if (pat === "fog") {
      return '<pattern id="' + id + '" width="10" height="6" patternUnits="userSpaceOnUse"><line x1="0" y1="3" x2="6" y2="3" stroke="' + color + '" stroke-width="1.2" stroke-dasharray="3,2" opacity="0.32"/></pattern>';
    }
    return '<pattern id="' + id + '" width="6" height="6" patternTransform="rotate(-45 0 0)" patternUnits="userSpaceOnUse"><line x1="0" y1="0" x2="0" y2="6" stroke="' + color + '" stroke-width="1.4" opacity="0.24"/></pattern>';
  }

  var patSeq = 0;
  function renderSpeciesSilhouette(groupName, sizeW, sizeH) {
    var spec = SPECIES_PLATES[groupName] || SPECIES_PLATES["Other birds"];
    var w = sizeW || 64;
    var h = sizeH || 40;
    var pid = "fgpat_" + (++patSeq);
    var col = spec.token;
    return (
      '<svg width="' + w + '" height="' + h + '" viewBox="0 0 64 40" aria-hidden="true">' +
      "<defs>" + patternDef(pid, spec.pat, col) + "</defs>" +
      '<rect x="1" y="1" width="62" height="38" rx="4" fill="url(#' + pid + ')"/>' +
      '<path d="' + spec.path + '" fill="' + col + '" stroke="' + col + '" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round"/>' +
      "</svg>"
    );
  }

  function renderWilsonBarSVG(p, lo, hi, colorToken) {
    var maxScale = 0.65;
    var clamp = function (v) { return Math.max(0, Math.min(1, (v || 0) / maxScale)); };
    var xLo = (clamp(lo) * 140 + 4).toFixed(1);
    var xHi = (clamp(hi) * 140 + 4).toFixed(1);
    var xP = (clamp(p) * 140 + 4).toFixed(1);
    var col = colorToken || "var(--accent)";
    return (
      '<svg width="100%" height="14" viewBox="0 0 148 14" aria-hidden="true">' +
      '<rect x="4" y="5.5" width="140" height="3" rx="1.5" fill="var(--border)"/>' +
      '<rect x="' + xLo + '" y="4" width="' + Math.max(3, (parseFloat(xHi) - parseFloat(xLo))).toFixed(1) + '" height="6" rx="2" fill="' + col + '" opacity="0.35"/>' +
      '<line x1="' + xLo + '" y1="7" x2="' + xHi + '" y2="7" stroke="' + col + '" stroke-width="1.75"/>' +
      '<circle cx="' + xP + '" cy="7" r="3.4" fill="' + col + '"/>' +
      "</svg>"
    );
  }

  function renderSparklineSVG(yearly, colorToken) {
    if (!yearly || yearly.length < 2) return "";
    var maxR = 1;
    for (var i = 0; i < yearly.length; i++) {
      if (yearly[i].reports > maxR) maxR = yearly[i].reports;
    }
    var pts = [];
    for (var j = 0; j < yearly.length; j++) {
      var x = (j / (yearly.length - 1)) * 68 + 2;
      var y = 21 - (yearly[j].reports / maxR) * 18;
      pts.push(x.toFixed(1) + "," + y.toFixed(1));
    }
    return (
      '<svg width="72" height="24" viewBox="0 0 72 24" aria-hidden="true">' +
      '<polyline class="svg-line-draw" pathLength="100" fill="none" stroke="' + (colorToken || "var(--accent)") + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" points="' + pts.join(" ") + '"/>' +
      "</svg>"
    );
  }

  root.StrikeIcons = {
    UI: UI_ICONS,
    PLATES: SPECIES_PLATES,
    renderSpeciesSilhouette: renderSpeciesSilhouette,
    renderWilsonBarSVG: renderWilsonBarSVG,
    renderSparklineSVG: renderSparklineSVG,
  };
})(window);
