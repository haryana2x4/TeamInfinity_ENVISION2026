/* ==========================================================================
   StrikeSense PS08 — Central UI State & Shareable Hash Params (docs/js/state.js)
   ========================================================================== */
(function (root) {
  "use strict";

  var state = {
    route: "dash",
    calmMode: false,
    receiptMode: false,
    presenterMode: false,
    presenterStep: 0,

    // Dashboard Filters (F1..F5)
    filters: {
      yearMin: 1990,
      yearMax: 2025,
      include2026: false,
      states: [],   // state indices
      groups: [],   // group indices
      damages: [],  // damage indices (0..5)
      selectedAirport: null, // airport index for detail panel
      compareAirports: [],   // up to 3 airport indices
    },
    dashSort: { col: "wilsonLo", dir: "desc", minN: 100 },
    tableViews: {},

    // Radar state
    radar: {
      airportIdx: null,
      year: 2025,
      whatIfOn: false,
      whatIfN: null,
      whatIfD: null,
    },

    // Simulator state
    sim: {
      speciesIdx: 0,
      airportIdx: "OTHER",
      speciesQuery: "",
    },
  };

  function resetFilters() {
    state.filters.yearMin = 1990;
    state.filters.yearMax = 2025;
    state.filters.include2026 = false;
    state.filters.states = [];
    state.filters.groups = [];
    state.filters.damages = [];
    state.filters.selectedAirport = null;
    state.filters.compareAirports = [];
  }

  function initDefaultsFromBundle(bundle) {
    // Pick KDEN (or top eligible airport) as default Radar & Simulator airport
    var kdenIdx = -1;
    for (var i = 0; i < bundle.dict.airports.length; i++) {
      if (bundle.dict.airports[i].id === "KDEN") {
        kdenIdx = i;
        break;
      }
    }
    var defAp = kdenIdx >= 0 ? kdenIdx : bundle.radar.eligible[0];
    state.radar.airportIdx = defAp;
    state.sim.airportIdx = bundle.impact.airport_te[String(defAp)] ? defAp : "OTHER";

    // Pick Canada goose (or first high-volume named species) as default Simulator species
    var cgIdx = 0;
    for (var j = 0; j < bundle.dict.species.length; j++) {
      if (bundle.dict.species[j].name.toLowerCase().indexOf("canada goose") >= 0) {
        cgIdx = j;
        break;
      }
    }
    state.sim.speciesIdx = cgIdx;
  }

  root.StrikeState = {
    state: state,
    resetFilters: resetFilters,
    initDefaultsFromBundle: initDefaultsFromBundle,
  };
})(window);
