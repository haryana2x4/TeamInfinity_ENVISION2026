/* ==========================================================================
   StrikeSense PS08 — Templated Copy & Layout Constants (docs/js/copy.js)
   LAYOUT CONSTANT, NOT DATA — zero typed-in statistics anywhere in this file.
   ========================================================================== */
(function (root) {
  "use strict";

  /* LAYOUT CONSTANT, NOT DATA */
  var R5_SENTENCE =
    "Estimate from voluntarily reported FAA strike records. Decision support only, not a guarantee.";

  /* LAYOUT CONSTANT, NOT DATA */
  var SPECIES_EMOJI = {
    "Gulls": "\uD83D\uDC26",
    "Waterfowl": "\uD83E\uDD86",
    "Raptors": "\uD83E\uDD85",
    "Vultures": "\uD83E\uDD85",
    "Doves/Pigeons": "\uD83D\uDD4A\uFE0F",
    "Swallows/Swifts": "\uD83D\uDC26",
    "Songbirds": "\uD83D\uDC24",
    "Shorebirds": "\uD83E\uDDA9",
    "Herons/Cranes": "\uD83E\uDDA9",
    "Other birds": "\uD83E\uDEB6",
    "Unknown bird": "\u2753",
    "Bats": "\uD83E\uDD87",
    "Mammals": "\uD83E\uDD8C",
    "Reptiles": "\uD83D\uDC22",
    "Other": "\uD83D\uDC3E",
  };

  /* LAYOUT CONSTANT, NOT DATA — Band icon + plain label (never color alone) */
  var BAND_META = {
    LOW: { icon: "\u2600\uFE0F", label: "LOW", short: "Clear records" },
    MODERATE: { icon: "\u26C5", label: "MODERATE", short: "Mixed records" },
    HIGH: { icon: "\u26C8\uFE0F", label: "HIGH", short: "Frequent damaging records" },
  };

  /* LAYOUT CONSTANT, NOT DATA — Per-band banks of 6 templated lines (placeholders filled by code) */
  var BAND_COPY = {
    LOW: [
      "Clear skies in the records. {p}% chance a damaging strike gets reported at {airport} in {year}.",
      "Quiet historical log: RadarNet estimates {p}% probability of a reported damaging strike at {airport} for {year}.",
      "Low reported-damage signal ({p}%) for {airport} in {year}, based strictly on prior years.",
      "Past logs lean calm at {airport}: {p}% calibrated chance of a reported damaging strike in {year}.",
      "At {airport} for {year}, RadarNet places the chance of a reported damaging strike in the LOW band ({p}%).",
      "Historical strike records point to a lower reporting probability ({p}%) at {airport} in {year}.",
    ],
    MODERATE: [
      "Changing skies in the logs. {p}% chance a damaging strike gets reported at {airport} in {year}.",
      "Mixed historical pattern at {airport}: RadarNet estimates {p}% probability of a reported damaging strike in {year}.",
      "Moderate signal ({p}%) for {airport} in {year} — past records show both quiet and damaging years.",
      "RadarNet places {airport} ({year}) in the MODERATE band at {p}%, reflecting variable prior strike records.",
      "Watchful skies at {airport}: {p}% calibrated chance a damaging strike is reported in {year}.",
      "Prior reports at {airport} put {year} in the middle band ({p}%) for reported damaging strikes.",
    ],
    HIGH: [
      "Heavy wildlife log history. {p}% chance a damaging strike gets reported at {airport} in {year}.",
      "Elevated historical reporting signal at {airport}: {p}% probability of a reported damaging strike in {year}.",
      "Frequent past damaging reports place {airport} ({year}) in the HIGH band at {p}%.",
      "RadarNet estimates a {p}% chance that a damaging strike is reported at {airport} in {year}.",
      "Consistent prior damaging strikes keep {airport} in the HIGH band ({p}%) for {year}.",
      "Past records strongly indicate a reported damaging strike ({p}%) at {airport} in {year}.",
    ],
  };

  /* LAYOUT CONSTANT, NOT DATA — 3 variants per empty / error state */
  var EMPTY_COPY = {
    dashboard: [
      "No strike records match this filter combination. Try widening the year range or resetting filters.",
      "Zero rows left after applying your active filters. Click Reset to restore the full historical view.",
      "Nothing in the logs matches all selected filters at once. Clear one filter chip to explore again.",
    ],
    radar: [
      "Select an airport from the searchable list to run live RadarNet inference.",
      "Pick any US or territory airport above to inspect its past records and neural-network estimate.",
      "Choose an airport to scrub through the Time Machine and view live model drivers.",
    ],
    simulator: [
      "Pick a wildlife species and an airport to simulate ImpactNet's recorded-damage probability.",
      "Choose any species (including Unknown bird size classes) and airport to compare species vs airport effects.",
      "Select a species and airfield above to run the 5-network ImpactNet estimate live in your browser.",
    ],
  };

  /* LAYOUT CONSTANT, NOT DATA — US 50 States + DC Tile Map Grid (12 cols x 8 rows, col 1..12, row 1..8) */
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

  /* LAYOUT CONSTANT, NOT DATA — Damage level legend */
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
  };
})(window);
