/* ==========================================================================
   StrikeSense PS08 (v6 FIELD GUIDE x FLIGHT DECK) — Spotter Bot "Finn"
   Docked strictly inside topbar (#finn-dock, zero content overlap).
   Supports aria-live="polite", cleaner receipt help, and automatic Sober Mode
   (plain dignified text, zero jokes, zero exclamation marks, dedication shown).
   ========================================================================== */
(function (root) {
  "use strict";

  var bubbleOpen = false;
  var currentMood = "LOW";
  var currentTipHtml = "";
  var soberMode = false;
  var soberTopicActive = false;

  function finnSvg(mood, isSober) {
    /* LAYOUT CONSTANT, NOT DATA — neutral field notebook in Sober Mode; calm spotter mark otherwise */
    if (isSober) {
      return (
        '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<rect x="5" y="3" width="14" height="18" rx="2"/>' +
        '<line x1="9" y1="8" x2="15" y2="8"/>' +
        '<line x1="9" y1="12" x2="15" y2="12"/>' +
        '<line x1="9" y1="16" x2="13" y2="16"/>' +
        "</svg>"
      );
    }
    var col = mood === "HIGH" ? "var(--band-high)" : (mood === "MODERATE" ? "var(--band-mod)" : "var(--accent)");
    var wingRot = mood === "HIGH" ? -10 : (mood === "MODERATE" ? -4 : 2);
    return (
      '<svg width="24" height="24" viewBox="0 0 40 40" aria-hidden="true">' +
      '<ellipse cx="20" cy="23" rx="11" ry="9" fill="' + col + '" opacity="0.9"/>' +
      '<circle cx="25" cy="14" r="6.5" fill="' + col + '"/>' +
      '<polygon points="31,13 37,15 31,17" fill="var(--accent-2)"/>' +
      '<circle cx="27" cy="13.5" r="2" fill="var(--bg-panel-solid)"/>' +
      '<path d="M12 22 Q18 16 24 23 Q17 27 12 22 Z" fill="var(--bg-panel-solid)" opacity="0.35" transform="rotate(' + wingRot + ' 18 22)"/>' +
      "</svg>"
    );
  }

  function stripExclamations(html) {
    return String(html || "").replace(/!/g, ".");
  }

  function getTopicReply(topic) {
    var b = root.STRIKESENSE;
    var R = root.StrikeReceipts;
    var C = root.StrikeCharts;
    if (topic === "receipts") {
      return (
        "Every figure in StrikeSense is computed from the verified FAA files. " +
        "Hover or focus any number to see its quiet dot, click it to read the exact bundle field and formula, or turn on <strong>Receipts</strong> in the top bar."
      );
    }
    if (topic === "harm") {
      var fatRows = 0;
      if (b && b.cubes && b.cubes.ysgd && b.cubes.ysgd.data) {
        var d = b.cubes.ysgd.data;
        for (var i = 0; i < d.length; i += 6) fatRows += d[i + 5];
      }
      var sd = b && b.meta && b.meta.serious_drift;
      return (
        '<div class="sober-copy">' +
        "Across the full verified archive, " +
        (R && C ? R.num(C.fmtInt(fatRows), "kpi.fatal", "Rows with recorded fatalities across 1990-2026") : String(fatRows)) +
        " strike reports record human fatalities. Fatalities are never used as a model input and are shown only as descriptive counts. " +
        (sd && R && C
          ? "Serious-damage share (S or D) among damaging strikes shifted from " +
            R.num(C.fmtPct(sd.train_2010_2021_serious_of_damaging, 2), "meta.audit") +
            " to " + R.num(C.fmtPct(sd.test_2024_2025_serious_of_damaging, 2), "meta.audit") +
            ", so no serious-damage predictor is shipped. "
          : "") +
        "<strong>Behind every row is a person who filed a report.</strong>" +
        "</div>"
      );
    }
    return soberMode ? stripExclamations(currentTipHtml) : currentTipHtml;
  }

  function render() {
    var dock = document.getElementById("finn-dock");
    if (!dock) return;

    var isSober = soberMode || soberTopicActive;
    var headLabel = isSober ? "Field Notes (Sober Mode)" : "Finn · Field Spotter";
    var bodyHtml = soberTopicActive
      ? getTopicReply("harm")
      : (isSober
          ? '<div class="sober-copy">' + stripExclamations(currentTipHtml) +
            '<p style="margin:8px 0 0;color:var(--text-muted);font-size:12px;">Behind every row is a person who filed a report.</p></div>'
          : currentTipHtml);

    var html =
      '<button type="button" class="finn-dock-btn" id="finn-toggle-btn" aria-expanded="' + String(bubbleOpen) + '" aria-label="' + headLabel + '" title="' + headLabel + '">' +
      finnSvg(currentMood, isSober) +
      '<span class="finn-dock-label">' + (isSober ? "Notes" : "Finn") + "</span>" +
      "</button>";

    var existingPop = document.getElementById("finn-popover-portal");
    if (existingPop) existingPop.remove();

    if (!bubbleOpen) {
      // Keep an sr-only aria-live mirror always mounted so screen readers hear status changes (Gate G36)
      html += '<span class="sr-only" id="finn-live-region" aria-live="polite"></span>';
    }
    dock.innerHTML = html;

    if (bubbleOpen) {
      var pop = document.createElement("div");
      pop.id = "finn-popover-portal";
      pop.className = "finn-popover";
      pop.setAttribute("role", "dialog");
      pop.setAttribute("aria-label", headLabel);
      pop.innerHTML =
        '<div class="finn-pop-head">' +
        '<strong style="color:var(--accent);font-size:13px;">' + headLabel + "</strong>" +
        '<button type="button" class="chip-remove" id="finn-close-btn" title="Close spotter notes" aria-label="Close spotter notes">\u2715</button>' +
        "</div>" +
        '<div class="finn-pop-body" id="finn-live-region" aria-live="polite">' + bodyHtml + "</div>" +
        '<div class="finn-topics">' +
        '<button type="button" class="finn-topic-btn" data-finn-topic="screen">This screen</button>' +
        '<button type="button" class="finn-topic-btn" data-finn-topic="receipts">Receipts</button>' +
        '<button type="button" class="finn-topic-btn" data-finn-topic="harm">Human harm</button>' +
        "</div>";
      document.body.appendChild(pop);

      var cBtn = pop.querySelector("#finn-close-btn");
      if (cBtn) {
        cBtn.addEventListener("click", function (ev) {
          ev.stopPropagation();
          bubbleOpen = false;
          render();
        });
      }
      var topBtns = pop.querySelectorAll("[data-finn-topic]");
      for (var i = 0; i < topBtns.length; i++) {
        topBtns[i].addEventListener("click", function (ev) {
          ev.stopPropagation();
          var tp = ev.currentTarget.getAttribute("data-finn-topic");
          askTopic(tp);
        });
      }
    }

    var tBtn = dock.querySelector("#finn-toggle-btn");
    if (tBtn) {
      tBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        bubbleOpen = !bubbleOpen;
        if (bubbleOpen) {
          var mp = document.getElementById("metar-plain");
          var mb = document.getElementById("metar-expand-btn");
          if (mp && !mp.hidden) {
            mp.hidden = true;
            if (root.StrikeState && root.StrikeState.state) root.StrikeState.state.metarExpanded = false;
            if (mb) { mb.setAttribute("aria-expanded", "false"); mb.textContent = "Decode METAR"; }
          }
        }
        render();
      });
    }
  }

  function askTopic(topic) {
    bubbleOpen = true;
    if (topic === "harm") {
      soberTopicActive = true;
      if (root.StrikeSober && root.StrikeSober.setSober && !soberMode) {
        root.StrikeSober.setSober(true, "Fatal-event and human-harm records");
      } else {
        render();
      }
      return;
    }
    soberTopicActive = false;
    render();
    var live = document.getElementById("finn-live-region");
    if (live) {
      live.innerHTML = getTopicReply(topic);
    }
  }

  function initMascot() {
    render();
    document.addEventListener("click", function (ev) {
      if (!bubbleOpen) return;
      var dock = document.getElementById("finn-dock");
      var pop = document.getElementById("finn-popover-portal");
      if ((!dock || !dock.contains(ev.target)) && (!pop || !pop.contains(ev.target))) {
        bubbleOpen = false;
        render();
      }
    });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && bubbleOpen) {
        bubbleOpen = false;
        render();
      }
    });
  }

  function updateMascot(mood, tipHtml) {
    currentMood = mood || "LOW";
    currentTipHtml = tipHtml || "";
    if (!soberMode) soberTopicActive = false;
    render();
  }

  function setSoberMode(on) {
    soberMode = Boolean(on);
    if (!soberMode) soberTopicActive = false;
    render();
  }

  root.StrikeMascot = {
    initMascot: initMascot,
    updateMascot: updateMascot,
    setSoberMode: setSoberMode,
    askTopic: askTopic,
    showMascot: function () {
      bubbleOpen = true;
      render();
    },
    closeMascot: function () {
      if (!bubbleOpen) return;
      bubbleOpen = false;
      render();
    },
  };
})(window);
