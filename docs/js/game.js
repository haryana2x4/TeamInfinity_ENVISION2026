/* ==========================================================================
   StrikeSense PS08 (v6 FIELD GUIDE x FLIGHT DECK) — Beat the AI (docs/js/game.js)
   Held-out TEST (2024-2025) round-by-round challenge with Blind Mode toggle,
   ATC strip header, theme-safe tokens, and calm encouraging copy.
   ========================================================================== */
(function (root) {
  "use strict";

  var session = null;

  /* UI-RANDOM-ONLY seeded generator */
  function makeSeededRng(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffleInPlace(arr, rng) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr;
  }

  function startNewGame(bundle, seed, blindMode) {
    var all = bundle.game.rounds;
    var pos = [], neg = [];
    for (var i = 0; i < all.length; i++) {
      if (all[i].y === 1) pos.push(all[i]);
      else neg.push(all[i]);
    }
    var rng = makeSeededRng(seed);
    shuffleInPlace(pos, rng);
    shuffleInPlace(neg, rng);
    var deck = shuffleInPlace(pos.slice(0, 5).concat(neg.slice(0, 5)), rng);
    session = {
      seed: seed,
      blindMode: Boolean(blindMode),
      deck: deck,
      idx: 0,
      humanScore: 0,
      aiScore: 0,
      streak: 0,
      bestStreak: 0,
      revealed: null,
      history: [],
    };
  }

  function getBestScore() {
    try {
      return parseInt(localStorage.getItem("strikesense_game_best") || "0", 10) || 0;
    } catch (e) {
      return 0;
    }
  }

  function saveBestScore(sc) {
    try {
      var prev = getBestScore();
      if (sc > prev) localStorage.setItem("strikesense_game_best", String(sc));
    } catch (e) {}
  }

  function renderGame(container, bundle, st, rerender) {
    var R = root.StrikeReceipts;
    var C = root.StrikeCharts;
    var esc = R.escHtml;
    var champName = bundle.arena ? bundle.arena.champion_key : "RadarNet";

    if (!session) startNewGame(bundle, 2026, false);
    var best = getBestScore();

    // End screen ONLY after Round 10
    if (session.idx >= session.deck.length) {
      saveBestScore(session.humanScore);
      best = getBestScore();
      var humanWon = session.humanScore > session.aiScore;
      var verdict = humanWon
        ? "You finished ahead of " + champName + " on this held-out draw."
        : (session.humanScore === session.aiScore
          ? "Dead heat with " + champName + " across all 10 unseen airport-years."
          : champName + " edged ahead on this held-out draw.");

      root.StrikeSky.setSkyState({
        formation: "calm",
        prob: humanWon ? 0.20 : 0.60,
        band: humanWon ? "LOW" : "MODERATE",
        haze: 0.18,
        hazeLegendHtml:
          "Fog of the Unknown (S2): Final scorecard across " +
          R.num("10", "game.score") + " unseen held-out TEST airport-years (2024\u20132025).",
      });
      root.StrikeMascot.updateMascot(
        humanWon ? "LOW" : "MODERATE",
        verdict + " Best streak: " + session.bestStreak + "."
      );

      var rowsHtml = session.history.map(function (h, i) {
        var ap = bundle.dict.airports[h.round.a];
        return (
          "<tr><td>" + (i + 1) + "</td><td><strong>" + esc(ap.id) + "</strong> (" + esc(ap.state) + ") \u00B7 " + h.round.year + "</td>" +
          "<td>" + (h.round.y === 1 ? "YES (" + h.round.n_dmg + ")" : "NO (0)") + "</td>" +
          "<td>" + (h.humanYes ? "YES" : "NO") + (h.humanOk ? " \u00B7 Hit" : " \u00B7 Miss") + "</td>" +
          "<td>" + (h.aiYes ? "YES" : "NO") + " (" + R.num(C.fmtPct(h.round.p), "game.score") + ")" + (h.aiOk ? " \u00B7 Hit" : " \u00B7 Miss") + "</td></tr>"
        );
      }).join("");

      container.innerHTML =
        '<header class="screen-header"><div><div class="screen-eyebrow">Flight Deck \u00B7 Beat the AI</div>' +
        '<h1 class="screen-headline">' + esc(verdict) + "</h1></div>" +
        '<button type="button" class="btn btn-primary" id="game-restart-btn">Play New 10 Rounds</button></header>' +
        '<div class="card card-enter game-card" aria-live="polite">' +
        '<div class="card-head"><div><h2 class="card-title">Final Score \u2014 Beat the AI (10 Held-Out TEST Rounds)</h2>' +
        '<div class="card-hint">Mode: ' + (session.blindMode ? "Blind Mode (airfield hidden)" : "Standard (airfield shown)") +
        " \u00B7 Longest streak: " + R.num(String(session.bestStreak), "game.score") + "</div></div></div>" +
        '<div class="kpi-grid" style="grid-template-columns:repeat(auto-fit,minmax(140px,1fr));margin-bottom:14px;">' +
        '<div class="kpi-card"><div class="kpi-label">Your Score</div><div class="kpi-value">' + R.num(session.humanScore + " / 10", "game.score") + "</div></div>" +
        '<div class="kpi-card"><div class="kpi-label">' + esc(champName) + '</div><div class="kpi-value">' + R.num(session.aiScore + " / 10", "game.score") + "</div></div>" +
        '<div class="kpi-card"><div class="kpi-label">Best Streak</div><div class="kpi-value">' + R.num(String(session.bestStreak), "game.score") + "</div></div>" +
        '<div class="kpi-card"><div class="kpi-label">Personal Best</div><div class="kpi-value">' + R.num(best + " / 10", "game.score") + "</div></div>" +
        "</div>" +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>#</th><th>Airfield &amp; Year</th><th>Actual (Count)</th><th>You</th><th>' + esc(champName) + ' (p&ge;0.5)</th></tr></thead><tbody>' + rowsHtml + "</tbody></table></div>" +
        "</div>";

      var rb = container.querySelector("#game-restart-btn");
      if (rb) rb.addEventListener("click", function () {
        startNewGame(bundle, session.seed + 37, session.blindMode);
        rerender();
      });
      return;
    }

    // Active Round Card (1 round at a time)
    var rd = session.deck[session.idx];
    var ap = bundle.dict.airports[rd.a];
    var rev = session.revealed;

    var skyBand = rev ? (rev.humanOk ? "LOW" : "HIGH") : "MODERATE";
    var skyProb = rev ? (rd.y === 1 ? 0.78 : 0.18) : 0.42;
    root.StrikeSky.setSkyState({
      formation: "calm",
      prob: skyProb,
      band: skyBand,
      haze: 0.20,
      hazeLegendHtml:
        "Fog of the Unknown (S2): Round " + (session.idx + 1) + "/10 drawn from " +
        R.num(C.fmtInt(bundle.game.rounds.length), "game.score") + " unseen held-out TEST airport-years (2024\u20132025).",
    });
    root.StrikeMascot.updateMascot(
      skyBand,
      rev
        ? (rev.humanOk ? "Good read. Current streak: " + session.streak + "." : "Tricky logbook year. Ready for the next unseen airfield.")
        : "Round " + (session.idx + 1) + " of 10: review the three prior years and make your call."
    );

    // Progress dots 1..10
    var dotsHtml = "";
    for (var di = 0; di < 10; di++) {
      var cls = "game-dot";
      if (di < session.history.length) cls += session.history[di].humanOk ? " ok" : " miss";
      else if (di === session.idx) cls += " cur";
      dotsHtml += '<span class="' + cls + '" aria-hidden="true"></span>';
    }

    var prevRows = [
      { yr: rd.year - 3, n: rd.prev[0][0], d: rd.prev[0][1] },
      { yr: rd.year - 2, n: rd.prev[1][0], d: rd.prev[1][1] },
      { yr: rd.year - 1, n: rd.prev[2][0], d: rd.prev[2][1] },
    ];
    var prevHtml = prevRows.map(function (pr) {
      return "<tr><td>" + pr.yr + '</td><td class="num">' + R.num(C.fmtInt(pr.n), "game.score") +
        '</td><td class="num">' + R.num(C.fmtInt(pr.d), "game.score") + "</td></tr>";
    }).join("");

    var apCleanName = root.StrikeCopy ? root.StrikeCopy.titleCaseAirport(ap.name) : ap.name;
    var airportTitle = (session.blindMode && !rev)
      ? "Hidden US Airfield (" + esc(ap.state) + " \u00B7 Blind Mode)"
      : esc(ap.id + " \u2014 " + apCleanName + " (" + ap.state + ")");

    var revealHtml = "";
    if (rev) {
      var cntLine = rd.exp_cnt !== null && rd.exp_cnt !== undefined
        ? " \u00B7 CountNet expected " + R.num(rd.exp_cnt.toFixed(1), "count.pred") + " vs actual " + R.num(String(rd.n_dmg), "game.score")
        : "";
      revealHtml =
        '<div class="game-reveal-box ' + (rev.humanOk ? "rev-ok" : "rev-miss") + '">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">' +
        '<span style="font-size:16px;font-weight:700;color:var(--text-primary);">' +
        (rev.humanOk ? "Correct \u2014 " : "Missed \u2014 ") +
        "Actual " + rd.year + ": " +
        (rd.y === 1
          ? '<span style="color:var(--band-high-fg);">YES (' + R.num(String(rd.n_dmg), "game.score") + " damaging)</span>"
          : '<span style="color:var(--band-low-fg);">NO (0 damaging)</span>') +
        "</span>" +
        (session.streak >= 2 ? '<span class="chip chip-warn">Streak: ' + R.num(String(session.streak), "game.score") + "</span>" : "") +
        "</div>" +
        '<div style="font-size:14px;color:var(--text-secondary);">' +
        (session.blindMode ? "Revealed Airfield: <strong>" + esc(ap.id + " \u2014 " + apCleanName) + "</strong> \u00B7 " : "") +
        "You: <strong>" + (rev.humanYes ? "YES" : "NO") + "</strong> \u00B7 " +
        esc(champName) + ": <strong>" + R.num(C.fmtPct(rd.p), "game.score") + "</strong> &rarr; <strong>" + (rev.aiYes ? "YES" : "NO") + "</strong> (" + (rev.aiOk ? "Correct" : "Missed") + ")" +
        cntLine + "</div>" +
        '<div style="margin-top:12px;"><button type="button" class="btn btn-primary" id="game-next-btn">' +
        (session.idx === session.deck.length - 1 ? "See Final Scorecard &rarr;" : "Next Round (" + (session.idx + 2) + "/10) &rarr;") + "</button></div>" +
        "</div>";
    }

    container.innerHTML =
      '<header class="screen-header game-header"><div><div class="screen-eyebrow">Flight Deck \u00B7 Beat the AI</div>' +
      '<h1 class="screen-headline">Read three prior FAA log years and call whether a damaging strike was reported next.</h1></div>' +
      '<button type="button" class="btn' + (session.blindMode ? " btn-primary" : "") + '" id="game-diff-btn" aria-pressed="' + String(session.blindMode) + '" title="Hide or reveal the airfield identity">' +
      (session.blindMode ? "Blind Mode: ON" : "Hide Airport (Blind)") + "</button></header>" +

      '<div class="card card-enter game-card" aria-live="polite">' +
      '<div class="card-head">' +
      '<div><h2 class="card-title">Round ' + R.num(String(session.idx + 1), "game.score") + " of " + R.num("10", "game.score") + '</h2>' +
      '<div class="card-hint">Held-out 2024\u20132025 airfields \u00B7 5 damaging, 5 quiet</div></div>' +
      "</div>" +

      '<div class="game-hud">' +
      '<div class="game-dots" aria-label="Round progress">' + dotsHtml + "</div>" +
      '<div class="chip-row">' +
      '<span class="chip">You: <strong>' + R.num(String(session.humanScore), "game.score") + "</strong></span>" +
      '<span class="chip">AI: <strong>' + R.num(String(session.aiScore), "game.score") + "</strong></span>" +
      '<span class="chip' + (session.streak > 0 ? " chip-info" : "") + '">Streak: <strong>' + R.num(String(session.streak), "game.score") + "</strong></span>" +
      '<span class="chip">Best: <strong>' + R.num(String(best), "game.score") + "</strong></span>" +
      "</div>" +
      "</div>" +

      '<div class="game-round-box" style="padding:16px;border-radius:var(--r-md);background:var(--bg-panel-soft);border:1px solid var(--border);margin:14px 0;">' +
      '<div class="game-strip-bar"><div>' +
      '<div class="fd-micro-label">' + (session.blindMode && !rev ? "FLIGHT STRIP · MASKED" : ("ATC STRIP · " + esc(ap.id) + " · " + esc(ap.state))) + '</div>' +
      '<div style="font-family:var(--font-serif);font-size:var(--t-lg);font-weight:700;color:var(--text-primary);">' + airportTitle + "</div>" +
      "</div>" +
      '<span class="chip chip-info">Target ' + rd.year + "</span></div>" +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Year</th><th class="num">Reports</th><th class="num">Damaging</th></tr></thead><tbody>' + prevHtml + "</tbody></table></div>" +
      "</div>" +

      '<div style="font-size:16px;font-weight:700;text-align:center;color:var(--text-primary);">Was at least one damaging strike reported in ' + rd.year + "?</div>" +
      (rev
        ? revealHtml
        : '<div class="game-choice-row">' +
          '<button type="button" class="btn game-choice-btn" id="game-yes-btn" style="border-color:var(--band-high);background:var(--band-high-bg);color:var(--band-high-fg);">YES \u2014 Damaging Reported</button>' +
          '<button type="button" class="btn game-choice-btn" id="game-no-btn" style="border-color:var(--band-low);background:var(--band-low-bg);color:var(--band-low-fg);">NO \u2014 Zero Damaging</button>' +
          "</div>") +
      "</div>";

    function answer(humanYes) {
      var aiYes = rd.p >= 0.5;
      var humanOk = (humanYes ? 1 : 0) === rd.y;
      var aiOk = (aiYes ? 1 : 0) === rd.y;
      if (humanOk) {
        session.humanScore++;
        session.streak++;
        if (session.streak > session.bestStreak) session.bestStreak = session.streak;
      } else {
        session.streak = 0;
      }
      if (aiOk) session.aiScore++;
      session.revealed = { round: rd, humanYes: humanYes, aiYes: aiYes, humanOk: humanOk, aiOk: aiOk };
      session.history.push(session.revealed);
      rerender();
    }

    var diffBtn = container.querySelector("#game-diff-btn");
    if (diffBtn) {
      diffBtn.addEventListener("click", function () {
        session.blindMode = !session.blindMode;
        rerender();
      });
    }
    var yBtn = container.querySelector("#game-yes-btn");
    var nBtn = container.querySelector("#game-no-btn");
    var nextBtn = container.querySelector("#game-next-btn");
    if (yBtn) yBtn.addEventListener("click", function () { answer(true); });
    if (nBtn) nBtn.addEventListener("click", function () { answer(false); });
    if (nextBtn) nextBtn.addEventListener("click", function () {
      session.idx++;
      session.revealed = null;
      rerender();
    });
  }

  root.StrikeGameScreen = { renderGame: renderGame };
})(window);
