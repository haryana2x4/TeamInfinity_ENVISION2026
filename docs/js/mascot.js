/* ==========================================================================
   StrikeSense PS08 (v4 CRUSH Edition) — Docked Mascot "Finn" (docs/js/mascot.js)
   Ticket UI-1: Docked strictly inside the top navigation bar (#finn-dock).
   NEVER floats fixed over content or overlaps cards/sliders at 390/768/1440 px!
   ========================================================================== */
(function (root) {
  "use strict";

  var bubbleOpen = false;
  var currentMood = "LOW";
  var currentTipHtml = "";

  function finnSvg(mood) {
    /* LAYOUT CONSTANT, NOT DATA */
    var bodyCol = mood === "HIGH" ? "#D55E00" : (mood === "MODERATE" ? "#F59E0B" : "#56B4E9");
    var eyeR = mood === "HIGH" ? 3.2 : 2.4;
    var wingRot = mood === "HIGH" ? -16 : (mood === "MODERATE" ? -6 : 4);
    return (
      '<svg width="26" height="26" viewBox="0 0 40 40" aria-hidden="true">' +
      '<ellipse cx="20" cy="23" rx="12" ry="10" fill="' + bodyCol + '"/>' +
      '<circle cx="25" cy="14" r="7" fill="' + bodyCol + '"/>' +
      '<polygon points="31,13 38,15 31,17" fill="#F0E442"/>' +
      '<circle cx="27" cy="13" r="' + eyeR + '" fill="#071122"/>' +
      '<circle cx="27.8" cy="12.2" r="0.9" fill="#FFFFFF"/>' +
      '<path d="M12 22 Q18 15 24 23 Q17 28 12 22 Z" fill="#071122" opacity="0.4" transform="rotate(' + wingRot + ' 18 22)"/>' +
      '<line x1="17" y1="32" x2="16" y2="37" stroke="#F0E442" stroke-width="2"/>' +
      '<line x1="23" y1="32" x2="24" y2="37" stroke="#F0E442" stroke-width="2"/>' +
      "</svg>"
    );
  }

  function render() {
    var dock = document.getElementById("finn-dock");
    if (!dock) return;
    var html =
      '<button type="button" class="finn-dock-btn" id="finn-toggle-btn" aria-expanded="' + String(bubbleOpen) + '" aria-label="Finn Field Spotter tip" title="Finn · Field Spotter">' +
      finnSvg(currentMood) +
      '<span class="finn-dock-label">Finn</span>' +
      "</button>";

    if (bubbleOpen && currentTipHtml) {
      html +=
        '<div class="finn-popover" role="dialog" aria-label="Finn Field Spotter tip">' +
        '<div class="finn-pop-head">' +
        '<strong style="color:var(--accent);">Finn · Field Spotter</strong>' +
        '<button type="button" class="chip-remove" id="finn-close-btn" title="Close tip" aria-label="Close Finn tip">\u2715</button>' +
        "</div>" +
        '<div class="finn-pop-body">' + currentTipHtml + "</div>" +
        "</div>";
    }
    dock.innerHTML = html;

    var tBtn = dock.querySelector("#finn-toggle-btn");
    if (tBtn) {
      tBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        bubbleOpen = !bubbleOpen;
        render();
      });
    }
    var cBtn = dock.querySelector("#finn-close-btn");
    if (cBtn) {
      cBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        bubbleOpen = false;
        render();
      });
    }
  }

  function initMascot() {
    render();
    document.addEventListener("click", function (ev) {
      if (!bubbleOpen) return;
      var dock = document.getElementById("finn-dock");
      if (dock && !dock.contains(ev.target)) {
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
    render();
  }

  root.StrikeMascot = {
    initMascot: initMascot,
    updateMascot: updateMascot,
    showMascot: function () {
      bubbleOpen = true;
      render();
    },
  };
})(window);
