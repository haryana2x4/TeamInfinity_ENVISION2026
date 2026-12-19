/* ==========================================================================
   StrikeSense PS08 (v4 CRUSH Edition) — Beat the AI Game (docs/js/game.js)
   Ticket UI-6:
   - True round-by-round arcade feel (one card at a time, animated reveal)
   - Live Streak & Best Streak counters + Difficulty toggle (Show Airport vs
     Blind Mode — hide airport name!)
   - Final scorecard strictly at the end (after Round 10)
   - Personal best saved via try/catch localStorage; Murmuration "calm" formation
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
        ? "You beat " + champName + " on this held-out draw!"
        : (session.humanScore === session.aiScore ? "Dead heat with " + champName + "!" : champName + " edged ahead on this held-out draw.");

      root.StrikeSky.setSkyState({
        formation: "calm",
        prob: humanWon ? 0.20 : 0.60,
        band: humanWon ? "LOW" : "MODERATE",
        haze: 0.18,
        hazeLegendHtml:
          "Fog of the Unknown (S2): Final scorecard across " +
          R.num("10", "game.score") + " unseen held-out TEST airport-years (2024–2025).",
      });
      root.StrikeMascot.updateMascot(humanWon ? "LOW" : "MODERATE", verdict + " Best streak: " + session.bestStreak + ".");

      var rowsHtml = session.history.map(function (h, i) {
        var ap = bundle.dict.airports[h.round.a];
        return (
          "<tr><td>" + (i + 1) + "</td><td>" + esc(ap.id + " (" + ap.state + ")") + " · " + h.round.year + "</td>" +
          "<td>" + (h.round.y === 1 ? "YES (" + h.round.n_dmg + ")" : "NO (0)") + "</td>" +
          "<td>" + (h.humanYes ? "YES" : "NO") + (h.humanOk ? " \u2705" : " \u274C") + "</td>" +
          "<td>" + (h.aiYes ? "YES" : "NO") + " (" + R.num(C.fmtPct(h.round.p), "game.score") + ")" + (h.aiOk ? " \u2705" : " \u274C") + "</td></tr>"
        );
      }).join("");

      container.innerHTML =
        '<div class="card card-enter game-card" aria-live="polite">' +
        '<div class="card-head"><div><h2 class="card-title">Final Score — Beat the AI (10 Held-Out TEST Rounds)</h2>' +
        '<div class="card-hint">Difficulty: ' + (session.blindMode ? "Blind Mode (airport hidden)" : "Standard (airport shown)") + " · Longest streak: " + R.num(String(session.bestStreak), "game.score") + "</div></div>" +
        '<button type="button" class="btn btn-primary" id="game-restart-btn">Play New 10 Rounds</button></div>' +
        '<p style="font-size:17px;font-weight:800;color:var(--accent);margin:0 0 12px;">' + esc(verdict) + "</p>" +
        '<div class="kpi-grid" style="grid-template-columns:repeat(auto-fit,minmax(140px,1fr));">' +
        '<div class="kpi-card"><div class="kpi-label">Your Score</div><div class="kpi-value">' + R.num(session.humanScore + " / 10", "game.score") + "</div></div>" +
        '<div class="kpi-card"><div class="kpi-label">' + esc(champName) + '</div><div class="kpi-value">' + R.num(session.aiScore + " / 10", "game.score") + "</div></div>" +
        '<div class="kpi-card"><div class="kpi-label">Best Streak</div><div class="kpi-value">' + R.num(String(session.bestStreak), "game.score") + "</div></div>" +
        '<div class="kpi-card"><div class="kpi-label">Personal Best</div><div class="kpi-value">' + R.num(best + " / 10", "game.score") + "</div></div>" +
        "</div>" +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>#</th><th>Airport &amp; Year</th><th>Actual (Count)</th><th>You</th><th>' + esc(champName) + ' (p&ge;0.5)</th></tr></thead><tbody>' + rowsHtml + "</tbody></table></div>" +
        "</div>";

      var rb = container.querySelector("#game-restart-btn");
      if (rb) rb.addEventListener("click", function () {
        startNewGame(bundle, session.seed + 37, session.blindMode);
        rerender();
      });
      return;
    }

    // Active Round Card (1 round at a time!)
    var rd = session.deck[session.idx];
    var ap = bundle.dict.airports[rd.a];
    var rev = session.revealed;

    // Match Murmuration calm formation to revealed outcome or neutral mid-flight
    var skyBand = rev ? (rev.humanOk ? "LOW" : "HIGH") : "MODERATE";
    var skyProb = rev ? (rd.y === 1 ? 0.78 : 0.18) : 0.42;
    root.StrikeSky.setSkyState({
      formation: "calm",
      prob: skyProb,
      band: skyBand,
      haze: 0.20,
      hazeLegendHtml:
        "Fog of the Unknown (S2): Round " + (session.idx + 1) + "/10 drawn from " +
        R.num(C.fmtInt(bundle.game.rounds.length), "game.score") + " unseen held-out TEST airport-years (2024–2025).",
    });
    root.StrikeMascot.updateMascot(
      skyBand,
      rev
        ? (rev.humanOk ? "Nice call! Streak: " + session.streak + "." : "Tough one! Ready for the next unseen year?")
        : "Round " + (session.idx + 1) + "/10: Inspect the 3 prior years and make your call!"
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

    var airportTitle = (session.blindMode && !rev)
      ? "Hidden US Airport (" + esc(ap.state) + " · Blind Mode)"
      : esc(ap.id + " — " + ap.name + " (" + ap.state + ")");

    var revealHtml = "";
    if (rev) {
      var cntLine = rd.exp_cnt !== null && rd.exp_cnt !== undefined
        ? " · CountNet expected " + R.num(rd.exp_cnt.toFixed(1), "count.pred") + " vs actual " + R.num(String(rd.n_dmg), "game.score")
        : "";
      revealHtml =
        '<div class="game-reveal-box ' + (rev.humanOk ? "rev-ok" : "rev-miss") + '">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">' +
        '<span style="font-size:16px;font-weight:800;">' +
        (rev.humanOk ? "\u2705 Correct! " : "\u274C Missed — ") +
        "Actual " + rd.year + ": " +
        (rd.y === 1
          ? '<span style="color:#FFC6A5;">YES (' + R.num(String(rd.n_dmg), "game.score") + " damaging)</span>"
          : '<span style="color:#7CFFD4;">NO (0 damaging)</span>') +
        "</span>" +
        (session.streak >= 2 ? '<span class="chip chip-warn">\uD83D\uDD25 Streak: ' + R.num(String(session.streak), "game.score") + "</span>" : "") +
        "</div>" +
        '<div style="font-size:13px;color:var(--text-secondary);">' +
        (session.blindMode ? "Revealed Airport: <strong>" + esc(ap.id + " — " + ap.name) + "</strong> · " : "") +
        "You: <strong>" + (rev.humanYes ? "YES" : "NO") + "</strong> · " +
        esc(champName) + ": <strong>" + R.num(C.fmtPct(rd.p), "game.score") + "</strong> &rarr; <strong>" + (rev.aiYes ? "YES" : "NO") + "</strong> (" + (rev.aiOk ? "Correct" : "Missed") + ")" +
        cntLine + "</div>" +
        '<div style="margin-top:12px;"><button type="button" class="btn btn-primary" id="game-next-btn">' +
        (session.idx === session.deck.length - 1 ? "See Final Scorecard &rarr;" : "Next Round (" + (session.idx + 2) + "/10) &rarr;") + "</button></div>" +
        "</div>";
    }

    container.innerHTML =
      '<div class="card card-enter game-card" aria-live="polite">' +
      '<div class="card-head">' +
      '<div><h2 class="card-title">Beat the AI — Round ' + R.num(String(session.idx + 1), "game.score") + " of " + R.num("10", "game.score") + '</h2>' +
      '<div class="card-hint">Unseen held-out TEST data (2024–2025) · Balanced 5 Yes / 5 No draw</div></div>' +
      '<div class="chip-row">' +
      '<button type="button" class="ctrl-btn" id="game-diff-btn" aria-pressed="' + String(session.blindMode) + '" title="Toggle airport identity hidden vs shown">' +
      (session.blindMode ? "\uD83D\uDD76 Blind Mode: ON" : "\uD83D\uDC41 Show Airport") + "</button>" +
      "</div>" +
      "</div>" +

      // Live HUD Strip
      '<div class="game-hud">' +
      '<div class="game-dots" aria-label="Round progress">' + dotsHtml + "</div>" +
      '<div class="chip-row">' +
      '<span class="chip">You: <strong>' + R.num(String(session.humanScore), "game.score") + "</strong></span>" +
      '<span class="chip">AI: <strong>' + R.num(String(session.aiScore), "game.score") + "</strong></span>" +
      '<span class="chip chip-info">Streak: <strong>' + R.num(String(session.streak), "game.score") + "</strong></span>" +
      '<span class="chip">Best: <strong>' + R.num(String(best), "game.score") + "</strong></span>" +
      "</div>" +
      "</div>" +

      // Single Round Card
      '<div style="padding:16px;border-radius:10px;background:rgba(5,12,26,0.68);border:1px solid var(--border);margin:12px 0;">' +
      '<div style="font-size:19px;font-weight:800;letter-spacing:-0.01em;">' + airportTitle + "</div>" +
      '<div class="card-hint" style="margin-bottom:10px;">Target Unseen Year: <strong>' + rd.year + "</strong> · Prior 3 years of FAA records:</div>" +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Prior Year</th><th class="num">Total Reports</th><th class="num">Damaging Strikes</th></tr></thead><tbody>' + prevHtml + "</tbody></table></div>" +
      "</div>" +

      '<div style="font-size:15px;font-weight:700;text-align:center;">Was at least one damaging strike reported in ' + rd.year + "?</div>" +
      (rev
        ? revealHtml
        : '<div class="game-choice-row">' +
          '<button type="button" class="btn game-choice-btn" id="game-yes-btn" style="border-color:var(--band-high);background:var(--band-high-bg);">YES — Damaging Reported</button>' +
          '<button type="button" class="btn game-choice-btn" id="game-no-btn" style="border-color:var(--band-low);background:var(--band-low-bg);">NO — Zero Damaging</button>' +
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
