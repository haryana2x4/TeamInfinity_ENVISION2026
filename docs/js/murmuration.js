/* ==========================================================================
   StrikeSense PS08 (v4 CRUSH Edition) — Murmuration Persistent Sky Canvas Spike
   Zero-dependency classic <script> module exposing window.StrikeMurmuration.
   Strictly data-driven from window.STRIKESENSE (cubes.ysgd + dict) — zero
   hardcoded statistics (Rule R2/R4).
   ========================================================================== */
(function (root) {
  "use strict";

  /* LAYOUT CONSTANT, NOT DATA — Theme-aware plumage palettes (Dusk & Day Paper) */
  var GROUP_COLORS_DUSK = [
    "#7FB2D9", // 0: Gulls
    "#4DB6AC", // 1: Waterfowl
    "#E58758", // 2: Raptors
    "#C68B73", // 3: Vultures
    "#A8B8C8", // 4: Doves/Pigeons
    "#66B7D4", // 5: Swallows/Swifts
    "#E6BC5C", // 6: Songbirds
    "#9CC28B", // 7: Shorebirds
    "#7FB2D9", // 8: Herons/Cranes
    "#8FBAD0", // 9: Other birds
    "#8FA4BA", // 10: Unknown bird
    "#B89AD4", // 11: Bats
    "#D8946B", // 12: Mammals
    "#80BC86", // 13: Reptiles
    "#A8B6C4", // 14: Other
  ];
  var GROUP_COLORS_DAY = [
    "#476278", // 0: Gulls
    "#1A685B", // 1: Waterfowl
    "#8D3E1C", // 2: Raptors
    "#5C3A2E", // 3: Vultures
    "#5A6776", // 4: Doves/Pigeons
    "#1E5D7B", // 5: Swallows/Swifts
    "#8B6508", // 6: Songbirds
    "#5D6A44", // 7: Shorebirds
    "#3B5F7D", // 8: Herons/Cranes
    "#3F5C6E", // 9: Other birds
    "#6A7784", // 10: Unknown bird
    "#5F4670", // 11: Bats
    "#7E4826", // 12: Mammals
    "#36643C", // 13: Reptiles
    "#525E69", // 14: Other
  ];
  var GROUP_COLORS = GROUP_COLORS_DAY;

  /* LAYOUT CONSTANT, NOT DATA — Damaging amber spark & risk band colors */
  var AMBER_SPARK = "#D98A1C";
  var BAND_COLORS = {
    LOW: "#2EA075",
    MODERATE: "#D98A1C",
    HIGH: "#C85020",
  };

  /* LAYOUT CONSTANT, NOT DATA — Real civil-twilight sky palettes (Day Paper & Dusk Night Shift) */
  var SKY_PALETTES_DUSK = {
    LOW: { top: [15, 25, 40], mid: [24, 39, 58], bot: [38, 56, 76] },
    MODERATE: { top: [20, 27, 46], mid: [41, 44, 68], bot: [78, 63, 66] },
    HIGH: { top: [24, 21, 42], mid: [52, 34, 56], bot: [88, 49, 54] },
  };
  var SKY_PALETTES_DAY = {
    LOW: { top: [216, 229, 239], mid: [235, 239, 235], bot: [244, 239, 228] },
    MODERATE: { top: [216, 224, 234], mid: [236, 232, 222], bot: [244, 231, 214] },
    HIGH: { top: [223, 218, 224], mid: [238, 225, 216], bot: [244, 224, 209] },
  };
  var SKY_PALETTES = SKY_PALETTES_DAY;

  /* LAYOUT CONSTANT, NOT DATA — US 50 States + DC 12x8 Tile Grid matching StrikeCopy.US_TILE_MAP / dashboard.js */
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

  /* LAYOUT CONSTANT, NOT DATA — 4-layer MLP visual planes matching RadarNet 20-32-16-1 */
  var LAB_LAYERS = [
    { name: "Input", units: 20, anchors: 8, xFrac: 0.16 },
    { name: "Hidden 1", units: 32, anchors: 11, xFrac: 0.39 },
    { name: "Hidden 2", units: 16, anchors: 7, xFrac: 0.62 },
    { name: "Output", units: 1, anchors: 3, xFrac: 0.84 },
  ];

  /* LAYOUT CONSTANT, NOT DATA — Adaptive particle budgets */
  var DESKTOP_TARGET = 420;
  var DESKTOP_MIN = 140;
  var MOBILE_TARGET = 180;
  var MOBILE_MIN = 80;
  var MOBILE_BREAKPOINT = 640;
  var MAX_POOL = DESKTOP_TARGET;
  var YEAR_MIN = 1990;
  var YEAR_MAX = 2026;
  var N_YEARS = YEAR_MAX - YEAR_MIN + 1; // 37

  /* Lookup map: state code -> tile index 0..50 */
  var TILE_BY_CODE = {};
  for (var ti = 0; ti < US_TILE_MAP.length; ti++) {
    TILE_BY_CODE[US_TILE_MAP[ti].code] = ti;
  }

  /* UI-RANDOM-ONLY deterministic pseudo-random [0, 1) */
  function hash01(i) {
    var x = Math.sin(i * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  /* Van der Corput base-2 radical inverse for prefix-preserving stratified ordering */
  function vanDerCorput(n) {
    var v = 0;
    var denom = 1;
    var x = n;
    while (x > 0) {
      denom *= 2;
      v += (x & 1) / denom;
      x >>= 1;
    }
    return v;
  }

  /* Pre-rendered soft glow sprite canvas (eliminates expensive ctx.shadowBlur) */
  function makeGlowSprite(r, g, b, coreR, coreG, coreB) {
    var sz = 32;
    var c = document.createElement("canvas");
    c.width = sz;
    c.height = sz;
    var gctx = c.getContext("2d");
    var half = sz / 2;
    var grad = gctx.createRadialGradient(half, half, 1, half, half, half);
    grad.addColorStop(0.0, "rgba(" + coreR + "," + coreG + "," + coreB + ",0.95)");
    grad.addColorStop(0.28, "rgba(" + r + "," + g + "," + b + ",0.62)");
    grad.addColorStop(0.62, "rgba(" + r + "," + g + "," + b + ",0.18)");
    grad.addColorStop(1.0, "rgba(" + r + "," + g + "," + b + ",0.0)");
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, sz, sz);
    return c;
  }

  /* Module state */
  var canvas = null;
  var ctx = null;
  var width = 1280;
  var height = 720;
  var dpr = 1;
  var maxDpr = 1;
  var dprStepPending = false;
  var initialized = false;
  var rafId = null;
  var lastTs = 0;
  var elapsed = 0;

  // Mode & accessibility
  var calmMode = false;
  var soberMode = false;
  var focusDim = true;
  var themeMode = "day";
  var reducedMotion = false;
  var formation = "timeline"; // timeline | radar | simulator | lab | calm

  // Cached sprites
  var spriteAmber = null;
  var spriteHigh = null;
  var spriteLow = null;
  var spriteAccent = null;

  // Real computed dataset aggregates from bundle.cubes.ysgd
  var dataStats = null;

  // Adaptive particle count & 30-frame rolling frame time ring buffer
  var isMobile = false;
  var baseTargetBirds = DESKTOP_TARGET;
  var minBirds = DESKTOP_MIN;
  var activeBirds = DESKTOP_TARGET;
  var reportsPerBird = 1;
  var frameTimes = new Float32Array(30);
  var frameTimeIdx = 0;
  var frameTimeCount = 0;
  var avgFrameMs = 16.67;
  var adaptCooldown = 0;

  // Tweened atmospheric sky & S2 Fog of the Unknown haze
  var curTop = SKY_PALETTES.LOW.top.slice();
  var curMid = SKY_PALETTES.LOW.mid.slice();
  var curBot = SKY_PALETTES.LOW.bot.slice();
  var targetBand = "LOW";
  var curHaze = 0.35;
  var targetHaze = 0.35;

  // Year Flight state (1990 -> 2026 cinematic ~20s flythrough)
  var flightActive = false;
  var flightElapsed = 0;
  var flightDuration = 20.0;
  var flightYearFloat = YEAR_MIN;
  var flightLastNotifiedYear = -1;
  var flightOnProgress = null;
  var flightOnDone = null;

  // Radar state
  var radarState = {
    stateCode: "CO",
    tileIdx: TILE_BY_CODE["CO"],
    airportId: "KDEN",
    prob: 0.68,
    band: "HIGH",
    haze: null,
  };

  // Simulator state
  var simState = {
    prob: 0.42,
    band: "MODERATE",
    speciesGroupIdx: 1, // Waterfowl
    speciesName: "Canada goose",
    airportId: "KDEN",
    haze: null,
  };

  // Lab state
  var labState = {
    training: true,
    epoch: 12,
    loss: 0.42,
    haze: null,
  };

  // Calm formation state
  var calmFormState = {
    band: "LOW",
    prob: 0.22,
    haze: null,
  };

  // Struct-of-Arrays bird pool (MAX_POOL = 420) — zero per-frame allocations
  var bPx = new Float32Array(MAX_POOL);
  var bPy = new Float32Array(MAX_POOL);
  var bVx = new Float32Array(MAX_POOL);
  var bVy = new Float32Array(MAX_POOL);
  var bTx = new Float32Array(MAX_POOL);
  var bTy = new Float32Array(MAX_POOL);
  var bPhase = new Float32Array(MAX_POOL);
  var bSize = new Float32Array(MAX_POOL);
  var bFlap = new Float32Array(MAX_POOL);
  var bSeed = new Float32Array(MAX_POOL);
  var bSeed2 = new Float32Array(MAX_POOL);
  var bYearIdx = new Int16Array(MAX_POOL);
  var bStateIdx = new Int16Array(MAX_POOL);
  var bTileIdx = new Int16Array(MAX_POOL);
  var bGroupIdx = new Uint8Array(MAX_POOL);
  var bDamaging = new Uint8Array(MAX_POOL);
  var bUnknown = new Uint8Array(MAX_POOL);

  // Per-active-slice layout ranks (recomputed only when activeBirds or radar target changes)
  var bColRank = new Int16Array(MAX_POOL);
  var bColIsSpark = new Uint8Array(MAX_POOL);
  var bYrNonDmgCnt = new Int16Array(N_YEARS);
  var bYrDmgCnt = new Int16Array(N_YEARS);
  var bRadarOrbitSlot = new Int16Array(MAX_POOL); // -1 = settled on state tile, >=0 = orbiting target
  var radarOrbitCount = 0;

  // Lab stream phase per bird
  var bLabT = new Float32Array(MAX_POOL);
  var bLabSpeed = new Float32Array(MAX_POOL);
  var bLabA0 = new Uint8Array(MAX_POOL);
  var bLabA1 = new Uint8Array(MAX_POOL);
  var bLabA2 = new Uint8Array(MAX_POOL);
  var bLabA3 = new Uint8Array(MAX_POOL);

  // Pre-allocated group batch buckets (15 groups -> 15 ctx.stroke calls total!)
  var groupBuckets = [];
  var groupBucketLen = new Int16Array(GROUP_COLORS.length);
  for (var gi = 0; gi < GROUP_COLORS.length; gi++) {
    groupBuckets.push(new Int16Array(MAX_POOL));
  }

  // Orbit override bucket (for radar risk-tinted orbiting sub-flock)
  var orbitBucket = new Int16Array(MAX_POOL);
  var orbitBucketLen = 0;
  // Spark draw list (stores indices of birds emitting amber glow this frame)
  var sparkList = new Int16Array(MAX_POOL);
  var sparkListLen = 0;

  // Cached resize/visibility handlers for clean destroy()
  var onResizeBound = null;
  var onVisBound = null;
  var reducedMq = null;
  var onReducedBound = null;

  /* ------------------------------------------------------------------------
     1. Real Data Aggregation & Prefix-Preserving Stratified Pool Sampling
     ------------------------------------------------------------------------ */
  function ingestBundle(bundle) {
    var b = bundle || root.STRIKESENSE;
    if (!b || !b.cubes || !b.cubes.ysgd || !b.cubes.ysgd.data) {
      throw new Error("StrikeMurmuration requires window.STRIKESENSE with cubes.ysgd.data");
    }
    var ysgd = b.cubes.ysgd.data;
    var states = b.dict.states || [];
    var groups = b.dict.groups || [];
    var nStates = states.length;
    var nGroups = groups.length;

    var totalReports = 0;
    var knownReports = 0;
    var damagingReports = 0;
    var unknownDmgReports = 0;

    var yrTotal = new Int32Array(N_YEARS);
    var yrKnown = new Int32Array(N_YEARS);
    var yrDmg = new Int32Array(N_YEARS);
    var yrUnk = new Int32Array(N_YEARS);
    var stTotal = new Int32Array(nStates);
    var stDmg = new Int32Array(nStates);
    var stUnk = new Int32Array(nStates);
    var grpTotal = new Int32Array(nGroups);

    // Track row start/end offsets per year for O(N) stratified sampling
    var yrRowStarts = new Int32Array(N_YEARS);
    var yrRowEnds = new Int32Array(N_YEARS);
    for (var yi0 = 0; yi0 < N_YEARS; yi0++) {
      yrRowStarts[yi0] = -1;
      yrRowEnds[yi0] = -1;
    }

    for (var i = 0; i < ysgd.length; i += 6) {
      var y = ysgd[i];
      var s = ysgd[i + 1];
      var g = ysgd[i + 2];
      var d = ysgd[i + 3];
      var n = ysgd[i + 4];
      var yi = y - YEAR_MIN;
      if (yi < 0 || yi >= N_YEARS) continue;

      if (yrRowStarts[yi] === -1) yrRowStarts[yi] = i;
      yrRowEnds[yi] = i + 6;

      totalReports += n;
      yrTotal[yi] += n;
      stTotal[s] += n;
      grpTotal[g] += n;

      if (d === 5) {
        unknownDmgReports += n;
        yrUnk[yi] += n;
        stUnk[s] += n;
      } else {
        knownReports += n;
        yrKnown[yi] += n;
        if (d >= 1 && d <= 4) {
          damagingReports += n;
          yrDmg[yi] += n;
          stDmg[s] += n;
        }
      }
    }

    var yrMaxTotal = 1;
    var peakYear = YEAR_MIN;
    for (var yi1 = 0; yi1 < N_YEARS; yi1++) {
      if (yrTotal[yi1] > yrMaxTotal) {
        yrMaxTotal = yrTotal[yi1];
        peakYear = YEAR_MIN + yi1;
      }
    }

    // Tile totals for 51 US states + DC
    var tileTotal = new Int32Array(US_TILE_MAP.length);
    var tileMax = 1;
    var stateToTile = new Int16Array(nStates);
    for (var si = 0; si < nStates; si++) {
      var code = states[si];
      var tIdx = TILE_BY_CODE.hasOwnProperty(code) ? TILE_BY_CODE[code] : -1;
      stateToTile[si] = tIdx;
      if (tIdx >= 0) {
        tileTotal[tIdx] = stTotal[si];
        if (stTotal[si] > tileMax) tileMax = stTotal[si];
      }
    }

    // Step 1: Allocate MAX_POOL (420) birds across 37 years via Hamilton Largest Remainder (min 1 per active year)
    var yrQuota = new Int16Array(N_YEARS);
    var remainders = [];
    var assigned = 0;
    for (var yi2 = 0; yi2 < N_YEARS; yi2++) {
      if (yrTotal[yi2] <= 0) continue;
      var exact = (yrTotal[yi2] / totalReports) * MAX_POOL;
      var fl = Math.max(1, Math.floor(exact));
      yrQuota[yi2] = fl;
      assigned += fl;
      remainders.push({ yi: yi2, rem: exact - Math.floor(exact) });
    }
    remainders.sort(function (a, b) { return b.rem - a.rem; });
    var rPtr = 0;
    while (assigned < MAX_POOL && rPtr < remainders.length) {
      yrQuota[remainders[rPtr].yi]++;
      assigned++;
      rPtr++;
    }
    while (assigned > MAX_POOL) {
      // Trim from largest remainder tail (only if > 1)
      for (var rt = remainders.length - 1; rt >= 0 && assigned > MAX_POOL; rt--) {
        if (yrQuota[remainders[rt].yi] > 1) {
          yrQuota[remainders[rt].yi]--;
          assigned--;
        }
      }
    }

    // Step 2: Allocate exact damaging birds across years via Hamilton method matching damagingReports / totalReports
    var targetTotalDmg = Math.max(1, Math.round((damagingReports / totalReports) * MAX_POOL));
    var yrDmgQuota = new Int16Array(N_YEARS);
    var dmgRems = [];
    var dmgAssigned = 0;
    for (var yi3 = 0; yi3 < N_YEARS; yi3++) {
      if (yrQuota[yi3] <= 0 || yrDmg[yi3] <= 0) continue;
      var exactD = (yrDmg[yi3] / damagingReports) * targetTotalDmg;
      var flD = Math.min(yrQuota[yi3], Math.floor(exactD));
      yrDmgQuota[yi3] = flD;
      dmgAssigned += flD;
      dmgRems.push({ yi: yi3, rem: exactD - flD });
    }
    dmgRems.sort(function (a, b) { return b.rem - a.rem; });
    for (var dr = 0; dr < dmgRems.length && dmgAssigned < targetTotalDmg; dr++) {
      var yid = dmgRems[dr].yi;
      if (yrDmgQuota[yid] < yrQuota[yid]) {
        yrDmgQuota[yid]++;
        dmgAssigned++;
      }
    }

    // Step 3: Stratified quantile sample within each year (damaging & non-damaging separately)
    var rawBirds = [];
    for (var yi4 = 0; yi4 < N_YEARS; yi4++) {
      var qTot = yrQuota[yi4];
      if (qTot <= 0 || yrRowStarts[yi4] < 0) continue;
      var qDmg = yrDmgQuota[yi4];
      var qNon = qTot - qDmg;
      var startI = yrRowStarts[yi4];
      var endI = yrRowEnds[yi4];

      // Sample damaging birds from damaging rows of year yi4 using golden-ratio rotation
      // so single-spark years sample proportionally across ALL states (no alphabetical-median bias)
      var phiOffD = (yi4 * 0.6180339887498949 + 0.17) % 1;
      if (qDmg > 0 && yrDmg[yi4] > 0) {
        var targetsD = [];
        for (var kd = 0; kd < qDmg; kd++) {
          targetsD.push((((kd + phiOffD) / qDmg) % 1) * yrDmg[yi4]);
        }
        targetsD.sort(function (a, b) { return a - b; });
        var cumD = 0;
        var ptrD = startI;
        for (var td = 0; td < targetsD.length; td++) {
          var qvD = targetsD[td];
          while (ptrD < endI) {
            var dd = ysgd[ptrD + 3];
            if (dd >= 1 && dd <= 4) {
              if (cumD + ysgd[ptrD + 4] >= qvD) break;
              cumD += ysgd[ptrD + 4];
            }
            ptrD += 6;
          }
          var useD = ptrD < endI ? ptrD : endI - 6;
          rawBirds.push({
            yi: yi4,
            s: ysgd[useD + 1],
            g: ysgd[useD + 2],
            d: ysgd[useD + 3],
            isDmg: 1,
            isUnk: 0,
          });
        }
      }

      // Sample non-damaging birds (N or U) with golden-ratio stratified offset across states
      var nonDmgTotal = yrTotal[yi4] - yrDmg[yi4];
      var phiOffN = (yi4 * 0.6180339887498949 + 0.53) % 1;
      if (qNon > 0 && nonDmgTotal > 0) {
        var targetsN = [];
        for (var kn = 0; kn < qNon; kn++) {
          targetsN.push((((kn + phiOffN) / qNon) % 1) * nonDmgTotal);
        }
        targetsN.sort(function (a, b) { return a - b; });
        var cumN = 0;
        var ptrN = startI;
        for (var tn = 0; tn < targetsN.length; tn++) {
          var qvN = targetsN[tn];
          while (ptrN < endI) {
            var dn = ysgd[ptrN + 3];
            if (dn === 0 || dn === 5) {
              if (cumN + ysgd[ptrN + 4] >= qvN) break;
              cumN += ysgd[ptrN + 4];
            }
            ptrN += 6;
          }
          var useN = ptrN < endI ? ptrN : endI - 6;
          rawBirds.push({
            yi: yi4,
            s: ysgd[useN + 1],
            g: ysgd[useN + 2],
            d: ysgd[useN + 3],
            isDmg: 0,
            isUnk: ysgd[useN + 3] === 5 ? 1 : 0,
          });
        }
      }
    }

    // Step 4: Prefix-preserving ordering:
    // First 37 slots = 1 representative per year (ensuring all 37 years present even at mobile floor 80),
    // Remaining slots ordered by Van der Corput sequence so ANY prefix 0..activeBirds-1 preserves
    // exact year, state, species-group, and damaging proportions!
    var taken = new Uint8Array(rawBirds.length);
    var ordered = [];
    for (var yi5 = 0; yi5 < N_YEARS; yi5++) {
      for (var ri = 0; ri < rawBirds.length; ri++) {
        if (!taken[ri] && rawBirds[ri].yi === yi5 && !rawBirds[ri].isDmg) {
          taken[ri] = 1;
          ordered.push(rawBirds[ri]);
          break;
        }
      }
    }
    var rest = [];
    for (var ri2 = 0; ri2 < rawBirds.length; ri2++) {
      if (!taken[ri2]) rest.push(rawBirds[ri2]);
    }
    var restIdx = [];
    for (var rj = 0; rj < rest.length; rj++) restIdx.push(rj);
    restIdx.sort(function (a, b) {
      return vanDerCorput(a + 1) - vanDerCorput(b + 1);
    });
    for (var rj2 = 0; rj2 < restIdx.length; rj2++) {
      ordered.push(rest[restIdx[rj2]]);
    }

    // Populate Struct-of-Arrays bird pool
    var poolLen = Math.min(MAX_POOL, ordered.length);
    for (var bi = 0; bi < poolLen; bi++) {
      var rb = ordered[bi];
      bYearIdx[bi] = rb.yi;
      bStateIdx[bi] = rb.s;
      bTileIdx[bi] = stateToTile[rb.s];
      bGroupIdx[bi] = rb.g < GROUP_COLORS.length ? rb.g : GROUP_COLORS.length - 1;
      bDamaging[bi] = rb.isDmg;
      bUnknown[bi] = rb.isUnk;

      var u1 = hash01(bi + 11);
      var u2 = hash01(bi + 211);
      var u3 = hash01(bi + 419);
      bSeed[bi] = u1;
      bSeed2[bi] = u2;
      bPhase[bi] = u3 * Math.PI * 2;
      bSize[bi] = rb.isDmg ? (5.4 + u1 * 1.8) : (4.2 + u1 * 2.2);
      bFlap[bi] = 5.4 + u2 * 3.2;

      // Lab neural pathway anchors
      bLabT[bi] = hash01(bi + 733);
      bLabSpeed[bi] = 0.16 + hash01(bi + 911) * 0.12;
      bLabA0[bi] = Math.floor(hash01(bi + 1001) * LAB_LAYERS[0].anchors);
      bLabA1[bi] = Math.floor(hash01(bi + 1103) * LAB_LAYERS[1].anchors);
      bLabA2[bi] = Math.floor(hash01(bi + 1201) * LAB_LAYERS[2].anchors);
      bLabA3[bi] = Math.floor(hash01(bi + 1301) * LAB_LAYERS[3].anchors);
    }

    // Look up default KDEN airport uncertainty if present
    var defaultAp = null;
    if (b.dict && b.dict.airports && b.dict.airports.length > 0) {
      defaultAp = b.dict.airports[0];
    }

    dataStats = {
      totalReports: totalReports,
      knownReports: knownReports,
      damagingReports: damagingReports,
      unknownDmgReports: unknownDmgReports,
      unknownShare: totalReports > 0 ? unknownDmgReports / totalReports : 0,
      damagingShare: knownReports > 0 ? damagingReports / knownReports : 0,
      peakYear: peakYear,
      peakReports: yrMaxTotal,
      yrMaxTotal: yrMaxTotal,
      yrTotal: yrTotal,
      yrKnown: yrKnown,
      yrDmg: yrDmg,
      yrUnk: yrUnk,
      stTotal: stTotal,
      stDmg: stDmg,
      stUnk: stUnk,
      tileTotal: tileTotal,
      tileMax: tileMax,
      grpTotal: grpTotal,
      states: states,
      groups: groups,
      poolLen: poolLen,
      defaultAirport: defaultAp,
    };

    targetHaze = dataStats.unknownShare;
    curHaze = targetHaze;

    if (defaultAp) {
      radarState.airportId = defaultAp.id;
      radarState.stateCode = defaultAp.state;
      radarState.tileIdx = TILE_BY_CODE.hasOwnProperty(defaultAp.state) ? TILE_BY_CODE[defaultAp.state] : TILE_BY_CODE["CO"];
      radarState.haze = defaultAp.unkd_share;
    }
  }

  /* ------------------------------------------------------------------------
     2. Active Slice Indexing (Timeline column ranks + Radar orbit assignment)
     ------------------------------------------------------------------------ */
  function recomputeActiveLayoutIndices() {
    if (!dataStats) return;
    reportsPerBird = Math.max(1, Math.round(dataStats.totalReports / Math.max(1, activeBirds)));

    // 1. Timeline column ranks per year among activeBirds
    for (var y = 0; y < N_YEARS; y++) {
      bYrNonDmgCnt[y] = 0;
      bYrDmgCnt[y] = 0;
    }
    for (var i = 0; i < activeBirds; i++) {
      var yi = bYearIdx[i];
      if (bDamaging[i]) {
        bColRank[i] = bYrDmgCnt[yi]++;
        bColIsSpark[i] = 1;
      } else {
        bColRank[i] = bYrNonDmgCnt[yi]++;
        bColIsSpark[i] = 0;
      }
    }

    // 2. Radar orbiting sub-flock assignment:
    //    All active birds belonging to target state tile + proportional risk-scaled peel-off scouts
    recomputeRadarOrbits();
  }

  function recomputeRadarOrbits() {
    var tgtTile = radarState.tileIdx;
    var prob = Math.max(0, Math.min(1, radarState.prob));
    var slot = 0;

    // Reset all to settled
    for (var i = 0; i < activeBirds; i++) {
      bRadarOrbitSlot[i] = -1;
    }
    if (tgtTile < 0 || tgtTile >= US_TILE_MAP.length) {
      radarOrbitCount = 0;
      return;
    }

    // First: every active bird from the selected state tile peels off to orbit!
    for (var j = 0; j < activeBirds; j++) {
      if (bTileIdx[j] === tgtTile) {
        bRadarOrbitSlot[j] = slot++;
      }
    }

    // Second: proportional risk peel-off from neighboring/ambient pool scaled by prob
    var desiredExtra = Math.round(activeBirds * (0.04 + prob * 0.14));
    var extraAdded = 0;
    if (desiredExtra > 0) {
      var step = Math.max(1, Math.floor(activeBirds / Math.max(1, desiredExtra)));
      for (var k = 0; k < activeBirds && extraAdded < desiredExtra; k += step) {
        if (bRadarOrbitSlot[k] === -1) {
          bRadarOrbitSlot[k] = slot++;
          extraAdded++;
        }
      }
    }
    radarOrbitCount = slot;
  }

  /* ------------------------------------------------------------------------
     3. Formation Target Geometry Calculators
     ------------------------------------------------------------------------ */
  function getTimelineBox() {
    var padX = Math.max(24, width * 0.055);
    var topY = Math.max(76, height * 0.19);
    var baseY = height * 0.84;
    return {
      left: padX,
      right: width - padX,
      w: Math.max(120, width - padX * 2),
      topY: topY,
      baseY: baseY,
      maxH: Math.max(110, baseY - topY),
      slotW: Math.max(4, (width - padX * 2) / N_YEARS),
    };
  }

  function getRadarGridBox() {
    var padX = Math.max(16, width * 0.06);
    var topY = Math.max(82, height * 0.16);
    var botY = height * 0.82;
    var availW = Math.max(200, width - padX * 2);
    var availH = Math.max(160, botY - topY);
    var cell = Math.min(availW / 12, availH / 8);
    var gridW = cell * 12;
    var gridH = cell * 8;
    return {
      x0: (width - gridW) * 0.5,
      y0: topY + (availH - gridH) * 0.5,
      cell: cell,
      gridW: gridW,
      gridH: gridH,
    };
  }

  function labAnchorY(layerIdx, anchorIdx) {
    var topY = Math.max(88, height * 0.17);
    var botY = height * 0.83;
    var count = LAB_LAYERS[layerIdx].anchors;
    if (count <= 1) return (topY + botY) * 0.5;
    // Taper vertical span gracefully toward Output layer
    var spanScale = layerIdx === 3 ? 0.42 : (layerIdx === 2 ? 0.72 : (layerIdx === 0 ? 0.86 : 0.96));
    var mid = (topY + botY) * 0.5;
    var halfSpan = (botY - topY) * 0.5 * spanScale;
    var frac = anchorIdx / (count - 1);
    return mid - halfSpan + frac * (halfSpan * 2);
  }

  function computeFormationTargets(dt, snapMode) {
    var t = elapsed;
    var n = activeBirds;
    var i;

    if (formation === "timeline") {
      var tb = getTimelineBox();
      var yrMax = dataStats.yrMaxTotal;
      var curFY = flightActive ? flightYearFloat : (YEAR_MAX + 1);
      var curYearInt = Math.floor(curFY);

      for (i = 0; i < n; i++) {
        var yi = bYearIdx[i];
        var yr = YEAR_MIN + yi;
        var cx = tb.left + (yi + 0.5) * tb.slotW;
        var colH = (dataStats.yrTotal[yi] / yrMax) * tb.maxH;
        var colTop = tb.baseY - colH;
        var jitterX = (bSeed[i] - 0.5) * Math.min(tb.slotW * 0.72, 18);

        if (flightActive && yr > curYearInt) {
          // Waiting birds stage just above the upper horizon so they swoop down dramatically as their year arrives
          bTx[i] = cx + jitterX * 2.5 + 32;
          bTy[i] = -24 - bSeed2[i] * 48;
        } else if (bColIsSpark[i]) {
          // Damaging birds rise as amber sparks above the column top!
          var dCnt = Math.max(1, bYrDmgCnt[yi]);
          var dRank = bColRank[i];
          var riseBase = 14 + (dRank / dCnt) * 28;
          var hoverLift = snapMode ? 0 : (Math.sin(t * 2.1 + bPhase[i]) * 6 + ((t * 14 + bSeed2[i] * 40) % 24) * 0.55);
          bTx[i] = cx + jitterX * 0.7 + (snapMode ? 0 : Math.sin(t * 1.6 + bPhase[i]) * 4.5);
          bTy[i] = Math.max(46, colTop - riseBase - hoverLift);
        } else {
          // Non-damaging birds stack proportionally from baseY up to colTop
          var ndCnt = Math.max(1, bYrNonDmgCnt[yi]);
          var fracY = (bColRank[i] + 0.5) / ndCnt;
          var breath = snapMode ? 0 : Math.sin(t * 1.5 + bPhase[i]) * 2.4;
          bTx[i] = cx + jitterX + (snapMode ? 0 : Math.cos(t * 1.1 + bPhase[i]) * 2.0);
          bTy[i] = tb.baseY - fracY * colH + breath;
        }
      }
      return;
    }

    if (formation === "radar") {
      var gb = getRadarGridBox();
      var tgtTile = radarState.tileIdx >= 0 ? US_TILE_MAP[radarState.tileIdx] : null;
      var tgtCx = tgtTile ? (gb.x0 + (tgtTile.c - 0.5) * gb.cell) : (width * 0.5);
      var tgtCy = tgtTile ? (gb.y0 + (tgtTile.r - 0.5) * gb.cell) : (height * 0.5);
      var prob = radarState.prob;
      var orbitSpeed = 0.85 + prob * 2.75; // rad/s reflects risk probability
      var orbitBaseR = Math.max(24, gb.cell * (0.72 + prob * 0.35));

      for (i = 0; i < n; i++) {
        var oSlot = bRadarOrbitSlot[i];
        if (oSlot >= 0 && tgtTile) {
          // Proportional sub-flock orbits the target state tile in an organic murmuration swirl
          var ring = oSlot % 3;
          var radialJitter = (bSeed[i] - 0.5) * gb.cell * 0.34;
          var radX = orbitBaseR * (0.76 + ring * 0.38) + radialJitter;
          var radY = radX * (0.76 + (bSeed2[i] - 0.5) * 0.14);
          var baseAng = (oSlot / Math.max(1, radarOrbitCount)) * Math.PI * 2 + bSeed2[i] * 0.7;
          var dir = ring === 1 ? -1 : 1;
          var ang = baseAng + (snapMode ? 0 : t * orbitSpeed * (1.05 - ring * 0.16) * dir);
          var waveR = snapMode ? 0 : Math.sin(t * 2.2 + bPhase[i]) * 5.0;
          bTx[i] = tgtCx + Math.cos(ang) * (radX + waveR);
          bTy[i] = tgtCy + Math.sin(ang) * (radY + waveR * 0.8);
        } else {
          var tIdx = bTileIdx[i];
          if (tIdx >= 0) {
            var tile = US_TILE_MAP[tIdx];
            var tileCx = gb.x0 + (tile.c - 0.5) * gb.cell;
            var tileCy = gb.y0 + (tile.r - 0.5) * gb.cell;
            var spread = gb.cell * 0.34;
            bTx[i] = tileCx + (bSeed[i] - 0.5) * spread * 2 + (snapMode ? 0 : Math.sin(t * 1.1 + bPhase[i]) * 2.5);
            bTy[i] = tileCy + (bSeed2[i] - 0.5) * spread * 2 + (snapMode ? 0 : Math.cos(t * 1.3 + bPhase[i]) * 2.5);
          } else {
            // Non-US / Unknown-state records drift gently along lower peripheral horizon band
            var periphX = gb.x0 + bSeed[i] * gb.gridW;
            var periphY = Math.min(height - 34, gb.y0 + gb.gridH + 18 + bSeed2[i] * 26);
            bTx[i] = periphX + (snapMode ? 0 : Math.sin(t * 0.5 + bPhase[i]) * 14);
            bTy[i] = periphY + (snapMode ? 0 : Math.cos(t * 0.7 + bPhase[i]) * 3.5);
          }
        }
      }
      return;
    }

    if (formation === "simulator") {
      var sp = Math.max(0, Math.min(1, simState.prob));
      var focusX = width * 0.56;
      var focusY = height * 0.51;
      // Density tightens dramatically as probability rises
      var radiusScale = 1.08 - sp * 0.62; // 1.08 (wide calm) -> 0.46 (tight dense convergence)
      var rxMax = Math.min(width * 0.40, 440) * radiusScale;
      var ryMax = Math.min(height * 0.34, 270) * radiusScale;
      var swirlRate = 0.45 + sp * 2.25;
      var selGrp = simState.speciesGroupIdx;

      for (i = 0; i < n; i++) {
        var isMatchGrp = (bGroupIdx[i] === selGrp);
        var radial = (isMatchGrp ? 0.16 : 0.28) + Math.sqrt(bSeed[i]) * (isMatchGrp ? 0.52 : 0.72);
        var angle0 = bSeed2[i] * Math.PI * 2;
        var angS = angle0 + (snapMode ? 0 : t * swirlRate * (1.25 - radial * 0.5));
        // Slight aerodynamic glide-slope funnel skew
        var ex = Math.cos(angS) * rxMax * radial;
        var ey = Math.sin(angS) * ryMax * radial + ex * (0.14 * (0.4 + sp));
        bTx[i] = focusX + ex;
        bTy[i] = focusY + ey;
      }
      return;
    }

    if (formation === "lab") {
      var training = labState.training;
      var lossFactor = Math.max(0.08, Math.min(1.0, labState.loss || 0.4));
      var speedMul = training ? (0.7 + (1.0 - lossFactor) * 0.55) : 0.0;

      for (i = 0; i < n; i++) {
        if (training && !snapMode) {
          bLabT[i] += bLabSpeed[i] * speedMul * dt;
          if (bLabT[i] >= 1.0) bLabT[i] -= 1.0;
        }
        var u = bLabT[i]; // 0..1 across 3 inter-layer segments (4 layer planes)
        var segF = u * 3.0;
        var seg = segF >= 3 ? 2 : (segF | 0);
        var local = segF - seg;
        // Smoothstep ease through each neural layer plane
        var smooth = local * local * (3 - 2 * local);

        var xA = LAB_LAYERS[seg].xFrac * width;
        var xB = LAB_LAYERS[seg + 1].xFrac * width;
        var aA = seg === 0 ? bLabA0[i] : (seg === 1 ? bLabA1[i] : bLabA2[i]);
        var aB = seg === 0 ? bLabA1[i] : (seg === 1 ? bLabA2[i] : bLabA3[i]);
        var yA = labAnchorY(seg, aA);
        var yB = labAnchorY(seg + 1, aB);

        if (!training) {
          // Poised lattice on the 4 vertical layer planes
          var planeIdx = i % 4;
          var anc = planeIdx === 0 ? bLabA0[i] : (planeIdx === 1 ? bLabA1[i] : (planeIdx === 2 ? bLabA2[i] : bLabA3[i]));
          bTx[i] = LAB_LAYERS[planeIdx].xFrac * width + (bSeed[i] - 0.5) * 16;
          bTy[i] = labAnchorY(planeIdx, anc) + (bSeed2[i] - 0.5) * 14;
        } else {
          var arc = Math.sin(local * Math.PI) * ((bSeed[i] - 0.5) * 34 * lossFactor);
          bTx[i] = xA + (xB - xA) * smooth;
          bTy[i] = yA + (yB - yA) * smooth + arc;
        }
      }
      return;
    }

    // Default / "calm" formation: gentle soaring echelons + perched airfield horizon line
    var perchedCut = Math.floor(n * 0.35);
    var perchY = height * 0.81;
    var marginX = Math.max(24, width * 0.06);
    var spanW = Math.max(120, width - marginX * 2);
    var driftSpeed = calmFormState.band === "HIGH" ? 26 : (calmFormState.band === "MODERATE" ? 18 : 12);

    for (i = 0; i < n; i++) {
      if (i < perchedCut) {
        // Gently perched along subtle horizon line
        var pf = (i + 0.5) / Math.max(1, perchedCut);
        var perchWave = Math.sin(pf * Math.PI * 2) * 8;
        bTx[i] = marginX + pf * spanW;
        bTy[i] = perchY + perchWave + (bSeed2[i] - 0.5) * 10 + (snapMode ? 0 : Math.sin(t * 1.2 + bPhase[i]) * 1.4);
      } else {
        // Gentle soaring horizon echelons across upper sky
        var sf = (i - perchedCut) / Math.max(1, n - perchedCut);
        var ribbon = i % 3;
        var baseX = (sf * width + (snapMode ? 0 : t * driftSpeed * (0.75 + ribbon * 0.22))) % (width + 60) - 30;
        var baseY = height * (0.24 + ribbon * 0.14) + Math.sin(baseX * 0.006 + ribbon * 1.7 + (snapMode ? 0 : t * 0.35)) * 28;
        bTx[i] = baseX;
        bTy[i] = baseY + (bSeed[i] - 0.5) * 26;
      }
    }
  }

  /* ------------------------------------------------------------------------
     4. Physics Step (Damped Spring Interpolation)
     ------------------------------------------------------------------------ */
  function stepPhysics(dt, snap) {
    var n = activeBirds;
    if (snap) {
      for (var s = 0; s < n; s++) {
        bPx[s] = bTx[s];
        bPy[s] = bTy[s];
        bVx[s] = 0;
        bVy[s] = 0;
      }
      return;
    }

    // Snappier spring in simulator & lab, graceful organic murmuration spring in timeline/radar/calm
    var kSpring = formation === "simulator" ? 22.0 : (formation === "lab" ? 28.0 : 12.5);
    var damping = formation === "simulator" ? 7.2 : (formation === "lab" ? 8.8 : 5.4);
    var flapMul = formation === "simulator"
      ? (0.85 + simState.prob * 1.9)
      : (formation === "radar" ? (0.95 + radarState.prob * 1.1) : (formation === "calm" ? 0.65 : 1.0));

    // Clamp dt for unconditional spring stability
    var h = Math.min(0.04, Math.max(0.001, dt));

    for (var i = 0; i < n; i++) {
      var dx = bTx[i] - bPx[i];
      var dy = bTy[i] - bPy[i];

      // In lab stream wrap-around or calm horizon wrap-around, teleport cleanly across wrap seam
      if ((formation === "lab" || formation === "calm") && Math.abs(dx) > width * 0.55) {
        bPx[i] = bTx[i];
        bPy[i] = bTy[i];
        bVx[i] = 0;
        bVy[i] = 0;
      } else {
        var ax = dx * kSpring - bVx[i] * damping;
        var ay = dy * kSpring - bVy[i] * damping;
        bVx[i] += ax * h;
        bVy[i] += ay * h;
        bPx[i] += bVx[i] * h;
        bPy[i] += bVy[i] * h;
      }

      bPhase[i] += bFlap[i] * flapMul * h;
    }
  }

  /* ------------------------------------------------------------------------
     5. Rendering Pipeline (Batched Strokes + Pre-rendered Glow Sprites)
     ------------------------------------------------------------------------ */
  function lerp3(cur, tgt, f) {
    cur[0] += (tgt[0] - cur[0]) * f;
    cur[1] += (tgt[1] - cur[1]) * f;
    cur[2] += (tgt[2] - cur[2]) * f;
  }

  function rgb(a, alpha) {
    var r = a[0] | 0;
    var g = a[1] | 0;
    var b = a[2] | 0;
    return alpha !== undefined ? ("rgba(" + r + "," + g + "," + b + "," + alpha + ")") : ("rgb(" + r + "," + g + "," + b + ")");
  }

  function blendFog(c, fogR, fogG, fogB, a) {
    var inv = 1 - a;
    return "rgb(" +
      ((c[0] * inv + fogR * a) | 0) + "," +
      ((c[1] * inv + fogG * a) | 0) + "," +
      ((c[2] * inv + fogB * a) | 0) + ")";
  }

  function drawSkyAndGuides(isStatic) {
    // 1. Sky gradient with S2 Fog of the Unknown folded mathematically into stops (single full-screen fill!)
    var hazeAlpha = focusDim ? Math.max(0.02, Math.min(0.18, curHaze * 0.22)) : Math.max(0.03, Math.min(0.48, curHaze * 0.58));
    var grad = ctx.createLinearGradient(0, 0, 0, height);
    var isDay = themeMode === "day";
    var fogR = isDay ? 240 : 28, fogG = isDay ? 236 : 42, fogB = isDay ? 228 : 58;
    grad.addColorStop(0, blendFog(curTop, fogR, fogG, fogB, hazeAlpha * 0.32));
    grad.addColorStop(0.58, blendFog(curMid, fogR, fogG, fogB, hazeAlpha * 0.68));
    grad.addColorStop(1, blendFog(curBot, fogR, fogG, fogB, hazeAlpha * 0.88));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // When content cards are in focus, keep backdrop purely serene (sky + soft ambient flock only; zero chart/tile/tower bleed!)
    if (focusDim) return;

    // 2. Subtle airfield horizon runway & control tower silhouette
    var baseY = height;
    ctx.fillStyle = isDay ? "rgba(27, 50, 72, 0.14)" : "rgba(4, 11, 24, 0.55)";
    ctx.fillRect(0, baseY - 22, width, 22);
    ctx.fillStyle = isDay ? "rgba(250, 247, 240, 0.55)" : "rgba(255, 255, 255, 0.14)";
    for (var rx = 20; rx < width; rx += 68) {
      ctx.fillRect(rx, baseY - 10, 28, 2);
    }
    var tx = Math.max(width - 140, width * 0.84);
    ctx.fillStyle = isDay ? "rgba(27, 50, 72, 0.16)" : "rgba(4, 11, 24, 0.62)";
    ctx.fillRect(tx, baseY - 82, 16, 60);
    ctx.fillRect(tx - 10, baseY - 96, 36, 14);
    ctx.fillStyle = isDay ? "rgba(27, 94, 134, 0.36)" : "rgba(77, 182, 172, 0.42)";
    ctx.fillRect(tx - 5, baseY - 92, 26, 5);

    // 3. Subtle formation architectural guides (low contrast so data birds lead)
    if (formation === "timeline" && dataStats) {
      var tb = getTimelineBox();
      var yrMax = dataStats.yrMaxTotal;
      var curFY = flightActive ? flightYearFloat : (YEAR_MAX + 1);

      // Baseline
      ctx.strokeStyle = "rgba(167, 192, 224, 0.22)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(tb.left, tb.baseY + 2);
      ctx.lineTo(tb.right, tb.baseY + 2);
      ctx.stroke();

      // Translucent column silhouettes driven by real yrTotal
      var barW = Math.max(2, tb.slotW * 0.66);
      for (var yi = 0; yi < N_YEARS; yi++) {
        var yr = YEAR_MIN + yi;
        var cx = tb.left + (yi + 0.5) * tb.slotW;
        var colH = (dataStats.yrTotal[yi] / yrMax) * tb.maxH;
        var arrived = !flightActive || yr <= curFY;
        if (yr === 2026) {
          ctx.fillStyle = arrived ? "rgba(245, 158, 11, 0.12)" : "rgba(255,255,255,0.02)";
        } else {
          ctx.fillStyle = arrived ? "rgba(86, 180, 233, 0.085)" : "rgba(255,255,255,0.02)";
        }
        ctx.fillRect(cx - barW * 0.5, tb.baseY - colH, barW, colH);
      }

      // Year axis labels (every 5 years + 2026)
      ctx.fillStyle = "rgba(207, 224, 247, 0.56)";
      ctx.font = (width <= 640 ? "10px" : "11px") + " system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      for (var yTick = 0; yTick < N_YEARS; yTick++) {
        var yrL = YEAR_MIN + yTick;
        if (yrL === 1990 || yrL === 2026 || yrL % 5 === 0) {
          if (width <= 640 && yrL % 10 !== 0 && yrL !== 2026) continue;
          var lx = tb.left + (yTick + 0.5) * tb.slotW;
          ctx.fillText(yrL === 2026 ? "'26*" : String(yrL), lx, tb.baseY + 16);
        }
      }

      // 2020 COVID dip marker
      var dipX = tb.left + (2020 - YEAR_MIN + 0.5) * tb.slotW;
      ctx.strokeStyle = "rgba(213, 94, 0, 0.34)";
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(dipX, tb.topY);
      ctx.lineTo(dipX, tb.baseY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Active Year Flight scanner & subtle watermark
      if (flightActive) {
        var scanIdx = Math.max(0, Math.min(N_YEARS - 1, flightYearFloat - YEAR_MIN));
        var scanX = tb.left + (scanIdx + 0.5) * tb.slotW;
        ctx.strokeStyle = "rgba(245, 158, 11, 0.65)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(scanX, tb.topY - 26);
        ctx.lineTo(scanX, tb.baseY + 4);
        ctx.stroke();

        var dispY = Math.min(YEAR_MAX, Math.floor(flightYearFloat));
        ctx.fillStyle = "rgba(244, 248, 255, 0.16)";
        ctx.font = "800 " + (width <= 640 ? "44px" : "76px") + " system-ui, -apple-system, sans-serif";
        ctx.textAlign = "right";
        ctx.fillText(String(dispY), tb.right, tb.topY + 46);
      }
      return;
    }

    if (formation === "radar" && dataStats) {
      var gb = getRadarGridBox();
      var pad = Math.max(2, gb.cell * 0.08);
      var boxSz = gb.cell - pad * 2;
      var tgtTileIdx = radarState.tileIdx;

      ctx.font = "700 " + Math.max(8, Math.floor(gb.cell * 0.22)) + "px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      for (var tIdx = 0; tIdx < US_TILE_MAP.length; tIdx++) {
        var tile = US_TILE_MAP[tIdx];
        var tx0 = gb.x0 + (tile.c - 1) * gb.cell + pad;
        var ty0 = gb.y0 + (tile.r - 1) * gb.cell + pad;
        var isTarget = (tIdx === tgtTileIdx);
        var volFrac = Math.sqrt(dataStats.tileTotal[tIdx] / dataStats.tileMax);

        if (isTarget) {
          var bandHex = BAND_COLORS[radarState.band] || AMBER_SPARK;
          ctx.fillStyle = "rgba(245, 158, 11, 0.18)";
          ctx.strokeStyle = bandHex;
          ctx.lineWidth = 1.8;
        } else {
          ctx.fillStyle = "rgba(86, 180, 233, " + (0.04 + volFrac * 0.10).toFixed(3) + ")";
          ctx.strokeStyle = "rgba(167, 192, 224, 0.18)";
          ctx.lineWidth = 1;
        }
        ctx.fillRect(tx0, ty0, boxSz, boxSz);
        ctx.strokeRect(tx0, ty0, boxSz, boxSz);

        ctx.fillStyle = isTarget ? "rgba(255, 245, 220, 0.92)" : "rgba(207, 224, 247, 0.42)";
        ctx.fillText(tile.code, tx0 + boxSz * 0.5, ty0 + boxSz * 0.5);
      }
      ctx.textBaseline = "alphabetic";

      // Concentric radar range rings + sweep around selected target tile
      if (tgtTileIdx >= 0 && tgtTileIdx < US_TILE_MAP.length) {
        var tt = US_TILE_MAP[tgtTileIdx];
        var rcx = gb.x0 + (tt.c - 0.5) * gb.cell;
        var rcy = gb.y0 + (tt.r - 0.5) * gb.cell;
        var rCol = BAND_COLORS[radarState.band] || AMBER_SPARK;
        var baseR = Math.max(24, gb.cell * (0.72 + radarState.prob * 0.35));

        ctx.strokeStyle = rCol;
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = 1.2;
        for (var ring = 0; ring < 3; ring++) {
          ctx.beginPath();
          ctx.ellipse(rcx, rcy, baseR * (0.78 + ring * 0.36), baseR * (0.78 + ring * 0.36) * 0.78, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        if (!isStatic) {
          var sweepAng = elapsed * (1.2 + radarState.prob * 2.2);
          ctx.globalAlpha = 0.45;
          ctx.beginPath();
          ctx.moveTo(rcx, rcy);
          ctx.lineTo(rcx + Math.cos(sweepAng) * baseR * 1.5, rcy + Math.sin(sweepAng) * baseR * 1.5 * 0.78);
          ctx.stroke();
        }
        ctx.globalAlpha = 1.0;
      }
      return;
    }

    if (formation === "simulator") {
      var fx = width * 0.56;
      var fy = height * 0.51;
      var sp = simState.prob;
      var sCol = BAND_COLORS[simState.band] || AMBER_SPARK;
      var rScale = 1.08 - sp * 0.62;
      var rxM = Math.min(width * 0.40, 440) * rScale;
      var ryM = Math.min(height * 0.34, 270) * rScale;

      ctx.strokeStyle = sCol;
      ctx.globalAlpha = 0.20 + sp * 0.22;
      ctx.lineWidth = 1.2;
      for (var sr = 1; sr <= 3; sr++) {
        ctx.beginPath();
        ctx.ellipse(fx, fy, rxM * (sr / 3), ryM * (sr / 3), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Subtle aircraft approach vector line
      ctx.strokeStyle = "rgba(244, 248, 255, 0.24)";
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(fx - rxM * 1.15, fy - ryM * 0.55);
      ctx.lineTo(fx + rxM * 1.05, fy + ryM * 0.45);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1.0;
      return;
    }

    if (formation === "lab") {
      var topL = Math.max(82, height * 0.14);
      var botL = height * 0.85;
      ctx.font = "700 " + (width <= 640 ? "10px" : "12px") + " system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";

      for (var li = 0; li < LAB_LAYERS.length; li++) {
        var L = LAB_LAYERS[li];
        var lxP = L.xFrac * width;

        // Vertical translucent neural plane
        ctx.strokeStyle = "rgba(86, 180, 233, 0.22)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(lxP, topL);
        ctx.lineTo(lxP, botL);
        ctx.stroke();

        // Layer title
        ctx.fillStyle = "rgba(207, 224, 247, 0.62)";
        ctx.fillText(L.name + " (" + L.units + ")", lxP, topL - 10);

        // Anchor nodes
        ctx.fillStyle = li === 3 ? "rgba(245, 158, 11, 0.55)" : "rgba(86, 180, 233, 0.42)";
        for (var ai = 0; ai < L.anchors; ai++) {
          var ay = labAnchorY(li, ai);
          ctx.beginPath();
          ctx.arc(lxP, ay, li === 3 ? 4.5 : 3.0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      return;
    }

    // Calm formation: subtle horizon glide wire
    ctx.strokeStyle = "rgba(207, 224, 247, 0.16)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(width * 0.05, height * 0.81);
    ctx.lineTo(width * 0.95, height * 0.81);
    ctx.stroke();
  }

  function drawBirdsAndSparks(isStatic) {
    var n = activeBirds;
    var i, g;

    // Reset pre-allocated batch buckets (zero allocations)
    for (g = 0; g < GROUP_COLORS.length; g++) {
      groupBucketLen[g] = 0;
    }
    orbitBucketLen = 0;
    sparkListLen = 0;

    var curFY = flightActive ? Math.floor(flightYearFloat) : YEAR_MAX;
    var simProb = simState.prob;
    var simSparkCutoff = formation === "simulator" ? simProb * 0.65 : 0;

    for (i = 0; i < n; i++) {
      var isFutureScout = (formation === "timeline" && flightActive && (YEAR_MIN + bYearIdx[i]) > curFY);
      if (isFutureScout) continue;
      var isOrbit = (formation === "radar" && bRadarOrbitSlot[i] >= 0);

      // Determine amber spark emission
      var emitSpark = false;
      if (bDamaging[i]) {
        emitSpark = true;
      } else if (formation === "simulator" && bSeed[i] < simSparkCutoff) {
        emitSpark = true;
      } else if (isOrbit && radarState.band !== "LOW" && (bRadarOrbitSlot[i] % 3 === 0)) {
        emitSpark = true;
      }

      if (emitSpark) {
        sparkList[sparkListLen++] = i;
      }

      if (isOrbit) {
        orbitBucket[orbitBucketLen++] = i;
      } else {
        var grp = bGroupIdx[i];
        groupBuckets[grp][groupBucketLen[grp]++] = i;
      }
    }

    // Pass 1: Pre-rendered soft glow sprites for damaging & high-risk spark birds (muted in Sober Mode & Day focus-dim)
    if (sparkListLen > 0 && spriteAmber && !soberMode) {
      var glowSpr = (formation === "radar" && radarState.band === "HIGH")
        ? spriteHigh
        : (formation === "simulator" && simState.band === "HIGH" ? spriteHigh : spriteAmber);
      ctx.globalAlpha = focusDim ? (themeMode === "day" ? 0.25 : 0.42) : (themeMode === "day" ? 0.65 : 0.90);
      for (var si = 0; si < sparkListLen; si++) {
        var idxS = sparkList[si];
        var pulse = isStatic ? 1.0 : (0.85 + 0.25 * Math.sin(elapsed * 5.2 + bPhase[idxS]));
        var rGlow = (bSize[idxS] * 2.0) * pulse;
        ctx.drawImage(glowSpr, bPx[idxS] - rGlow, bPy[idxS] - rGlow, rGlow * 2, rGlow * 2);
      }
      ctx.globalAlpha = 1.0;
    }

    // Pass 2: Batched gull-wing strokes grouped by species color (only <= 15 ctx.stroke calls!)
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = width <= 640 ? 1.55 : 1.75;
    // S2 Fog + Focus Dimming + Sober Mode softly dim & thin the flock behind dense UI areas
    var fogBirdFade = (1.0 - Math.min(0.26, curHaze * 0.28)) * (soberMode ? 0.34 : (focusDim ? 0.48 : 0.94));
    var thinStep = soberMode ? 3 : (focusDim ? 2 : 1);

    for (g = 0; g < GROUP_COLORS.length; g++) {
      var len = groupBucketLen[g];
      if (len === 0) continue;
      var bucket = groupBuckets[g];

      // Subtle emphasis for selected species group in simulator
      var isSimHighlight = (formation === "simulator" && g === simState.speciesGroupIdx);
      ctx.strokeStyle = GROUP_COLORS[g];
      ctx.globalAlpha = (isSimHighlight ? 0.98 : (g === 10 ? 0.70 : 0.90)) * fogBirdFade;
      if (isSimHighlight) ctx.lineWidth = width <= 640 ? 2.1 : 2.35;

      ctx.beginPath();
      for (var bi = 0; bi < len; bi += thinStep) {
        var idx = bucket[bi];
        var bx = bPx[idx];
        var by = bPy[idx];
        var w = bSize[idx] * (isSimHighlight ? 1.22 : 1.0);
        var flap = Math.sin(bPhase[idx]) * w * 0.56;
        // Slight bank tilt from velocity without expensive ctx.rotate
        var tilt = bVy[idx] * 0.008;
        if (tilt > 2.2) tilt = 2.2;
        else if (tilt < -2.2) tilt = -2.2;

        ctx.moveTo(bx - w, by + flap - tilt);
        ctx.lineTo(bx - w * 0.42, by - w * 0.25 + flap * 0.2 - tilt * 0.3);
        ctx.lineTo(bx, by);
        ctx.lineTo(bx + w * 0.42, by - w * 0.25 + flap * 0.2 + tilt * 0.3);
        ctx.lineTo(bx + w, by + flap + tilt);
      }
      ctx.stroke();
      if (isSimHighlight) ctx.lineWidth = width <= 640 ? 1.55 : 1.75;
    }

    // Pass 3: Radar orbiting sub-flock tinted to risk band color
    if (orbitBucketLen > 0) {
      ctx.strokeStyle = BAND_COLORS[radarState.band] || AMBER_SPARK;
      ctx.globalAlpha = focusDim ? 0.24 : 0.96;
      ctx.lineWidth = width <= 640 ? 1.85 : 2.05;
      ctx.beginPath();
      for (var oi = 0; oi < orbitBucketLen; oi++) {
        var oIdx = orbitBucket[oi];
        var ox = bPx[oIdx];
        var oy = bPy[oIdx];
        var ow = bSize[oIdx] * 1.15;
        var oflap = Math.sin(bPhase[oIdx]) * ow * 0.60;
        ctx.moveTo(ox - ow, oy + oflap);
        ctx.lineTo(ox - ow * 0.42, oy - ow * 0.26 + oflap * 0.2);
        ctx.lineTo(ox, oy);
        ctx.lineTo(ox + ow * 0.42, oy - ow * 0.26 + oflap * 0.2);
        ctx.lineTo(ox + ow, oy + oflap);
      }
      ctx.stroke();
    }

    // Pass 4: Crisp amber glint cores on damaging birds (suppressed behind focused UI cards and in Sober Mode)
    if (sparkListLen > 0 && !focusDim && !soberMode) {
      ctx.fillStyle = "#FDE68A";
      ctx.globalAlpha = 0.92;
      ctx.beginPath();
      for (var ci = 0; ci < sparkListLen; ci++) {
        var cIdx = sparkList[ci];
        var cxP = bPx[cIdx];
        var cyP = bPy[cIdx];
        ctx.moveTo(cxP + 1.8, cyP);
        ctx.arc(cxP, cyP, 1.8, 0, Math.PI * 2);
      }
      ctx.fill();
    }

    ctx.globalAlpha = 1.0;
  }

  function drawS2FogOfUnknown() {
    if (focusDim) return;
    // Lightweight lower-horizon S2 mist band (visible inside Open Murmuration sky window)
    var hazeAlpha = Math.max(0.03, Math.min(0.42, curHaze * 0.48));
    var mistTop = height * 0.68;
    var mistH = height - mistTop;
    var fog = ctx.createLinearGradient(0, mistTop, 0, height);
    var isDay = themeMode === "day";
    var c0 = isDay ? "rgba(244, 239, 228, 0.0)" : "rgba(28, 42, 58, 0.0)";
    var c1 = isDay ? ("rgba(236, 230, 218, " + (hazeAlpha * 0.48).toFixed(3) + ")") : ("rgba(34, 52, 72, " + (hazeAlpha * 0.48).toFixed(3) + ")");
    var c2 = isDay ? ("rgba(226, 219, 206, " + (hazeAlpha * 0.72).toFixed(3) + ")") : ("rgba(22, 34, 49, " + (hazeAlpha * 0.72).toFixed(3) + ")");
    fog.addColorStop(0.0, c0);
    fog.addColorStop(0.55, c1);
    fog.addColorStop(1.0, c2);
    ctx.fillStyle = fog;
    ctx.fillRect(0, mistTop, width, mistH);
  }

  /* ------------------------------------------------------------------------
     6. Main Render Frame, Year Flight Progression & Adaptive Throttling
     ------------------------------------------------------------------------ */
  function syncTargetAtmosphere() {
    if (!dataStats) return;
    if (formation === "radar") {
      targetBand = radarState.band || "MODERATE";
      targetHaze = typeof radarState.haze === "number" ? radarState.haze : dataStats.unknownShare;
    } else if (formation === "simulator") {
      targetBand = simState.band || "MODERATE";
      targetHaze = typeof simState.haze === "number" ? simState.haze : dataStats.unknownShare;
    } else if (formation === "calm") {
      targetBand = calmFormState.band || "LOW";
      targetHaze = typeof calmFormState.haze === "number" ? calmFormState.haze : dataStats.unknownShare;
    } else if (formation === "lab") {
      targetBand = "LOW";
      targetHaze = typeof labState.haze === "number" ? labState.haze : (dataStats.unknownShare * 0.65);
    } else {
      // timeline
      targetBand = "LOW";
      if (flightActive) {
        var fyIdx = Math.max(0, Math.min(N_YEARS - 1, Math.floor(flightYearFloat) - YEAR_MIN));
        var fyTot = dataStats.yrTotal[fyIdx];
        targetHaze = fyTot > 0 ? (dataStats.yrUnk[fyIdx] / fyTot) : dataStats.unknownShare;
      } else {
        targetHaze = dataStats.unknownShare;
      }
    }
  }

  function advanceYearFlight(dt) {
    if (!flightActive || !dataStats) return;
    flightElapsed += dt;
    var prog = Math.min(1.0, flightElapsed / flightDuration);
    flightYearFloat = YEAR_MIN + prog * (YEAR_MAX - YEAR_MIN);
    var curYr = Math.min(YEAR_MAX, Math.floor(flightYearFloat));

    if (curYr !== flightLastNotifiedYear || prog >= 1.0) {
      flightLastNotifiedYear = curYr;
      var yi = curYr - YEAR_MIN;
      var cumRep = 0;
      for (var k = 0; k <= yi; k++) cumRep += dataStats.yrTotal[k];
      var rep = dataStats.yrTotal[yi];
      var kn = dataStats.yrKnown[yi];
      var dmg = dataStats.yrDmg[yi];
      var unk = dataStats.yrUnk[yi];
      if (typeof flightOnProgress === "function") {
        flightOnProgress({
          year: curYr,
          progress: prog,
          reports: rep,
          damaging: dmg,
          unknown: unk,
          unkShare: rep > 0 ? unk / rep : 0,
          dmgShare: kn > 0 ? dmg / kn : 0,
          cumulativeReports: cumRep,
          reportsPerBird: reportsPerBird,
        });
      }
    }

    if (prog >= 1.0) {
      flightActive = false;
      var doneCb = flightOnDone;
      flightOnProgress = null;
      flightOnDone = null;
      if (typeof doneCb === "function") {
        doneCb();
      }
    }
  }

  function recordFrameAndAdapt(rawMs) {
    var clamped = Math.max(1.0, Math.min(200.0, rawMs));
    frameTimes[frameTimeIdx] = clamped;
    frameTimeIdx = (frameTimeIdx + 1) % 30;
    if (frameTimeCount < 30) frameTimeCount++;

    var sum = 0;
    for (var i = 0; i < frameTimeCount; i++) sum += frameTimes[i];
    avgFrameMs = sum / frameTimeCount;

    if (adaptCooldown > 0) {
      adaptCooldown--;
      return;
    }

    if (frameTimeCount >= 30) {
      if (avgFrameMs > 20.0) {
        // Fill-rate guard first: if backing store > 2.2M pixels (e.g. 1440x900@2x on software GPU),
        // step effective DPR smoothly down (2.0 -> 1.5 -> 1.25 -> 1.0) before cutting flock density
        var backingPixels = width * height * dpr * dpr;
        if (dpr > 1.0 && backingPixels > 2200000) {
          dpr = dpr > 1.5 ? 1.5 : (dpr > 1.25 ? 1.25 : 1.0);
          dprStepPending = true;
          adaptCooldown = 30;
          frameTimeCount = 0;
          frameTimeIdx = 0;
        } else if (activeBirds > minBirds) {
          var stepDown = Math.max(16, Math.round(activeBirds * 0.15));
          activeBirds = Math.max(minBirds, activeBirds - stepDown);
          recomputeActiveLayoutIndices();
          adaptCooldown = 30;
        }
      } else if (avgFrameMs < 11.0 && activeBirds < baseTargetBirds) {
        // Gentle recovery only if clearly well above 60fps
        activeBirds = Math.min(baseTargetBirds, activeBirds + 12);
        recomputeActiveLayoutIndices();
        adaptCooldown = 90;
      }
    }
  }

  function applyBackingSize() {
    if (!canvas || !ctx) return;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    dprStepPending = false;
  }

  function renderFrame(dt, isStatic) {
    if (!ctx || !dataStats) return;
    if (dprStepPending) {
      applyBackingSize();
    }

    if (!isStatic && flightActive) {
      advanceYearFlight(dt);
    }

    syncTargetAtmosphere();

    var pal = SKY_PALETTES[targetBand] || SKY_PALETTES.LOW;
    var tweenF = isStatic ? 1.0 : Math.min(1.0, dt * 2.4);
    lerp3(curTop, pal.top, tweenF);
    lerp3(curMid, pal.mid, tweenF);
    lerp3(curBot, pal.bot, tweenF);
    curHaze += (targetHaze - curHaze) * tweenF;

    computeFormationTargets(dt, isStatic);
    stepPhysics(dt, isStatic);

    drawSkyAndGuides(isStatic);
    drawBirdsAndSparks(isStatic);
    drawS2FogOfUnknown();
  }

  function tick(ts) {
    if (calmMode || reducedMotion || document.hidden) {
      rafId = null;
      return;
    }
    var dt = 0.0167;
    if (lastTs > 0) {
      var rawMs = ts - lastTs;
      recordFrameAndAdapt(rawMs);
      dt = Math.min(0.05, Math.max(0.001, rawMs / 1000));
    }
    lastTs = ts;
    elapsed += dt;

    renderFrame(dt, false);

    if (!calmMode && !reducedMotion && !document.hidden) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = null;
    }
  }

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    lastTs = 0;
  }

  function startLoop() {
    if (!initialized) return;
    if (calmMode || reducedMotion || document.hidden) {
      stopLoop();
      renderFrame(0, true);
      return;
    }
    if (rafId === null) {
      lastTs = 0;
      rafId = requestAnimationFrame(tick);
    }
  }

  /* ------------------------------------------------------------------------
     7. Viewport Resize & Adaptive Tier Switching
     ------------------------------------------------------------------------ */
  function resize() {
    if (!canvas || !ctx) return;
    maxDpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth || canvas.clientWidth || 1280;
    height = window.innerHeight || canvas.clientHeight || 720;
    if (!initialized || dpr > maxDpr) {
      dpr = maxDpr;
    }
    applyBackingSize();

    var nowMobile = width <= MOBILE_BREAKPOINT;
    var nextBase = nowMobile ? MOBILE_TARGET : DESKTOP_TARGET;
    var nextMin = nowMobile ? MOBILE_MIN : DESKTOP_MIN;
    if (!initialized || nowMobile !== isMobile) {
      isMobile = nowMobile;
      baseTargetBirds = Math.min(dataStats ? dataStats.poolLen : nextBase, nextBase);
      minBirds = Math.min(baseTargetBirds, nextMin);
      activeBirds = baseTargetBirds;
      recomputeActiveLayoutIndices();
    }

    if (calmMode || reducedMotion) {
      renderFrame(0, true);
    }
  }

  /* ------------------------------------------------------------------------
     8. Public API (window.StrikeMurmuration)
     ------------------------------------------------------------------------ */
  function init(canvasOrId, bundle, opts) {
    destroy();

    if (typeof canvasOrId === "string") {
      canvas = document.getElementById(canvasOrId);
    } else {
      canvas = canvasOrId || document.getElementById("murmuration-canvas") || document.getElementById("sky-canvas");
    }
    if (!canvas) {
      throw new Error("StrikeMurmuration.init: target canvas element not found");
    }
    ctx = canvas.getContext("2d", { alpha: false });

    // Pre-render glow sprites once
    spriteAmber = makeGlowSprite(245, 158, 11, 254, 243, 199);
    spriteHigh = makeGlowSprite(213, 94, 0, 255, 224, 178);
    spriteLow = makeGlowSprite(0, 158, 115, 198, 255, 236);
    spriteAccent = makeGlowSprite(86, 180, 233, 224, 244, 255);

    ingestBundle(bundle || root.STRIKESENSE);

    // Check prefers-reduced-motion
    reducedMq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    reducedMotion = Boolean(reducedMq && reducedMq.matches);
    if (opts && typeof opts.calm === "boolean") {
      calmMode = opts.calm;
    }
    if (opts && opts.formation) {
      formation = opts.formation;
    }

    // Reset rolling frame stats
    frameTimeIdx = 0;
    frameTimeCount = 0;
    avgFrameMs = 16.67;
    adaptCooldown = 0;
    elapsed = 0;

    resize();
    initialized = true;

    // Snap initial particle positions cleanly to initial formation so frame 1 is immediately legible
    computeFormationTargets(0, true);
    stepPhysics(0, true);

    onResizeBound = function () { resize(); };
    onVisBound = function () {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    };
    onReducedBound = function (e) {
      reducedMotion = Boolean(e.matches);
      if (reducedMotion) {
        stopLoop();
        renderFrame(0, true);
      } else {
        startLoop();
      }
    };

    window.addEventListener("resize", onResizeBound);
    document.addEventListener("visibilitychange", onVisBound);
    if (reducedMq && reducedMq.addEventListener) {
      reducedMq.addEventListener("change", onReducedBound);
    }

    renderFrame(0, calmMode || reducedMotion);
    if (!calmMode && !reducedMotion && !document.hidden) {
      startLoop();
    }

    return api;
  }

  function setFormation(name, opts) {
    var valid = { timeline: 1, radar: 1, simulator: 1, lab: 1, calm: 1 };
    if (!valid[name]) return;
    if (name !== "timeline" && flightActive) {
      stopYearFlight();
    }
    formation = name;
    if (opts) {
      if (name === "radar") setRadarTarget(opts);
      else if (name === "simulator") setSimulatorState(opts);
      else if (name === "lab") setLabState(opts);
      else if (name === "calm") setCalmFormation(opts);
    }
    if (calmMode || reducedMotion) {
      renderFrame(0, true);
    } else {
      startLoop();
    }
  }

  function startYearFlight(onProgress, onDone, opts) {
    if (!initialized || !dataStats) return;
    formation = "timeline";
    flightDuration = (opts && typeof opts.durationSec === "number" && opts.durationSec > 0) ? opts.durationSec : 20.0;
    flightOnProgress = typeof onProgress === "function" ? onProgress : null;
    flightOnDone = typeof onDone === "function" ? onDone : null;

    if (calmMode || reducedMotion) {
      // Static calm mode: render full 1990-2026 frame with zero RAF loop
      flightActive = false;
      flightYearFloat = YEAR_MAX;
      renderFrame(0, true);
      if (flightOnProgress) {
        var lastIdx = YEAR_MAX - YEAR_MIN;
        var rep = dataStats.yrTotal[lastIdx];
        var kn = dataStats.yrKnown[lastIdx];
        flightOnProgress({
          year: YEAR_MAX,
          progress: 1.0,
          reports: rep,
          damaging: dataStats.yrDmg[lastIdx],
          unknown: dataStats.yrUnk[lastIdx],
          unkShare: rep > 0 ? dataStats.yrUnk[lastIdx] / rep : 0,
          dmgShare: kn > 0 ? dataStats.yrDmg[lastIdx] / kn : 0,
          cumulativeReports: dataStats.totalReports,
          reportsPerBird: reportsPerBird,
        });
      }
      if (flightOnDone) flightOnDone();
      return;
    }

    flightActive = true;
    flightElapsed = 0;
    flightYearFloat = YEAR_MIN;
    flightLastNotifiedYear = -1;
    // Stage birds from > 1990 above the horizon so the flock grows year-by-year
    var tbInit = getTimelineBox();
    for (var fi = 0; fi < activeBirds; fi++) {
      if (YEAR_MIN + bYearIdx[fi] > YEAR_MIN) {
        var cxF = tbInit.left + (bYearIdx[fi] + 0.5) * tbInit.slotW;
        bPx[fi] = cxF + 28;
        bPy[fi] = -24 - bSeed2[fi] * 48;
        bVx[fi] = 0;
        bVy[fi] = 0;
      }
    }
    startLoop();
  }

  function stopYearFlight() {
    flightActive = false;
    flightOnProgress = null;
    flightOnDone = null;
    if (calmMode || reducedMotion) {
      renderFrame(0, true);
    }
  }

  function setRadarTarget(opts) {
    if (!opts) return;
    if (opts.stateCode && TILE_BY_CODE.hasOwnProperty(opts.stateCode)) {
      radarState.stateCode = opts.stateCode;
      radarState.tileIdx = TILE_BY_CODE[opts.stateCode];
    }
    if (opts.airportId) radarState.airportId = opts.airportId;
    if (typeof opts.prob === "number" && isFinite(opts.prob)) {
      radarState.prob = Math.max(0, Math.min(1, opts.prob));
      if (!opts.band) {
        radarState.band = radarState.prob >= 0.67 ? "HIGH" : (radarState.prob >= 0.33 ? "MODERATE" : "LOW");
      }
    }
    if (opts.band) radarState.band = opts.band;
    if (typeof opts.haze === "number" && isFinite(opts.haze)) {
      radarState.haze = Math.max(0, Math.min(1, opts.haze));
    }
    recomputeRadarOrbits();
    if (calmMode || reducedMotion) {
      renderFrame(0, true);
    }
  }

  function setSimulatorState(opts) {
    if (!opts) return;
    if (typeof opts.prob === "number" && isFinite(opts.prob)) {
      simState.prob = Math.max(0, Math.min(1, opts.prob));
      if (!opts.band) {
        simState.band = simState.prob >= 0.30 ? "HIGH" : (simState.prob >= 0.10 ? "MODERATE" : "LOW");
      }
    }
    if (opts.band) simState.band = opts.band;
    if (typeof opts.speciesGroupIdx === "number") {
      simState.speciesGroupIdx = Math.max(0, Math.min(GROUP_COLORS.length - 1, opts.speciesGroupIdx | 0));
    }
    if (opts.speciesName) simState.speciesName = opts.speciesName;
    if (opts.airportId) simState.airportId = opts.airportId;
    if (typeof opts.haze === "number" && isFinite(opts.haze)) {
      simState.haze = Math.max(0, Math.min(1, opts.haze));
    }
    if (calmMode || reducedMotion) {
      renderFrame(0, true);
    }
  }

  function setLabState(opts) {
    if (!opts) return;
    if (typeof opts.training === "boolean") labState.training = opts.training;
    if (typeof opts.epoch === "number") labState.epoch = opts.epoch;
    if (typeof opts.loss === "number" && isFinite(opts.loss)) labState.loss = opts.loss;
    if (typeof opts.haze === "number" && isFinite(opts.haze)) {
      labState.haze = Math.max(0, Math.min(1, opts.haze));
    }
    if (calmMode || reducedMotion) {
      renderFrame(0, true);
    }
  }

  function setCalmFormation(opts) {
    if (!opts) return;
    if (opts.band) calmFormState.band = opts.band;
    if (typeof opts.prob === "number" && isFinite(opts.prob)) {
      calmFormState.prob = Math.max(0, Math.min(1, opts.prob));
    }
    if (typeof opts.haze === "number" && isFinite(opts.haze)) {
      calmFormState.haze = Math.max(0, Math.min(1, opts.haze));
    }
    if (calmMode || reducedMotion) {
      renderFrame(0, true);
    }
  }

  function setTheme(mode) {
    themeMode = mode === "dusk" ? "dusk" : "day";
    SKY_PALETTES = themeMode === "dusk" ? SKY_PALETTES_DUSK : SKY_PALETTES_DAY;
    GROUP_COLORS = themeMode === "dusk" ? GROUP_COLORS_DUSK : GROUP_COLORS_DAY;
    var pal = SKY_PALETTES[targetBand] || SKY_PALETTES.LOW;
    curTop = pal.top.slice();
    curMid = pal.mid.slice();
    curBot = pal.bot.slice();
    if (initialized) {
      renderFrame(0, calmMode || reducedMotion);
    }
  }

  function setSoberMode(on) {
    soberMode = Boolean(on);
    if (initialized) {
      renderFrame(0, calmMode || reducedMotion);
    }
  }

  function setFocusDim(on) {
    focusDim = Boolean(on);
    if (initialized && (calmMode || reducedMotion)) {
      renderFrame(0, true);
    }
  }

  function setCalmMode(on) {
    calmMode = Boolean(on);
    if (calmMode) {
      flightActive = false;
      stopLoop();
      renderFrame(0, true);
    } else if (!reducedMotion) {
      frameTimeCount = 0;
      frameTimeIdx = 0;
      startLoop();
    }
  }

  function getMetrics() {
    var isCalm = calmMode || reducedMotion;
    var fpsVal = isCalm ? 0 : (avgFrameMs > 0 ? Math.round((1000 / avgFrameMs) * 10) / 10 : 0);
    return {
      fps: fpsVal,
      avgFrameMs: isCalm ? 0 : Math.round(avgFrameMs * 100) / 100,
      activeBirds: activeBirds,
      reportsPerBird: reportsPerBird,
      formation: formation,
      calm: isCalm,
      rafActive: rafId !== null,
      yearFlightActive: flightActive,
      flightYear: flightActive ? Math.min(YEAR_MAX, Math.floor(flightYearFloat)) : null,
      haze: Math.round(curHaze * 1000) / 1000,
      effectiveDpr: dpr,
      totalReports: dataStats ? dataStats.totalReports : 0,
    };
  }

  function getDataSummary() {
    if (!dataStats) return null;
    return {
      totalReports: dataStats.totalReports,
      knownReports: dataStats.knownReports,
      damagingReports: dataStats.damagingReports,
      unknownDmgReports: dataStats.unknownDmgReports,
      unknownShare: dataStats.unknownShare,
      damagingShare: dataStats.damagingShare,
      peakYear: dataStats.peakYear,
      peakReports: dataStats.peakReports,
      reportsPerBird: reportsPerBird,
      activeBirds: activeBirds,
      groups: dataStats.groups.slice(),
      groupColors: GROUP_COLORS.slice(),
    };
  }

  function destroy() {
    stopLoop();
    flightActive = false;
    if (onResizeBound) {
      window.removeEventListener("resize", onResizeBound);
      onResizeBound = null;
    }
    if (onVisBound) {
      document.removeEventListener("visibilitychange", onVisBound);
      onVisBound = null;
    }
    if (reducedMq && onReducedBound && reducedMq.removeEventListener) {
      reducedMq.removeEventListener("change", onReducedBound);
      onReducedBound = null;
    }
    initialized = false;
  }

  var api = {
    init: init,
    setFormation: setFormation,
    startYearFlight: startYearFlight,
    stopYearFlight: stopYearFlight,
    setRadarTarget: setRadarTarget,
    setSimulatorState: setSimulatorState,
    setLabState: setLabState,
    setCalmFormation: setCalmFormation,
    setCalmMode: setCalmMode,
    setTheme: setTheme,
    setSoberMode: setSoberMode,
    setFocusDim: setFocusDim,
    getMetrics: getMetrics,
    getDataSummary: getDataSummary,
    destroy: destroy,
    US_TILE_MAP: US_TILE_MAP,
    GROUP_COLORS: GROUP_COLORS,
  };

  root.StrikeMurmuration = api;
})(window);
