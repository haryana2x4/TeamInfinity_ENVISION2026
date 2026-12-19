/* ==========================================================================
   StrikeSense PS08 (v6) — Central UI State & Shareable Hash Params (docs/js/state.js)
   ========================================================================== */
(function (root) {
  "use strict";

  var state = {
    route: "dash",
    theme: "day", // "day" ("Paper") | "dusk" ("Night Shift")
    calmMode: false,
    receiptMode: false,
    soberMode: false,
    soberReason: "",
    metarExpanded: false,
    presenterMode: false,
    presenterStep: 0,

    // Dashboard Filters
    filters: {
      yearMin: 1990,
      yearMax: 2025,
      include2026: false,
      states: [],
      groups: [],
      damages: [],
      selectedAirport: null,
      compareAirports: [],
      fatalFocus: false,
    },
    dashSort: { col: "wilsonLo", dir: "desc", minN: 100 },
    tableViews: {},

    // Radar state (includes ATC strip rack comparison up to 3)
    radar: {
      airportIdx: null,
      year: 2025,
      whatIfOn: false,
      whatIfN: null,
      whatIfD: null,
      compareAirports: [],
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
    state.filters.fatalFocus = false;
  }

  function initDefaultsFromBundle(bundle) {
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
