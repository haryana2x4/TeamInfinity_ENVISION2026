/* ==========================================================================
   StrikeSense PS08 — P1 Beat the AI Game (docs/js/game.js)
   10 rounds sampled from the 496 held-out TEST airport-years (5 damaging +
   5 non-damaging via seeded UI-RANDOM-ONLY). Human vs RadarNet (Yes at p>=0.5).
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

  function startNewGame(bundle, seed) {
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
      deck: deck,
      idx: 0,
      humanScore: 0,
      aiScore: 0,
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

    if (!session) startNewGame(bundle, 2026);
    var best = getBestScore();

    root.StrikeSky.setSkyState({
      prob: 0.45,
      band: "MODERATE",
      haze: 0.22,
      hazeLegendHtml:
        "Fog of the Unknown (S2): Beat the AI draws strictly from " +
        R.num(C.fmtInt(bundle.game.rounds.length), "game.score") +
        " unseen held-out TEST airport-years (2024–2025).",
    });

    // End screen after 10 rounds
    if (session.idx >= session.deck.length) {
      saveBestScore(session.humanScore);
      best = getBestScore();
      var verdict = session.humanScore > session.aiScore
        ? "You beat RadarNet on this held-out draw!"
        : (session.humanScore === session.aiScore ? "Dead heat with RadarNet!" : "RadarNet edged ahead on this held-out draw.");
      root.StrikeMascot.updateMascot("LOW", verdict + " Play another 10 unseen TEST rounds anytime.");

      var rowsHtml = session.history.map(function (h, i) {
        var ap = bundle.dict.airports[h.round.a];
        return (
          "<tr><td>" + (i + 1) + "</td><td>" + esc(ap.id + " (" + ap.state + ")") + " · " + h.round.year + "</td>" +
          "<td>" + (h.round.y === 1 ? "YES" : "NO") + "</td>" +
          "<td>" + (h.humanYes ? "YES" : "NO") + (h.humanOk ? " \u2705" : " \u274C") + "</td>" +
          "<td>" + (h.aiYes ? "YES" : "NO") + " (" + R.num(C.fmtPct(h.round.p), "game.score") + ")" + (h.aiOk ? " \u2705" : " \u274C") + "</td></tr>"
        );
      }).join("");

      container.innerHTML =
        '<div class="card card-enter game-card" aria-live="polite">' +
        '<h2 style="margin:0 0 8px;">Final Score — Beat the AI (10 Held-Out TEST Rounds)</h2>' +
        '<p style="font-size:16px;font-weight:700;color:var(--accent);">' + esc(verdict) + "</p>" +
        '<div class="kpi-grid" style="grid-template-columns:repeat(3,1fr);">' +
        '<div class="kpi-card"><div class="kpi-label">Your Score</div><div class="kpi-value">' + R.num(session.humanScore + " / 10", "game.score") + "</div></div>" +
        '<div class="kpi-card"><div class="kpi-label">RadarNet Score</div><div class="kpi-value">' + R.num(session.aiScore + " / 10", "game.score") + "</div></div>" +
        '<div class="kpi-card"><div class="kpi-label">Personal Best</div><div class="kpi-value">' + R.num(best + " / 10", "game.score") + "</div></div>" +
        "</div>" +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>#</th><th>Airport &amp; Year</th><th>Actual</th><th>You</th><th>RadarNet (p&ge;0.5)</th></tr></thead><tbody>' + rowsHtml + "</tbody></table></div>" +
        '<div style="margin-top:16px;"><button type="button" class="btn btn-primary" id="game-restart-btn">Play New 10 Rounds</button></div>' +
        "</div>";

      var rb = container.querySelector("#game-restart-btn");
      if (rb) rb.addEventListener("click", function () {
        startNewGame(bundle, session.seed + 37);
        rerender();
      });
      return;
    }

    var rd = session.deck[session.idx];
    var ap = bundle.dict.airports[rd.a];
    root.StrikeMascot.updateMascot("MODERATE", "Round " + (session.idx + 1) + "/10: Inspect the previous 3 years at " + esc(ap.id) + " and predict whether a damaging strike was reported!");

    var prevRows = [
      { yr: rd.year - 3, n: rd.prev[0][0], d: rd.prev[0][1] },
      { yr: rd.year - 2, n: rd.prev[1][0], d: rd.prev[1][1] },
      { yr: rd.year - 1, n: rd.prev[2][0], d: rd.prev[2][1] },
    ];
    var prevHtml = prevRows.map(function (pr) {
      return "<tr><td>" + pr.yr + '</td><td class="num">' + R.num(C.fmtInt(pr.n), "game.score") +
        '</td><td class="num">' + R.num(C.fmtInt(pr.d), "game.score") + "</td></tr>";
    }).join("");

    var revealHtml = "";
    if (session.revealed) {
      var rev = session.revealed;
      revealHtml =
        '<div style="margin-top:14px;padding:14px;border-radius:12px;background:rgba(7,17,36,0.72);border:1.5px solid var(--accent);">' +
        '<div style="font-size:15px;font-weight:800;margin-bottom:6px;">Ground Truth (' + rd.year + "): " +
        (rd.y === 1 ? '<span style="color:#FFC6A5;">YES — Damaging strike reported</span>' : '<span style="color:#7CFFD4;">NO — Zero damaging strikes</span>') + "</div>" +
        "<div>You guessed <strong>" + (rev.humanYes ? "YES" : "NO") + "</strong> (" + (rev.humanOk ? "Correct!" : "Missed") + ") · " +
        "RadarNet estimated <strong>" + R.num(C.fmtPct(rd.p), "game.score") + "</strong> &rarr; <strong>" + (rev.aiYes ? "YES" : "NO") + "</strong> (" + (rev.aiOk ? "Correct!" : "Missed") + ")</div>" +
        '<div style="margin-top:10px;"><button type="button" class="btn btn-primary" id="game-next-btn">' +
        (session.idx === session.deck.length - 1 ? "See Final Score &rarr;" : "Next Round &rarr;") + "</button></div>" +
        "</div>";
    }

    container.innerHTML =
      '<div class="card card-enter game-card" aria-live="polite">' +
      '<div class="card-head"><div><h2 class="card-title">Beat the AI — Round ' + R.num(String(session.idx + 1), "game.score") + " of " + R.num("10", "game.score") + '</h2>' +
      '<div class="card-hint">Unseen held-out TEST data (2024–2025) · 5 damaging + 5 non-damaging balanced draw</div></div>' +
      '<div class="chip-row"><span class="chip">You: ' + R.num(String(session.humanScore), "game.score") + '</span>' +
      '<span class="chip">AI: ' + R.num(String(session.aiScore), "game.score") + '</span>' +
      '<span class="chip">Best: ' + R.num(String(best), "game.score") + "</span></div></div>" +

      '<div style="padding:14px;border-radius:12px;background:rgba(7,17,36,0.55);border:1px solid var(--border);margin-bottom:12px;">' +
      '<div style="font-size:18px;font-weight:800;">' + esc(ap.id + " — " + ap.name + " (" + ap.state + ")") + "</div>" +
      '<div class="card-hint" style="margin-bottom:10px;">Target Held-Out Year: <strong>' + rd.year + "</strong> · Previous 3 years of records:</div>" +
      '<table class="data-table"><thead><tr><th>Prior Year</th><th class="num">Total Reports</th><th class="num">Damaging Strikes</th></tr></thead><tbody>' + prevHtml + "</tbody></table>" +
      "</div>" +

      '<div style="font-size:15px;font-weight:700;text-align:center;">Was at least one damaging strike reported at ' + esc(ap.id) + " in " + rd.year + "?</div>" +
      (session.revealed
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
      if (humanOk) session.humanScore++;
      if (aiOk) session.aiScore++;
      session.revealed = { round: rd, humanYes: humanYes, aiYes: aiYes, humanOk: humanOk, aiOk: aiOk };
      session.history.push(session.revealed);
      rerender();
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
