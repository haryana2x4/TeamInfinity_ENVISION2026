/* ==========================================================================
   StrikeSense PS08 — Hash Router & Shareable URL Sync (docs/js/router.js)
   Supports: #dash?y0=2010&y1=2025&g=Gulls&s=TX, #radar?a=KDEN&y=2025,
             #sim?a=KDEN&sp=I2101, #lab, #play, #about, #verdict
   ========================================================================== */
(function (root) {
  "use strict";

  var VALID_ROUTES = ["dash", "radar", "sim", "lab", "play", "about", "verdict"];
  var listeners = [];

  function parseHash() {
    var raw = (window.location.hash || "#dash").replace(/^#/, "");
    var parts = raw.split("?");
    var route = VALID_ROUTES.indexOf(parts[0]) >= 0 ? parts[0] : "dash";
    var params = {};
    if (parts[1]) {
      var pairs = parts[1].split("&");
      for (var i = 0; i < pairs.length; i++) {
        var kv = pairs[i].split("=");
        if (kv[0]) params[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || "");
      }
    }
    return { route: route, params: params };
  }

  function applyParamsToState(bundle, st, parsed) {
    st.route = parsed.route;
    var p = parsed.params;

    if (parsed.route === "dash" && Object.keys(p).length > 0) {
      if (p.y0) st.filters.yearMin = Math.max(1990, Math.min(2025, parseInt(p.y0, 10) || 1990));
      if (p.y1) st.filters.yearMax = Math.max(st.filters.yearMin, Math.min(2025, parseInt(p.y1, 10) || 2025));
      if (p.p26 !== undefined) st.filters.include2026 = p.p26 === "1";
      if (p.s) {
        st.filters.states = p.s.split(",").map(function (code) {
          return bundle.dict.states.indexOf(code);
        }).filter(function (idx) { return idx >= 0; });
      }
      if (p.g) {
        st.filters.groups = p.g.split(",").map(function (name) {
          return bundle.dict.groups.indexOf(name);
        }).filter(function (idx) { return idx >= 0; });
      }
      if (p.d) {
        st.filters.damages = p.d.split(",").map(function (code) {
          return bundle.dict.damage.indexOf(code);
        }).filter(function (idx) { return idx >= 0; });
      }
      if (p.a) {
        for (var i = 0; i < bundle.dict.airports.length; i++) {
          if (bundle.dict.airports[i].id === p.a.toUpperCase()) {
            st.filters.selectedAirport = i;
            break;
          }
        }
      }
    }

    if (parsed.route === "radar") {
      if (p.a) {
        var aid = p.a.toUpperCase();
        for (var j = 0; j < bundle.dict.airports.length; j++) {
          if (bundle.dict.airports[j].id === aid) {
            st.radar.airportIdx = j;
            st.radar.whatIfOn = false;
            break;
          }
        }
      }
      if (p.y) {
        var yr = parseInt(p.y, 10);
        if (yr >= 2000 && yr <= 2026) {
          st.radar.year = yr;
          st.radar.whatIfOn = false;
        }
      }
    }

    if (parsed.route === "sim") {
      if (p.a) {
        if (p.a === "OTHER") {
          st.sim.airportIdx = "OTHER";
        } else {
          var said = p.a.toUpperCase();
          for (var k = 0; k < bundle.dict.airports.length; k++) {
            if (bundle.dict.airports[k].id === said) {
              st.sim.airportIdx = k;
              break;
            }
          }
        }
      }
      if (p.sp) {
        for (var m = 0; m < bundle.dict.species.length; m++) {
          if (bundle.dict.species[m].id === p.sp) {
            st.sim.speciesIdx = m;
            break;
          }
        }
      }
    }
  }

  function buildHash(bundle, st) {
    var r = st.route;
    var q = [];
    if (r === "dash") {
      var f = st.filters;
      if (f.yearMin !== 1990) q.push("y0=" + f.yearMin);
      if (f.yearMax !== 2025) q.push("y1=" + f.yearMax);
      if (f.include2026) q.push("p26=1");
      if (f.states.length) q.push("s=" + encodeURIComponent(f.states.map(function (i) { return bundle.dict.states[i]; }).join(",")));
      if (f.groups.length) q.push("g=" + encodeURIComponent(f.groups.map(function (i) { return bundle.dict.groups[i]; }).join(",")));
      if (f.damages.length) q.push("d=" + encodeURIComponent(f.damages.map(function (i) { return bundle.dict.damage[i]; }).join(",")));
      if (f.selectedAirport !== null) q.push("a=" + encodeURIComponent(bundle.dict.airports[f.selectedAirport].id));
    } else if (r === "radar") {
      if (st.radar.airportIdx !== null) q.push("a=" + encodeURIComponent(bundle.dict.airports[st.radar.airportIdx].id));
      q.push("y=" + st.radar.year);
    } else if (r === "sim") {
      var apVal = st.sim.airportIdx === "OTHER" ? "OTHER" : bundle.dict.airports[st.sim.airportIdx].id;
      q.push("a=" + encodeURIComponent(apVal));
      q.push("sp=" + encodeURIComponent(bundle.dict.species[st.sim.speciesIdx].id));
    }
    return "#" + r + (q.length ? "?" + q.join("&") : "");
  }

  function syncHash(bundle, st) {
    var target = buildHash(bundle, st);
    if (window.location.hash !== target) {
      try {
        window.history.replaceState(null, "", target);
      } catch (e) {
        window.location.hash = target;
      }
    }
  }

  function navigate(hashStr) {
    window.location.hash = hashStr;
  }

  function onRoute(cb) {
    listeners.push(cb);
  }

  function start(bundle, st) {
    var prevRoute = null;
    function handle() {
      var parsed = parseHash();
      var routeChanged = prevRoute !== null && prevRoute !== parsed.route;
      prevRoute = parsed.route;
      applyParamsToState(bundle, st, parsed);
      if (routeChanged) {
        try { window.scrollTo(0, 0); } catch (e) {}
      }
      for (var i = 0; i < listeners.length; i++) listeners[i](parsed);
    }
    window.addEventListener("hashchange", handle);
    handle();
  }

  root.StrikeRouter = {
    VALID_ROUTES: VALID_ROUTES,
    parseHash: parseHash,
    buildHash: buildHash,
    syncHash: syncHash,
    navigate: navigate,
    onRoute: onRoute,
    start: start,
  };
})(window);
