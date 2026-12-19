/* ==========================================================================
   StrikeSense PS08 — Mascot "Finn" (Inline SVG bird, idle blink, band moods)
   Never covers content; can be hidden; speaks strictly templated computed tips.
   ========================================================================== */
(function (root) {
  "use strict";

  var hidden = false;
  var bubbleOpen = false;
  var currentMood = "LOW";
  var currentTipHtml = "";

  function finnSvg(mood) {
    /* LAYOUT CONSTANT, NOT DATA */
    var bodyCol = mood === "HIGH" ? "#D55E00" : (mood === "MODERATE" ? "#E69F00" : "#56B4E9");
    var eyeR = mood === "HIGH" ? 3.3 : 2.5;
    var wingRot = mood === "HIGH" ? -18 : (mood === "MODERATE" ? -6 : 4);
    return (
      '<svg width="36" height="36" viewBox="0 0 40 40" aria-hidden="true">' +
      '<ellipse cx="20" cy="23" rx="12" ry="10" fill="' + bodyCol + '"/>' +
      '<circle cx="25" cy="14" r="7" fill="' + bodyCol + '"/>' +
      '<polygon points="31,13 38,15 31,17" fill="#F0E442"/>' +
      '<circle cx="27" cy="13" r="' + eyeR + '" fill="#0B1B33"/>' +
      '<circle cx="27.8" cy="12.2" r="0.9" fill="#FFFFFF"/>' +
      '<path d="M12 22 Q18 15 24 23 Q17 28 12 22 Z" fill="#0B1B33" opacity="0.4" transform="rotate(' + wingRot + ' 18 22)"/>' +
      '<line x1="17" y1="32" x2="16" y2="37" stroke="#F0E442" stroke-width="2"/>' +
      '<line x1="23" y1="32" x2="24" y2="37" stroke="#F0E442" stroke-width="2"/>' +
      "</svg>"
    );
  }

  function render() {
    var box = document.getElementById("finn-widget");
    if (!box) return;
    if (hidden) {
      box.innerHTML = "";
      return;
    }
    var html = "";
    if (bubbleOpen && currentTipHtml) {
      html +=
        '<div class="finn-bubble" role="status">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
        '<strong style="color:var(--accent);">Finn · Field Spotter</strong>' +
        '<button type="button" class="chip-remove" id="finn-hide-btn" title="Hide Finn" aria-label="Hide mascot Finn">\u2715</button>' +
        "</div>" +
        "<div>" + currentTipHtml + "</div>" +
        "</div>";
    }
    html +=
      '<button type="button" class="finn-btn" id="finn-toggle-btn" aria-label="Toggle Finn helper tip" title="Toggle Finn">' +
      finnSvg(currentMood) +
      "</button>";
    box.innerHTML = html;

    var tBtn = box.querySelector("#finn-toggle-btn");
    if (tBtn) {
      tBtn.addEventListener("click", function () {
        bubbleOpen = !bubbleOpen;
        render();
      });
    }
    var hBtn = box.querySelector("#finn-hide-btn");
    if (hBtn) {
      hBtn.addEventListener("click", function () {
        hidden = true;
        try { localStorage.setItem("strikesense_finn_hidden", "1"); } catch (e) {}
        render();
      });
    }
  }

  function initMascot() {
    try {
      if (localStorage.getItem("strikesense_finn_hidden") === "1") hidden = true;
    } catch (e) {}
    render();
  }

  function updateMascot(mood, tipHtml) {
    currentMood = mood || "LOW";
    currentTipHtml = tipHtml || "";
    render();
  }

  root.StrikeMascot = {
    initMascot: initMascot,
    updateMascot: updateMascot,
    showMascot: function () {
      hidden = false;
      bubbleOpen = true;
      try { localStorage.removeItem("strikesense_finn_hidden"); } catch (e) {}
      render();
    },
  };
})(window);
