/* ==========================================================================
   StrikeSense PS08 (v6 FIELD GUIDE x FLIGHT DECK) — Templated Copy & Care Layer
   LAYOUT CONSTANT, NOT DATA — zero typed-in statistics; obeys docs/VOICE.md.
   ========================================================================== */
(function (root) {
  "use strict";

  /* LAYOUT CONSTANT, NOT DATA — Mandatory Rule R5 honesty sentence */
  var R5_SENTENCE =
    "Estimate from voluntarily reported FAA strike records. Decision support only, not a guarantee.";

  /* LAYOUT CONSTANT, NOT DATA — Non-emoji band labels & quiet symbols */
  var BAND_META = {
    LOW: { icon: "\u25CF", label: "LOW", short: "Quiet historical log" },
    MODERATE: { icon: "\u25D0", label: "MODERATE", short: "Mixed historical log" },
    HIGH: { icon: "\u25B2", label: "HIGH", short: "Frequent damaging logs" },
  };

  /* LAYOUT CONSTANT, NOT DATA — Species plain names (silhouettes rendered via StrikeIcons) */
  var SPECIES_EMOJI = {
    "Gulls": "", "Waterfowl": "", "Raptors": "", "Vultures": "",
    "Doves/Pigeons": "", "Swallows/Swifts": "", "Songbirds": "", "Shorebirds": "",
    "Herons/Cranes": "", "Other birds": "", "Unknown bird": "",
    "Bats": "", "Mammals": "", "Reptiles": "", "Other": "",
  };

  /* LAYOUT CONSTANT, NOT DATA — Calm templated lines per band (values inserted by code) */
  var BAND_COPY = {
    LOW: [
      "Quiet historical log. RadarNet estimates a {p}% chance a damaging strike is reported at {airport} in {year}.",
      "Past records lean calm at {airport}: {p}% calibrated chance of a reported damaging strike in {year}.",
      "Low reported-damage signal ({p}%) for {airport} in {year}, built strictly from prior years.",
      "Historical strike records point to a lower reporting probability ({p}%) at {airport} in {year}.",
    ],
    MODERATE: [
      "Mixed historical log at {airport}. RadarNet estimates a {p}% chance a damaging strike is reported in {year}.",
      "Moderate signal ({p}%) for {airport} in {year}, reflecting both quiet and damaging prior years.",
      "Prior reports place {airport} in the middle band ({p}%) for reported damaging strikes in {year}.",
      "Watchful historical pattern at {airport}: {p}% calibrated chance a damaging strike is reported in {year}.",
    ],
    HIGH: [
      "Consistent prior damaging logs at {airport}. RadarNet estimates a {p}% chance a damaging strike is reported in {year}.",
      "Elevated historical reporting signal at {airport}: {p}% probability of a reported damaging strike in {year}.",
      "Frequent past damaging reports place {airport} ({year}) in the HIGH band at {p}%.",
      "Past records indicate a high probability ({p}%) of a reported damaging strike at {airport} in {year}.",
    ],
  };

  /* LAYOUT CONSTANT, NOT DATA — Kind empty states (what happened, why, one clear next step) */
  var EMPTY_COPY = {
    dashboard: [
      "No records match this combination of filters. Narrowing several fields at once left zero rows in the archive. Select Reset to restore the full 1990-2025 baseline.",
      "Zero rows remain under the active filters. Together, the selected year range, state, species, and damage choices have no matching reports. Select Reset to view all records again.",
      "Nothing in the FAA archive matches all active filters together. Clear one filter tag or select Reset to return to the full record.",
    ],
    radar: [
      "Select an airfield from the strip picker above to run live browser inference.",
      "Pick any tracked US airfield to explore its Time Machine backtest and live drivers.",
    ],
    simulator: [
      "Pick a wildlife species and an airfield to inspect ImpactNet's recorded-damage probability.",
      "Choose any species and airfield above to compare species risk against airport baseline.",
    ],
  };

  /* LAYOUT CONSTANT, NOT DATA — US 50 States + DC Tile Map Geometry (12x8) */
  var US_TILE_MAP = [
    { code: "AK", r: 1, c: 1 }, { code: "ME", r: 1, c: 12 },
    { code: "VT", r: 2, c: 11 }, { code: "NH", r: 2, c: 12 },
    { code: "WA", r: 3, c: 2 }, { code: "ID", r: 3, c: 3 }, { code: "MT", r: 3, c: 4 }, { code: "ND", r: 3, c: 5 },
    { code: "MN", r: 3, c: 6 }, { code: "WI", r: 3, c: 7 }, { code: "MI", r: 3, c: 8 }, { code: "NY", r: 3, c: 10 },
    { code: "MA", r: 3, c: 11 }, { code: "RI", r: 3, c: 12 },
    { code: "OR", r: 4, c: 2 }, { code: "NV", r: 4, c: 3 }, { code: "WY", r: 4, c: 4 }, { code: "SD", r: 4, c: 5 },
    { code: "IA", r: 4, c: 6 }, { code: "IL", r: 4, c: 7 }, { code: "IN", r: 4, c: 8 }, { code: "OH", r: 4, c: 9 },
    { code: "PA", r: 4, c: 10 }, { code: "NJ", r: 4, c: 11 }, { code: "CT", r: 4, c: 12 },
    { code: "CA", r: 5, c: 2 }, { code: "UT", r: 5, c: 3 }, { code: "CO", r: 5, c: 4 }, { code: "NE", r: 5, c: 5 },
    { code: "MO", r: 5, c: 6 }, { code: "KY", r: 5, c: 7 }, { code: "WV", r: 5, c: 8 }, { code: "VA", r: 5, c: 9 },
    { code: "MD", r: 5, c: 10 }, { code: "DE", r: 5, c: 11 }, { code: "DC", r: 5, c: 12 },
    { code: "AZ", r: 6, c: 3 }, { code: "NM", r: 6, c: 4 }, { code: "KS", r: 6, c: 5 }, { code: "AR", r: 6, c: 6 },
    { code: "TN", r: 6, c: 7 }, { code: "NC", r: 6, c: 8 }, { code: "SC", r: 6, c: 9 },
    { code: "OK", r: 7, c: 5 }, { code: "LA", r: 7, c: 6 }, { code: "MS", r: 7, c: 7 }, { code: "AL", r: 7, c: 8 },
    { code: "GA", r: 7, c: 9 },
    { code: "HI", r: 8, c: 1 }, { code: "TX", r: 8, c: 5 }, { code: "FL", r: 8, c: 10 },
  ];

  /* LAYOUT CONSTANT, NOT DATA */
  var TERRITORY_CODES = ["PR", "VI", "GU", "MP", "AS", "UM"];

  /* LAYOUT CONSTANT, NOT DATA — Damage code legend */
  var DAMAGE_LABELS = {
    N: "None (N)",
    M: "Minor (M)",
    "M?": "Uncertain Minor (M?)",
    S: "Substantial (S)",
    D: "Destroyed (D)",
    U: "Unknown / Blank (U)",
  };

  function fillTemplate(tpl, vars) {
    return tpl.replace(/\{(\w+)\}/g, function (_, k) {
      return vars[k] !== undefined ? String(vars[k]) : "";
    });
  }

  function pickBandLine(band, vars, seedInt) {
    var bank = BAND_COPY[band] || BAND_COPY.MODERATE;
    var idx = Math.abs(seedInt || 0) % bank.length;
    return fillTemplate(bank[idx], vars);
  }

  function pickEmptyLine(screen, idx) {
    var bank = EMPTY_COPY[screen] || EMPTY_COPY.dashboard;
    return bank[Math.abs(idx || 0) % bank.length];
  }

  /* Human-readable model names (never expose raw snake_case variable IDs in headings) */
  var MODEL_NAMES = {
    B2_logreg_v4: "Regularized Logistic v4",
    B2_logreg_20: "Logistic Baseline (20-feat)",
    MLP_v4_rich: "Neural Network v4",
    HGB_v4: "Gradient-Boosted Trees v4",
    Blend_v4: "Out-of-Fold Ensemble",
    B0_prior: "Historical Airport Prior",
    MLP_v3_20: "RadarNet v3 (5-MLP)",
    RadarNet_v3: "RadarNet v3",
    CountNet_v4: "Poisson CountNet v4",
  };

  function humanModelName(key) {
    return MODEL_NAMES[key] || String(key || "Champion Model").replace(/_/g, " ");
  }

  /* Clean editorial Title Case for ALL-CAPS FAA airport names */
  function titleCaseAirport(raw) {
    if (!raw) return "";
    var s = String(raw).trim();
    if (s !== s.toUpperCase()) return s;
    var EXPAND = {
      ARPT: "Airport", INTL: "Intl", RGNL: "Regional", MUNI: "Municipal",
      MEM: "Memorial", FLD: "Field", CO: "County", EXEC: "Executive",
      NATL: "National", AFB: "AFB", NAS: "NAS", US: "US", JFK: "JFK",
      LAX: "LAX", DFW: "DFW", DC: "DC", ST: "St.", FT: "Ft.",
    };
    return s.split(/(\s+|\/|-)/).map(function (tok) {
      if (!tok || /^(\s+|\/|-)$/.test(tok)) return tok;
      if (EXPAND[tok]) return EXPAND[tok];
      if (tok.length <= 2 && /^(OF|AT|IN|ON|BY|TO)$/.test(tok)) return tok.toLowerCase();
      return tok.charAt(0).toUpperCase() + tok.slice(1).toLowerCase();
    }).join("");
  }

  /* D5 Quiet Dedication Panel — sincere, balanced 2-column colophon, computed from bundle */
  function buildDedicationHtml(bundle) {
    var R = root.StrikeReceipts;
    var C = root.StrikeCharts;
    if (!bundle || !bundle.meta || !R || !C) return "";
    var yearsSpan = (bundle.meta.partial_year || 2026) - ((bundle.meta.years && bundle.meta.years[0]) || 1990) + 1;
    var airportsTotal = (bundle.meta.airport_counts && bundle.meta.airport_counts.all_known_non_fn) || 0;
    return (
      '<section class="dedication-panel sober-copy" aria-label="Dedication to reporters">' +
      '<div>' +
      '<p class="dedication-lead">Behind every row is a person who filed a report.</p>' +
      '<p class="dedication-body">Including partial 2026 filings and every reporting airfield, thank you to the pilots, airfield biologists, mechanics, and controllers whose voluntary filings across ' +
      R.num(String(yearsSpan), "meta.audit", "Calendar years 1990 through 2026") +
      " years make aviation safer to study.</p>" +
      "</div>" +
      '<div class="dedication-stats">' +
      '<div><span class="dedication-stat-val">' + R.num(C.fmtInt(bundle.meta.rows_total), "meta.audit", "Complete 1990-2025 plus partial 2026") + '</span><span class="dedication-stat-lbl">Total reports (incl. 2026)</span></div>' +
      '<div><span class="dedication-stat-val">' + R.num(C.fmtInt(airportsTotal), "meta.audit", "All reporting non-Foreign airfields") + '</span><span class="dedication-stat-lbl">All reporting airfields</span></div>' +
      '<div><span class="dedication-stat-val">' + R.num(String(yearsSpan), "meta.audit", "Calendar years 1990 through 2026") + '</span><span class="dedication-stat-lbl">Archive years (1990\u20132026)</span></div>' +
      "</div>" +
      "</section>"
    );
  }

  root.StrikeCopy = {
    R5_SENTENCE: R5_SENTENCE,
    SPECIES_EMOJI: SPECIES_EMOJI,
    BAND_META: BAND_META,
    BAND_COPY: BAND_COPY,
    EMPTY_COPY: EMPTY_COPY,
    US_TILE_MAP: US_TILE_MAP,
    TERRITORY_CODES: TERRITORY_CODES,
    DAMAGE_LABELS: DAMAGE_LABELS,
    fillTemplate: fillTemplate,
    pickBandLine: pickBandLine,
    pickEmptyLine: pickEmptyLine,
    humanModelName: humanModelName,
    titleCaseAirport: titleCaseAirport,
    buildDedicationHtml: buildDedicationHtml,
  };
})(window);
